#!/bin/sh
set -eu
cd "$(dirname "$0")"
if ! docker info >/dev/null 2>&1; then
  echo "Запусти Docker Desktop и повтори команду."
  exit 1
fi
docker compose up --build -d --wait
echo 'http://127.0.0.1:8080'
if [ "$(uname)" = Darwin ]; then open http://127.0.0.1:8080; fi
