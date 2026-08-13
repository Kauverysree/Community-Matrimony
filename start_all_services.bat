@echo off
set ROOT=D:\Workspace\CommunityMatrimony\services
set VENV_PY=%ROOT%\auth-service\venv\Scripts\python.exe

start "auth-service (8001)"             cmd /k "cd /d %ROOT%\auth-service && venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001"
start "bride-service (8002)"            cmd /k "cd /d %ROOT%\bride-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8002"
start "groom-service (8003)"            cmd /k "cd /d %ROOT%\groom-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8003"
start "approval-service (8004)"         cmd /k "cd /d %ROOT%\approval-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8004"
start "documents-service (8005)"        cmd /k "cd /d %ROOT%\documents-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8005"
start "horoscope-service (8006)"        cmd /k "cd /d %ROOT%\horoscope-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8006"
start "master-data-service (8007)"      cmd /k "cd /d %ROOT%\master-data-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8007"
start "success-service (8008)"          cmd /k "cd /d %ROOT%\success-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8008"
start "reports-service (8009)"          cmd /k "cd /d %ROOT%\reports-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8009"
start "notifications-service (8010)"    cmd /k "cd /d %ROOT%\notifications-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8010"
start "cms-service (8011)"              cmd /k "cd /d %ROOT%\cms-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8011"
start "ads-service (8012)"              cmd /k "cd /d %ROOT%\ads-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8012"
start "settings-service (8013)"         cmd /k "cd /d %ROOT%\settings-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8013"
start "community-admin-service (8014)"  cmd /k "cd /d %ROOT%\community-admin-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8014"
start "roles-permissions-service (8015)" cmd /k "cd /d %ROOT%\roles-permissions-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8015"
start "audit-logs-service (8016)"       cmd /k "cd /d %ROOT%\audit-logs-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8016"
start "support-ticket-service (8017)"   cmd /k "cd /d %ROOT%\support-ticket-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8017"
start "revenue-service (8018)"          cmd /k "cd /d %ROOT%\revenue-service && %VENV_PY% -m uvicorn app.main:app --reload --port 8018"
