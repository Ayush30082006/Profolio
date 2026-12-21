@echo off
REM Rebuild the React app after changing files in frontend\src
cd /d "%~dp0frontend"
set "npm_config_cache=%~dp0.cache\npm"
call npm run build
pause
