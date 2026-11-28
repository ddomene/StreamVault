#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

export PYTHONIOENCODING=utf-8
export PYTHONUTF8=1

PYTHON_CMD=""

# 1. Priorizar entorno virtual local si existe
if [ -x "$SCRIPT_DIR/.venv/bin/python" ]; then
    PYTHON_CMD="$SCRIPT_DIR/.venv/bin/python"
elif [ -x "$SCRIPT_DIR/venv/bin/python" ]; then
    PYTHON_CMD="$SCRIPT_DIR/venv/bin/python"
elif command -v python3 >/dev/null 2>&1 && python3 -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 8) else 1)" 2>/dev/null; then
    PYTHON_CMD="python3"
elif command -v python >/dev/null 2>&1 && python -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 8) else 1)" 2>/dev/null; then
    PYTHON_CMD="python"
else
    echo ""
    echo "============================================================"
    echo "  [ERROR] Python 3.8+ no encontrado en el sistema."
    echo "============================================================"
    echo "Instala Python desde https://www.python.org/downloads/ o tu gestor de paquetes."
    exit 1
fi

exec "$PYTHON_CMD" "$SCRIPT_DIR/run.py" "$@"
