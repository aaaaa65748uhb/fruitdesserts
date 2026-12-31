@echo off
rem Double-click to start Lessonly on Windows.
title Lessonly
cd /d "%~dp0"

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)" >nul 2>nul
if errorlevel 1 goto nonode

echo Preparing Lessonly. The first time takes a minute or two...
call npm install --no-audit --no-fund --loglevel=error
if errorlevel 1 goto failed
call npm run build --silent -- --logLevel error
if errorlevel 1 goto failed

echo.
echo Lessonly opens in your browser at http://localhost:4600
echo Keep this window open while you work. Close it to stop.
echo.
node server/index.ts --open
pause
exit /b

:nonode
echo.
echo Lessonly needs Node.js 22.18 or newer. The download page opens now.
echo Install the LTS version, then double-click this file again.
start "" "https://nodejs.org"
pause
exit /b 1

:failed
echo.
echo Setup did not finish. Check the internet connection and try again.
pause
exit /b 1
