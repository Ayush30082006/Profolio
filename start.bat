@echo off
REM ==========================================================
REM  ProFolio (AI-Powered Resume Generator) - one-click start (Windows)
REM  Needs Python 3.10 or newer. Node.js is NOT needed: the built website is in frontend\dist.
REM  Everything it installs stays inside this folder.
REM ==========================================================
cd /d "%~dp0"
set "PIP_CACHE_DIR=%~dp0.cache\pip"
set "npm_config_cache=%~dp0.cache\npm"

if not exist "backend\.venv\Scripts\python.exe" (
  echo [1/3] Creating Python virtual environment and installing packages. The first run takes a few minutes...
  python -m venv backend\.venv || (echo Python 3.10 or newer is required: https://www.python.org/downloads/ & pause & exit /b 1)
  backend\.venv\Scripts\python.exe -m pip install --upgrade pip
  backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt || (pause & exit /b 1)
)

if not exist "backend\.env" (
  echo [2/3] Creating backend\.env from backend\.env.example
  copy /y "backend\.env.example" "backend\.env" >nul
  echo       No AI key is set, so the built-in offline engine is used.
  echo       To use Gemma through Gemini, put your key after GOOGLE_API_KEY= in backend\.env and run start.bat again.
)

if not exist "frontend\dist\index.html" (
  echo [2/3] Building the website. This needs Node.js 20 or newer...
  pushd frontend & call npm install --no-fund --no-audit & call npm run build & popd
)

echo [3/3] Starting server on http://localhost:8000  (press Ctrl+C to stop)
start "" http://localhost:8000
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --port 8000
pause
