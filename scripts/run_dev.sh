#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source ~/projects/venv/bin/activate
uvicorn app.main:app --reload --port 8000 &
BACK=$!
trap 'kill $BACK 2>/dev/null' EXIT
cd frontend
npm run dev
