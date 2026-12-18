# Работа с изменениями

1. Выберите задачу на листе «Задачи» [книги проекта](docs/management/ZEVS.xlsx). Для GitHub доступны шаблоны [задачи](.github/ISSUE_TEMPLATE/feature.md) и [ошибки](.github/ISSUE_TEMPLATE/bug.md).
2. Создайте ветку от актуальной `main`, например `feature/T-13-db-migrations`. Ветки направлений — `team/docs-git`, `team/backend`, `team/frontend` и `team/database-tests`.
3. При изменении поведения обновите [контракт API](docs/design/api.md), требования и сценарии проверок. Запишите [время работы](time/README.md).
4. Откройте [Pull Request](.github/pull_request_template.md) с описанием изменений, ссылкой на задачу и результатами проверок. Перед слиянием в `main` дождитесь проверки другим участником и успешного CI.

В Git не должны попадать пароли, токены, реальные данные гостей, `.env`, `target` и `node_modules`.
