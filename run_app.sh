#!/usr/bin/env bash
set -euo pipefail

# Resolve the release root from this script's location.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT="${ROOT}/CephAI-Reliable"
DETECTOR="${ROOT}/cephtrace-research"

# Validate expected project structure.
if [[ ! -f "${PROJECT}/app.py" ]]; then
    echo "ERROR: Application not found: ${PROJECT}/app.py" >&2
    exit 1
fi

if [[ ! -f "${DETECTOR}/cephtrace/predict.py" ]]; then
    echo "ERROR: CephTrace package not found: ${DETECTOR}/cephtrace/predict.py" >&2
    exit 1
fi

if [[ ! -d "${DETECTOR}/models" ]]; then
    echo "ERROR: Detector models directory not found: ${DETECTOR}/models" >&2
    exit 1
fi

# Configure paths expected by app.py.
export CEPHAI_ROOT="${PROJECT}"
export CEPHAI_DETECTOR="${DETECTOR}/scripts/run_inference.py"
export CEPHAI_MODEL_DIR="${DETECTOR}/models"

# Defaults can be overridden by the caller.
HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-8502}"

echo "CephAI-Reliable"
echo "Project:  ${PROJECT}"
echo "Detector: ${DETECTOR}"
echo "Models:   ${DETECTOR}/models"
echo "Address:  ${HOST}:${PORT}"
echo

cd "${PROJECT}"

exec python -m streamlit run app.py \
    --server.address "${HOST}" \
    --server.port "${PORT}" \
    --server.headless true
