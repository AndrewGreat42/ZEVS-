# ZEVS — Hotel CRM

**Тема:** Разработка CRM-системы для автоматизации деятельности малого гостиничного предприятия.

Учебный проект команды из четырёх человек. CRM предназначена для работы с номерным фондом, гостями и бронированиями небольшого отеля, включая заселение, выезд и проверку доступности номеров.

## Команда и управление проектом

- [Состав и распределение ролей](docs/management/roles.md)
- [Паспорт проекта](docs/management/passport.md)
- [План-график](docs/management/plan.md)


## Технологический стек

| Компонент | Технологии |
|---|---|
| Backend | Java 21, Spring Boot 3, Spring Web, Spring JDBC, Spring Security |
| Frontend | JavaScript, React, Vite |
| База данных | PostgreSQL 17, Flyway |
| API | REST, JSON |
| Тестирование | JUnit 5, GitHub Actions |
| Инфраструктура | GitHub, Issues/Projects, Docker Compose |

## Локальный запуск

Понадобятся JDK 21, Maven, Node.js 20+ и Docker.

1. В корне репозитория: `docker compose up -d`
2. Для демонстрации задайте пароли по [инструкции](docs/management/defense.md) и в каталоге `backend` выполните `SPRING_PROFILES_ACTIVE=demo mvn spring-boot:run`.
3. В каталоге `frontend`: `npm install`, затем `npm run dev`
4. Проверка сервера: http://localhost:8080/api/health
5. Frontend: http://localhost:5173

Комплект для сдачи и сведения о проверенной версии собраны в [оглавлении курсовой работы](docs/management/coursework.md).
