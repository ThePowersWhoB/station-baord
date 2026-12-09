#!/usr/bin/env bash
# =============================================
# open-station-linux.sh — Launch Station Hub CLI (Linux)
# Run or double-click to open terminal with Station Hub
# =============================================
cd "$(dirname "$0")"

echo ""
echo "  Starting Station Hub Central CLI..."
echo "  Workspace: $(pwd)"
echo ""

if command -v python3 &> /dev/null; then
    python3 station-hub.py "$@"
elif command -v python &> /dev/null; then
    python station-hub.py "$@"
else
    echo ""
    echo "  [ERROR] Python 3.9+ was not detected in your system PATH."
    echo "  Please install Python from https://www.python.org/ or your package manager."
    echo ""
    read -p "Press enter to exit..."
    exit 1
fi
