# Модель данных и ER-диаграмма

Схема включает четыре таблицы для сотрудников, номеров, гостей и броней.

```mermaid
erDiagram
  EMPLOYEES |o--o{ BOOKINGS : creates
  ROOMS ||--o{ BOOKINGS : reserves
  GUESTS ||--o{ BOOKINGS : books
  EMPLOYEES {
    bigint id PK
    varchar username UK
    varchar password_hash
    varchar role
    varchar display_name
    varchar phone
    varchar email
    text avatar
    boolean active
  }
  ROOMS {
    bigint id PK
    varchar number UK
    varchar category
    integer capacity
    numeric price_per_night
    boolean active
  }
  GUESTS {
    bigint id PK
    varchar full_name
    varchar phone
    varchar email
  }
  BOOKINGS {
    bigint id PK
    bigint room_id FK
    bigint guest_id FK
    bigint created_by FK
    date check_in
    date check_out
    varchar status
    numeric nightly_rate
    numeric total_amount
    timestamptz created_at
  }
```

## Ограничения PostgreSQL

[Миграция V1](../../backend/src/main/resources/db/migration/V1__init.sql) создаёт таблицы и подключает расширение `btree_gist`. Номер комнаты и логин сотрудника уникальны. Бронь всегда связана с гостем и номером. Поле автора `created_by` допускает `NULL`. Удаление связанных записей ограничено через `ON DELETE RESTRICT`.

**Доступность номера.** Ограничение `EXCLUDE USING gist` запрещает пересечение дат для одного номера, кроме отменённых броней. Дата выезда исключена из интервала. После брони на 10–12 января возможен заезд 12 января. Заявка на 11–13 января вызовет ошибку `23P01`, которую [API](api.md) преобразует в HTTP 409.

**Стоимость проживания.** [Миграция V2](../../backend/src/main/resources/db/migration/V2__validate_booking_total.sql) проверяет равенство `total_amount = (check_out - check_in) * nightly_rate`. Тариф хранится в самой брони, поэтому изменение цены в справочнике не меняет ранее рассчитанную сумму.

[Миграция V3](../../backend/src/main/resources/db/migration/V3__employee_profile.sql) хранит контакты и фотографию сотрудника в таблице employees.
