@echo off
setlocal EnableExtensions
chcp 65001 >nul
title StreamVault - Iniciador Web

cd /d "%~dp0"

set "PYTHONIOENCODING=utf-8"
set "PYTHONUTF8=1"
set "PYTHON_CMD="

REM 1. Priorizar entorno virtual local si existe
if exist "%~dp0.venv\Scripts\python.exe" (
    set "PYTHON_CMD="%~dp0.venv\Scripts\python.exe""
    goto :run_launcher
)
if exist "%~dp0venv\Scripts\python.exe" (
    set "PYTHON_CMD="%~dp0venv\Scripts\python.exe""
    goto :run_launcher
)

REM 2. Detectar Python 3.8+ instalado en el sistema (evitando el stub de Microsoft Store)
py -3 -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set "PYTHON_CMD=py -3"
    goto :run_launcher
)

python -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set "PYTHON_CMD=python"
    goto :run_launcher
)

python3 -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set "PYTHON_CMD=python3"
    goto :run_launcher
)

echo.
echo ============================================================
echo   [ERROR] No se encontro Python 3.8 o superior en el sistema
echo ============================================================
echo.
echo Descarga e instala Python desde: https://www.python.org/downloads/
echo Asegurate de marcar la casilla "Add Python to PATH" durante la instalacion.
echo.
pause
exit /b 1

:run_launcher
%PYTHON_CMD% "%~dp0run.py" %*
set "EXIT_CODE=%ERRORLEVEL%"

if %EXIT_CODE% NEQ 0 (
    echo.
    echo [ERROR] El servidor finalizo con codigo %EXIT_CODE%.
    pause
)

exit /b %EXIT_CODE%
