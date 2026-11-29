@echo off
REM Starts Community Matrimony locally: the one backend (every module, port 8000)
REM and the web app (port 3000). Needs PostgreSQL and Redis running, and
REM backend\.env (copy backend\.env.example).
REM First time:  python -m venv backend\.venv
REM              backend\.venv\Scripts\pip install -r backend\requirements-dev.txt

set ROOT=%~dp0
set PY=%ROOT%backend\.venv\Scripts\python.exe

if not exist "%PY%" (
    echo Could not find %PY% - see the first-time steps at the top of this file.
    pause
    exit /b 1
)

start "backend (:8000)" cmd /k "cd /d %ROOT%backend && %PY% -m uvicorn app.main:app --reload --port 8000"
start "web (:3000)" cmd /k "cd /d %ROOT%apps\web && npm run dev"

echo Backend: http://localhost:8000/health   Web: http://localhost:3000
echo Module APIs: http://localhost:8000/^<module^>/docs, e.g. /auth/docs
