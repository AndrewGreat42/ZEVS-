# API-контракт v1

Базовый префикс бизнес-API: `/api/v1`, формат JSON.

## Проверка состояния сервера

```http
GET /api/health
200 OK
{"status":"UP","service":"ZEVS Hotel CRM"}
```

## Авторизация

```http
GET  /api/v1/auth/csrf
POST /api/v1/auth/login
POST /api/v1/auth/logout
GET  /api/v1/auth/me
```

Вход принимает поля `username` и `password` в формате `application/x-www-form-urlencoded`.
При успехе возвращает `204` и устанавливает cookie сессии. При неверном пароле возвращает `401`.
Для запросов с изменениями, включая вход и выход, сначала получите `token` и `headerName` через `GET /api/v1/auth/csrf` и передайте токен в указанном заголовке. После входа и выхода получите свежий токен.

## Номерной фонд

```http
GET  /api/v1/rooms?category=STANDARD
GET  /api/v1/rooms/{id}
POST /api/v1/rooms                     # ADMIN
PUT  /api/v1/rooms/{id}                # ADMIN
GET  /api/v1/rooms/available?checkIn=2026-11-10&checkOut=2026-11-13
```

При создании и редактировании передайте `number`, `category`, `capacity`, `pricePerNight` и при необходимости `active`.
Проверка доступности исключает неактивные номера и пересечения с любыми бронями, кроме отменённых. Дата выезда не входит в период проживания.

## Гости

```http
GET  /api/v1/guests?query=Иванов
GET  /api/v1/guests/{id}
POST /api/v1/guests
PUT  /api/v1/guests/{id}
```

## Брони

```http
GET  /api/v1/bookings?status=CONFIRMED&checkIn=2026-11-10&checkOut=2026-11-20
GET  /api/v1/bookings/{id}
POST /api/v1/bookings
PUT  /api/v1/bookings/{id}
POST /api/v1/bookings/{id}/confirm
POST /api/v1/bookings/{id}/cancel
POST /api/v1/bookings/{id}/check-in
POST /api/v1/bookings/{id}/check-out
```

Фильтр по датам возвращает брони, которые пересекаются с заданным периодом. Каждый параметр фильтра необязателен.
Для переноса отправьте `roomId`, `checkIn` и `checkOut` в `PUT /api/v1/bookings/{id}`. Для того же номера сохраняется зафиксированный тариф, при смене номера применяется тариф нового номера. Гость и статус сохраняются. Перенос доступен до заселения.

## Сводка

```http
GET /api/v1/dashboard?date=2026-11-15
```

`activeRooms` — размер активного номерного фонда. `occupiedRooms` — количество его номеров с неотменённой бронью на дату. `arrivals` и `departures` учитывают плановые заезды и выезды по датам неотменённых броней.

### Пример запроса создания брони

```json
{"roomId":1,"guestId":2,"checkIn":"2026-11-10","checkOut":"2026-11-13"}
```

При успехе: `201 Created` с ID, статусом `PENDING` и суммой. Если номер занят: `409 Conflict`.

### Коды и ошибки

- `200` — успешное чтение/изменение;
- `201` — создано;
- `204` — успешное действие без тела;
- `400` — некорректные данные;
- `401` — не вошёл в систему;
- `403` — запрещённая ролью операция;
- `404` — объект отсутствует;
- `409` — конфликт броней или перехода статуса;
- `500` — неожиданная ошибка.

**Формат ошибки:**

```json
{"code":"ROOM_NOT_AVAILABLE","message":"Номер уже забронирован на выбранные даты"}
```

Для учебных проверок используются синтетические данные.
