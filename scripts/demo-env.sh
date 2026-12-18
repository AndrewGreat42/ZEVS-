#!/bin/sh
# Create private credentials only on a fresh demo host.
set -euC
cd "$(dirname "$0")/.."
umask 077
if [ -e .env.zevs ]; then
    echo 'Файл .env.zevs уже существует. Существующие настройки сохранены.' >&2
    exit 1
fi
secret() {
    od -An -N 20 -t x1 /dev/urandom | tr -d '[:space:]'
}
{
    for key in POSTGRES_PASSWORD ZEVS_DEMO_ADMIN_PASSWORD ZEVS_DEMO_DESK_PASSWORD; do
        value=$(secret)
        [ "${#value}" -eq 40 ] || exit 1
        printf '%s=%s\n' "$key" "$value"
    done
} >.env.zevs
echo 'Учётные данные сохранены в закрытом файле .env.zevs на сервере.'
