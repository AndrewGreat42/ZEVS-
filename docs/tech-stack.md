# Технологический стек

[Документация](../README.md) · [API](api.md) · [База данных](database.md)

| Компонент | Технологии | Назначение |
| --- | --- | --- |
| [Интерфейс](../frontend/package.json) | JavaScript, React 19.3.1, Vite 8.3.5 | Кабинет гостя, рабочее место стойки и разделы администратора |
| [Сервер](../backend/pom.xml) | Java 21, Spring Boot 3.5.6, Spring MVC, Bean Validation | REST API, проверка данных и правила проживания |
| Доступ | Spring Security, OAuth2 Resource Server, JWT, BCrypt | Проверка токена и роли, хранение хешей паролей |
| Хранение | Spring Data JPA, Hibernate, JDBC, PostgreSQL 17 | Транзакции, поиск и ограничения календаря |
| Схема | Flyway, btree_gist | Последовательное применение миграций и контроль пересечений |
| Сборка | Maven, npm, Docker Compose | Сборка приложения и отдельный контейнер базы данных |

## Взаимодействие компонентов

```mermaid
flowchart LR
    UI["React в браузере"] -->|HTTP / JSON| API["Контроллеры Spring MVC"]
    API --> S["Сервисы"]
    S --> R["JPA и JDBC"]
    R --> DB[("PostgreSQL")]
    F["Flyway"] -->|Миграции| DB
```

[Vite](../frontend/vite.config.js) в режиме разработки принимает запросы на порту 5173 и передаёт `/api` серверу на порту 8080. При сборке с профилем Maven `web` готовые файлы из `frontend/dist` включаются в приложение. [Compose](../compose.yaml) описывает только PostgreSQL. По умолчанию порт 5433 на хосте соответствует 5432 в контейнере.

## Параметры среды

| Параметры | Назначение |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | Настройки контейнера БД. Образец находится в [.env.example](../.env.example). |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | [Подключение сервера](../backend/src/main/resources/application.yml) к тому же экземпляру PostgreSQL. |
| `ZEVS_JWT_SECRET` | Обязательный ключ подписи, минимум 32 случайных байта в кодировке Base64. |
| `ZEVS_ADMIN_USERNAME`, `ZEVS_ADMIN_PASSWORD` | При заданном пароле сервер создаёт первого администратора, если запись отсутствует. По умолчанию логин — `admin`. |
| `ZEVS_API_TARGET` | Адрес сервера для прокси Vite, по умолчанию `http://localhost:8080`. |

Сервер получает параметры из окружения процесса. Файл переменных Compose сам по себе их серверу не передаёт. Рабочие ключи и пароли в репозиторий не входят.

## Проверки

[Серверные тесты](../backend/src/test/java/com/zevs/hotelcrm) проверяют состояния брони, ограничения PostgreSQL, сеансы, права трёх ролей и параллельные заявки. Для полного прогона `mvn test` нужны Docker с Testcontainers либо две выделенные тестовые базы (`ZEVS_TEST_DB_URL` для API, `ZEVS_CONSTRAINT_DB_URL` для ограничений, общие `ZEVS_TEST_DB_USER` и `ZEVS_TEST_DB_PASSWORD`). При отсутствии этих ресурсов соответствующие тесты пропускаются.

[Тесты интерфейса](../frontend/test) выполняются встроенным тестовым модулем Node.js через `npm test`. Они проверяют запросы к API, работу с датами, допустимые действия и расчёт свободных номеров. Сборку интерфейса проверяет `npm run build`.
