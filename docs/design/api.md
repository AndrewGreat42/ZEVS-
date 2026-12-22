# API гостиничной CRM

`GET /api/health` проверяет доступность сервера. Каркас возвращает `200 OK` и `{"status":"UP","service":"ZEVS Hotel CRM"}`.

Ниже описан контракт сборки с `DeskController`. Все пути в таблице начинаются с `/api/v1`. Даты передаются в формате `YYYY-MM-DD`.

```mermaid
flowchart LR
  UI[React] -->|HTTP| Auth[Spring Security]
  Auth --> API[DeskController]
  API -->|Spring JDBC| DB[(PostgreSQL 17)]
  Flyway -->|V1 и V2| DB
```

## Доступ и операции

Для входа передайте `username` и `password` в формате `application/x-www-form-urlencoded`. Для остальных данных используется JSON. Клиент сохраняет cookie сеанса. Перед каждым POST или PUT, включая вход и выход, клиент запрашивает `GET /api/v1/auth/csrf` и отправляет `token` в заголовке с именем из `headerName`.

| Раздел | Методы и пути | Параметры и права |
|---|---|---|
| Сеанс | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Вход и выход возвращают 204. Неверный пароль — 401 |
| Номера | `GET /rooms`, `GET /rooms/{id}`, `GET /rooms/available` | Фильтр `category`. Для доступности нужны `checkIn` и `checkOut` |
| Изменение номера | `POST /rooms`, `PUT /rooms/{id}` | Только `ADMIN`. Поля `number`, `category`, `capacity`, `pricePerNight` и необязательное `active` |
| Гости | `GET /guests`, `GET /guests/{id}`, `POST /guests`, `PUT /guests/{id}` | Поиск по имени или телефону через `query`. Обязательны `fullName` и `phone`, поле `email` необязательно |
| Бронирования | `GET /bookings`, `GET /bookings/{id}`, `POST /bookings`, `PUT /bookings/{id}` | Фильтры `status`, `checkIn`, `checkOut`. В выборку попадают брони, пересекающие период |
| Статус | `POST /bookings/{id}/{action}` | Действия `confirm`, `cancel`, `check-in` и `check-out`. Успех — 204 |
| Сводка | `GET /dashboard?date=2027-01-10` | `activeRooms`, `occupiedRooms`, `arrivals` и `departures` за указанную дату |

## Создание и перенос брони

`POST /api/v1/bookings`

```json
{"roomId":1,"guestId":2,"checkIn":"2027-01-10","checkOut":"2027-01-12"}
```

При цене 3 500 ₽ за ночь сервер вернёт `201 Created`, идентификатор, статус `PENDING` и сумму `totalAmount` 7 000 ₽. При [пересечении дат](database.md) сервер вернёт `409 Conflict` с кодом `ROOM_NOT_AVAILABLE`.

До заселения бронь можно перенести через `PUT /api/v1/bookings/{id}` с полями `roomId`, `checkIn` и `checkOut`. При смене номера применяется тариф нового номера. При изменении только дат сохраняется прежний тариф.

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> CONFIRMED: confirm
  PENDING --> CANCELLED: cancel
  CONFIRMED --> CANCELLED: cancel
  CONFIRMED --> CHECKED_IN: check-in
  CHECKED_IN --> CHECKED_OUT: check-out
  CANCELLED --> [*]
  CHECKED_OUT --> [*]
```

Заселение разрешено только для подтверждённой брони, если по московскому времени дата заезда уже наступила, а дата выезда ещё нет. Вне этого периода сервер возвращает 409 и сохраняет статус брони.\n\nНедопустимые даты дают 400, отсутствие сеанса — 401, недостаточные права — 403, неизвестная запись — 404, запрещённая смена статуса — 409.
