#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[dev-local] Levantando MongoDB y Redis en Docker..."
docker compose up -d mongo redis

echo "[dev-local] Esperando a que MongoDB esté healthy..."
until [ "$(docker inspect -f '{{.State.Health.Status}}' commerce-mongo 2>/dev/null || echo starting)" = "healthy" ]; do
  sleep 1
done

echo "[dev-local] Esperando a que Redis esté healthy..."
until [ "$(docker inspect -f '{{.State.Health.Status}}' commerce-redis 2>/dev/null || echo starting)" = "healthy" ]; do
  sleep 1
done

export MONGODB_URI="mongodb://localhost:27017/commerce-api"
export FOODSTARS_BASE_URL="http://localhost:4000"
export FOODSTARS_REDIS_URL="redis://localhost:6379"
export REDIS_URL="redis://localhost:6379"

echo "[dev-local] Ejecutando seed local..."
npm run seed

echo "[dev-local] Iniciando FoodStars mock en local (watch)..."
node --watch foodstars-mock/server.js &
MOCK_PID=$!

cleanup() {
  if kill -0 "$MOCK_PID" >/dev/null 2>&1; then
    kill "$MOCK_PID" >/dev/null 2>&1 || true
  fi
}

trap cleanup EXIT INT TERM

echo "[dev-local] Iniciando API Nest en watch..."
npm run start:dev
