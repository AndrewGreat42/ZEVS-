# ZEVS Hotel CRM

Курсовая работа группы 4371 по дисциплине «Управление ИТ-проектами». Система для одной гостиницы помогает сотрудникам найти свободный номер, оформить бронь, заселить гостя и провести выезд. Сохранение двух действующих броней на один номер и пересекающиеся даты блокирует PostgreSQL.

**К защите** · [Комплект по контрольным точкам](docs/management/coursework.md) · [Чек-лист](docs/management/readiness-checklist.md) · [Показ](docs/management/defense.md) · [Вся документация](docs/README.md)

## Команда и проект

| Направление | Ответственный | Ветка направления |
|---|---|---|
| Документация и Git | Андрей Великий | `team/docs-git` |
| Сервер и API | Илья Смирнов | `team/backend` |
| Интерфейс | Элина Жамбалдоржиева | `team/frontend` |
| База данных и тесты | Илья Ежов | `team/database-tests` |

[План](docs/management/plan.md) · [Смета](docs/management/budget.md) · [Доска и испытания](docs/management/ZEVS.xlsx) · [Учёт времени](docs/management/time-tracking.md) · [Правила вклада](CONTRIBUTING.md)

## Состав сборки

Java 21 и Spring Boot 3 обслуживают [API](docs/design/api.md). React и Vite отвечают за интерфейс. PostgreSQL 17 хранит данные, Flyway обновляет схему. [Состояние веток](docs/management/branches.md) приведено на 18 декабря 2026 года.

Для полного сценария нужны `DeskController`, `SecurityConfig` с сессией и CSRF, `DemoEmployees`, пользовательский интерфейс с `frontend/src/api.js`, файл `frontend/package-lock.json` и обе миграции, V1 и V2. Документация описывает совместную сборку. Наличие файлов документации в ветке не означает, что в ней уже объединён код всех участников.

## Общий учебный стенд

[Руководство администратора](docs/management/ZEVS-Техническая-документация.docx), раздел 03, содержит порядок развёртывания. На стенде используют единый HTTPS-адрес. Веб-сервер раздаёт `frontend/dist`, передаёт `/api/*` в Spring Boot и возвращает `index.html` для клиентских маршрутов. Посторонним доступ к БД закрыт. Учебные данные вымышленные.

Перейдите на `/login`. До входа `GET /api/v1/auth/me` возвращает 401. После входа проверьте, что в меню нет отметки «Деморежим», а данные одного сотрудника видны другому после обновления страницы.

## Режим разработки для собранных исходников

Требуются JDK 21, Maven, Node.js 20+, Docker Compose и Bash. В первом терминале из корня подготовьте отдельную учебную БД. При использовании существующего тома укажите его действующий пароль. Не храните секреты в Git.

```bash
read -rsp 'Пароль учебной БД ' POSTGRES_PASSWORD
printf '\n'
export POSTGRES_PASSWORD
export DB_PASSWORD="$POSTGRES_PASSWORD"
export DB_USER=hotelcrm
export DB_URL=jdbc:postgresql://localhost:5433/hotelcrm
docker compose up -d --wait db
read -rsp 'Пароль demo-admin ' ZEVS_DEMO_ADMIN_PASSWORD
printf '\n'
read -rsp 'Пароль demo-desk ' ZEVS_DEMO_DESK_PASSWORD
printf '\n'
export ZEVS_DEMO_ADMIN_PASSWORD ZEVS_DEMO_DESK_PASSWORD
cd backend
SPRING_PROFILES_ACTIVE=demo mvn spring-boot:run
```

Задайте разные пароли сотрудников длиной 12–70 символов ASCII. В этой конфигурации профиль `demo` создаёт или обновляет учебные записи через `DemoEmployees`. Проверка сервера доступна по `http://localhost:8080/api/health`. Во втором терминале из корня выполните команды для клиента.

```bash
cd frontend
npm ci
npm run dev
```

Откройте `http://localhost:5173/login` либо путь `/login` по адресу, который выдал Vite. Цель прокси по умолчанию — `http://localhost:8080`. Для другого сервера задайте `ZEVS_API_TARGET` перед запуском Vite. Автономный режим `npm run demo` предназначен только для знакомства с интерфейсом. Приёмочные испытания выполняют на общей версии с API и PostgreSQL.
