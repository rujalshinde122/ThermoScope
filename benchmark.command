#!/bin/bash
set -e
cd "$(dirname "$0")"
export PYTORCH_ENABLE_MPS_FALLBACK=0
if ! command -v python3 >/dev/null; then
 echo "Install native Apple Silicon Python 3.12 from python.org and run again."
 exit 1
fi
if [[ "$(python3 -c 'import platform;print(platform.machine())')" != arm64 ]]; then
 echo "Use a native arm64 Python on the M5. This Python is running under another architecture."
 exit 1
fi
if [ ! -d .venv ]; then python3 -m venv .venv; fi
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python engine/bench.py
echo "Open ThermoScope.html → Compute Lab → Load results.json"
