#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/Applications/Docker.app/Contents/Resources/bin:$HOME/.docker/bin:$PATH"
docker info >/dev/null || { echo "Запустите Docker Desktop"; exit 1; }
if [ ! -f .env.zevs ]; then
    if docker volume inspect zevs-git_data >/dev/null 2>&1; then
        echo 'Скопируйте .env.zevs из предыдущей папки проекта.'
        exit 1
    fi
    sh scripts/demo-env.sh
fi
echo "Собираю интерфейс и сервер…"
docker run --rm -v "$PWD/frontend:/ui" -v /ui/node_modules -w /ui node:22-alpine \
    sh -ec 'npm ci --no-audit --no-fund && npm run build'
docker run --rm -v "$PWD/frontend/dist:/build/frontend/dist:ro" \
    -v "$PWD/backend:/build/backend" -v zevs-git-maven:/root/.m2 \
    -w /build/backend maven:3.9-eclipse-temurin-21 mvn -B -ntp -Pweb -Dmaven.test.skip=true clean package
export ZEVS_PORT=8196
docker compose --env-file .env.zevs -p zevs-git -f compose.app.yaml up -d --wait db
docker compose --env-file .env.zevs -p zevs-git -f compose.app.yaml up -d --no-deps --force-recreate --wait app
echo 'http://127.0.0.1:8196/login'
echo 'Пароли demo-admin и demo-desk сохранены в .env.zevs'
if [ "$(uname -s)" = Darwin ]; then
    open http://127.0.0.1:8196/login
    open -a TextEdit .env.zevs
fi
