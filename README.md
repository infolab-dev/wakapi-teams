# Wakapi Teams

Командная аналитика для собственного сервера Wakapi. [Требования](docs/requirements.md) · [Архитектура](docs/architecture.md) · [План](docs/plan.md).

Для сборки нужны Go 1.24+, Node 22 и npm. Команда sh ops/build.sh выполняет тесты и собирает teams для Linux amd64. Для запуска задайте DB_PASSWORD случайной hex-строкой в .env с правами 0600 и выполните docker compose up -d --wait. Статус на http://127.0.0.1:13001/api/health содержит SHA.

Выпуск из чистой ветки main через sh ops/release.sh использует SSH-хост из TEAMS_SSH_HOST и заранее созданный каталог из TEAMS_DEPLOY_PATH с .env. Для отката на сервере из этого каталога используйте sudo docker compose --env-file .env -f releases/<SHA>/compose.yaml up -d --wait и переключите ссылку current на проверенный выпуск. БД сохраняется в именованном томе. Проверяйте совместимость схемы.
