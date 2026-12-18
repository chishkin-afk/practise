#!/usr/bin/env bash
# Create local configuration without deleting source or replacing existing secrets.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [ -e .env ]; then
  printf '%s\n' '.env уже существует; настройки сохранены.'
else
  umask 077
  cp .env.example .env
  if command -v openssl >/dev/null 2>&1; then
    jwt_secret=$(openssl rand -hex 32)
    task_env=$(mktemp)
    sed "s/^JWT_SECRET=.*/JWT_SECRET=$jwt_secret/" .env > "$task_env"
    cat "$task_env" > .env
    rm "$task_env"
  fi
  printf '%s\n' '.env создан. Заполните Cloudpub и ключи приложения Битрикс24.'
fi
printf '%s\n' 'Запуск: make dev-node'
