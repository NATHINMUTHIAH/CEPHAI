#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="${ROOT}/CephAI-Reliable"
FRONTEND_DIR="${APP_ROOT}/frontend"
DETECTOR_ROOT="${ROOT}/cephtrace-research"

export CEPHAI_ROOT="${APP_ROOT}"
export CEPHAI_DETECTOR_ROOT="${DETECTOR_ROOT}"
export CEPHAI_MODEL_DIR="${DETECTOR_ROOT}/models"

BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"

cleanup() {
    kill "${BACKEND_PID:-}" "${FRONTEND_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT

echo "Starting CephAI-Reliable Backend on http://127.0.0.1:${BACKEND_PORT}"
(cd "${APP_ROOT}" && python -m uvicorn backend.main:app --host 127.0.0.1 --port "${BACKEND_PORT}") &
BACKEND_PID=$!

echo "Starting CephAI-Reliable Frontend on http://127.0.0.1:${FRONTEND_PORT}"
(cd "${FRONTEND_DIR}" && npm run dev -- --host 127.0.0.1 --port "${FRONTEND_PORT}") &
FRONTEND_PID=$!

wait
