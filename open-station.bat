@echo off
:: =============================================
:: start.bat — Launch Station Hub CLI
:: Double-click this file to open the terminal
:: with the central launcher script.
:: =============================================
cd /d "%~dp0"
title Station Hub Central CLI
echo.
echo   Starting Station Hub Central CLI...
echo   Workspace: %~dp0
echo.
python station-hub.py
if errorlevel 1 (
    echo.
    echo   [!] Python failed. Trying python3...
    python3 station-hub.py
)
if errorlevel 1 (
    echo.
    echo   [ERROR] Python not found on this machine.
    echo   Install Python 3.11+ from https://www.python.org/downloads/
    echo   Make sure to check "Add Python to PATH" during install.
    echo.
)
pause