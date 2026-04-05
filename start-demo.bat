@echo off
setlocal EnableExtensions
cd /d "%~dp0."

REM If port 8000 is free, you can change this to 8000
set "API_PORT=8001"

if not exist "venv\Scripts\python.exe" (
  echo [ERROR] venv\Scripts\python.exe not found.
  echo From this folder run:  python -m venv venv
  echo Then:  venv\Scripts\pip install -r backend\requirements.txt
  pause
  exit /b 1
)

if not exist "frontend\node_modules\" (
  echo [WARN] Run once:  cd frontend ^&^& npm install
  echo.
)

echo Starting API on port %API_PORT% ...
start "CropDoctor API" cmd /k pushd "%CD%" ^&^& venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port %API_PORT%

echo Waiting for API to boot...
timeout /t 5 /nobreak >nul

echo Starting frontend (VITE_API_URL=http://127.0.0.1:%API_PORT%) ...
start "CropDoctor UI" cmd /k pushd "%CD%\frontend" ^&^& set VITE_API_URL=http://127.0.0.1:%API_PORT% ^&^& npm run dev

echo.
echo  Open in browser:  http://127.0.0.1:5173
echo  API Swagger:       http://127.0.0.1:%API_PORT%/docs
echo.
echo  Close the two windows titled "CropDoctor API" and "CropDoctor UI" to stop.
pause
