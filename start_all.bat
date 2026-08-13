@echo off
REM Starts every backend microservice, each in its own console window.
REM All services share auth-service's venv (it already has every dependency
REM every other service needs), since only auth-service/venv exists locally.

set ROOT=%~dp0services
set PY=%~dp0services\auth-service\venv\Scripts\python.exe

if not exist "%PY%" (
    echo Could not find venv python at %PY%
    echo Run: python -m venv services\auth-service\venv  &&  services\auth-service\venv\Scripts\pip install -r services\auth-service\requirements.txt
    pause
    exit /b 1
)

call :run auth-service 8001
call :run bride-service 8002
call :run groom-service 8003
call :run approval-service 8004
call :run documents-service 8005
call :run horoscope-service 8006
call :run master-data-service 8007
call :run success-service 8008
call :run reports-service 8009
call :run notifications-service 8010
call :run cms-service 8011
call :run ads-service 8012
call :run settings-service 8013
call :run community-admin-service 8014
call :run roles-permissions-service 8015
call :run audit-logs-service 8016
call :run support-ticket-service 8017
call :run revenue-service 8018

echo.
echo All 18 services launching. Auth-service admin console: http://localhost:8001/admin/
echo Bride-service admin console: http://localhost:8002/admin/
exit /b 0

:run
netstat -ano | findstr ":%~2 " | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo Skipping %~1 - port %~2 is already in use ^(service is probably already running^)
    exit /b 0
)
start "%~1 (:%~2)" cmd /k "cd /d %ROOT%\%~1 && "%PY%" -m uvicorn app.main:app --reload --port %~2"
exit /b 0
