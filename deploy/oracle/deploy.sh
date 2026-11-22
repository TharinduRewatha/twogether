#!/usr/bin/env bash
# Build & (re)start Twogether. Run from the repo root on the server:  bash deploy/oracle/deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

[ -f .env ] || { echo "❌ deploy/oracle/.env is missing — copy .env.example and fill it in"; exit 1; }
set -a; . ./.env; set +a
[ -n "${DOMAIN:-}" ] || { echo "❌ DOMAIN is empty in deploy/oracle/.env"; exit 1; }
[ -n "${MONGODB_URI:-}" ] || { echo "❌ MONGODB_URI is empty"; exit 1; }
[ -n "${AUTH_SECRET:-}" ] || { echo "❌ AUTH_SECRET is empty"; exit 1; }

echo "==> Pulling latest code"
git -C ../.. pull --ff-only

echo "==> Building & starting containers (first build takes a few minutes)"
docker compose up -d --build

echo "==> Seeding / updating game data (idempotent)"
docker compose exec -T app node_modules/.bin/tsx scripts/seed.ts

echo "==> Cleaning old images"
docker image prune -f >/dev/null

echo ""
echo "✅ Twogether is live at https://${DOMAIN}"
echo "   Health: https://${DOMAIN}/api/health   ·   Logs: docker compose -f deploy/oracle/docker-compose.yml logs -f app"
