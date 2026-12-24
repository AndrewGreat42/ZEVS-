# База данных и ER-схемы

[Документация](../README.md) · [Миграции Flyway](../backend/src/main/resources/db/migration) · [Правила бронирования](tech-specification.md#правила-бронирования)

В PostgreSQL после применения миграций V1–V6 семь прикладных таблиц. На первой схеме показаны все внешние ключи. Вторая раскрывает устройство учётных записей и сеансов. Таблицы `guests` и `employees` повторяются на схемах для удобства чтения.

## Бронирования и блокировки

```mermaid
erDiagram
    rooms ||--o{ bookings : "принимает брони"
    guests ||--o{ bookings : "проживает по брони"
    employees |o--o{ bookings : "оформляет на стойке"
    rooms ||--o{ room_blocks : "закрывается на период"
    employees ||--o{ room_blocks : "создаёт блокировку"
    guests ||--o| customer_accounts : "имеет кабинет"

    rooms {
        bigint id PK
        varchar number UK
        varchar category
        integer capacity
        numeric price_per_night
        boolean active
    }
    bookings {
        bigint id PK
        bigint room_id FK
        bigint guest_id FK
        bigint created_by FK "может быть NULL"
        date check_in
        date check_out
        varchar status
        numeric nightly_rate
        numeric total_amount
        timestamptz created_at
    }
    room_blocks {
        bigint id PK
        bigint room_id FK
        bigint created_by FK
        date check_in
        date check_out
        varchar reason
    }
    employees {
        bigint id PK
        varchar username UK
    }
    guests {
        bigint id PK
        varchar full_name
        varchar phone
        varchar email
    }
    customer_accounts {
        bigint id PK
        bigint guest_id FK, UK
    }
```

У каждой брони один номер и один гость. Если заявку оформил сотрудник, `bookings.created_by` ссылается на него. При самостоятельном бронировании это поле пустое. Владелец брони определяется через `guest_id` в обоих случаях. У блокировки всегда есть автор и непустая причина длиной до 500 символов.

## Учётные записи и сеансы

```mermaid
erDiagram
    guests ||--o| customer_accounts : "связан с кабинетом"
    guests {
        bigint id PK
        varchar full_name
        varchar phone
        varchar email
    }
    customer_accounts {
        bigint id PK
        varchar email UK
        varchar password_hash
        bigint guest_id FK, UK
        boolean active
    }
    employees {
        bigint id PK
        varchar username UK
        varchar password_hash
        varchar role
        boolean active
        varchar display_name
        varchar email
        varchar phone
        text avatar
    }
    refresh_sessions {
        char token_hash PK
        varchar username
        timestamptz expires_at
        timestamptz revoked_at
    }
```

Одна карточка гостя может существовать без кабинета или быть связана с одним кабинетом. Адрес для входа хранится в `customer_accounts.email` в нижнем регистре. Правка контактной почты в `guests` сама по себе не меняет логин. Роль `CUSTOMER` определяется типом учётной записи. В `employees.role` допустимы только `ADMIN` и `RECEPTIONIST`.

У `refresh_sessions` нет внешнего ключа на таблицы пользователей. Поле `username` содержит логин сотрудника или почту гостя. [Сервис учётных записей](../backend/src/main/java/com/zevs/hotelcrm/service/AccountService.java) определяет владельца по этой строке. Первичным ключом служит хеш токена обновления. `expires_at` задаёт конец срока действия, `revoked_at` — момент отзыва.

## Как защищены даты

Для периода `[check_in, check_out)` нужна хотя бы одна ночь. Два периода пересекаются, если начало каждого раньше конца другого. Номер с бронью 10–12 января можно закрыть на ремонт с 12 января. Блокировку с 11 января система отклонит.

| Конфликт | Что проверяет PostgreSQL |
| --- | --- |
| Бронь и бронь | Ограничение `no_overlapping_bookings` сравнивает номер и диапазон дат для всех статусов, кроме `CANCELLED`. |
| Блокировка и блокировка | Ограничение `no_overlapping_blocks` исключает пересечения для одного номера. |
| Бронь и блокировка | Два триггера вызывают `verify_room_calendar()`. Функция блокирует строку номера и проверяет интервалы в соседней таблице. |

Расширение `btree_gist` позволяет совместить равенство идентификаторов с проверкой диапазонов в GiST. При переносе между номерами [BookingService](../backend/src/main/java/com/zevs/hotelcrm/service/BookingService.java) запрашивает блокировки строк обоих номеров в порядке возрастания идентификаторов и исключает саму переносимую бронь из проверки.

## Контроль стоимости и вместимости

Цена ночи и итог хранятся как `numeric(12,2)`. Ограничение `booking_total_matches_nights` проверяет равенство `total_amount = (check_out - check_in) × nightly_rate`. Для расчёта используется ставка в брони. Текущий тариф номера хранится отдельно.

Проверка `capacity >= 1` действует с V1. В V4 добавлено ограничение `capacity <= 3` с признаком `NOT VALID`. Оно действует при добавлении и обновлении строк. При переходе со старой базы стоит отдельно проверить существующие номера вместимостью свыше трёх мест.

## Изменения схемы

| Миграция | Результат |
| --- | --- |
| [V1](../backend/src/main/resources/db/migration/V1__init.sql) | Сотрудники, номера, гости, брони, индексы и защита от двойной брони |
| [V2](../backend/src/main/resources/db/migration/V2__validate_booking_total.sql) | Контроль итоговой суммы |
| [V3](../backend/src/main/resources/db/migration/V3__employee_profile.sql) | Имя, почта, телефон и фотография сотрудника |
| [V4](../backend/src/main/resources/db/migration/V4__customer_accounts_and_room_blocks.sql) | Кабинеты гостей, блокировки номеров и контроль пересечений между таблицами |
| [V5](../backend/src/main/resources/db/migration/V5__auth_tokens.sql) | Промежуточная таблица `auth_tokens` |
| [V6](../backend/src/main/resources/db/migration/V6__jwt_refresh_sessions.sql) | Переход к `refresh_sessions`, удаление полей токена доступа и добавление даты отзыва |
