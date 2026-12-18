# Ветки ZEVS Hotel CRM

Состояние [репозитория](https://github.com/AndrewGreat42/ZEVS-) на 18 декабря 2026 года.

| Ветка | Содержимое |
|---|---|
| [main](https://github.com/AndrewGreat42/ZEVS-/tree/main) | На ревизии `c78c24d` приняты три изменения базы данных |
| [team/docs-git](https://github.com/AndrewGreat42/ZEVS-/tree/team/docs-git) | Документация версии 1.1 опубликована в [коммите 78ffb05](https://github.com/AndrewGreat42/ZEVS-/commit/78ffb05ea469f1b11f781be653be3ecdd9a83973) |
| [team/backend](https://github.com/AndrewGreat42/ZEVS-/tree/team/backend) | На ревизии `d1337cf` контроллеры номеров, гостей и бронирований остаются пустыми. Реализация входа отличается от проверенной сборки |
| [team/frontend](https://github.com/AndrewGreat42/ZEVS-/tree/team/frontend) | На ревизии `c1d4c21` опубликован каркас клиента |

Для БД и тестов команда использует локальную ветку `team/database-tests`. Изменения в основную ветку поступили через отдельные запросы на слияние.

| Запрос | Ветка | Изменение |
|---|---|---|
| [#1](https://github.com/AndrewGreat42/ZEVS-/pull/1) | `feature/T-13-db-migrations` | Миграция V2 проверяет сумму брони по числу ночей и тарифу |
| [#2](https://github.com/AndrewGreat42/ZEVS-/pull/2) | `feature/T-13-demo-employees` | SQL-скрипт создаёт учебные записи сотрудников |
| [#3](https://github.com/AndrewGreat42/ZEVS-/pull/3) | `feature/T-14-db-ci` | Интеграционные тесты PostgreSQL 17 с Testcontainers |

## Интеграция

Для общей сборки нужно согласовать вход сотрудников и [контракт API](../design/api.md), подключить клиент и проверить миграции V1 и V2. Результаты [сценария бронирования](defense.md) фиксируются для конкретной версии приложения и базы.

[Правила работы с Git](../../CONTRIBUTING.md) · [Шаблон запроса на слияние](../../.github/pull_request_template.md)
