@echo off
chcp 65001 >nul
pushd "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "process.exit(parseInt(process.versions.node) < 18 ? 1 : 0)"
if errorlevel 1 goto nonode
node server.mjs %*
if errorlevel 1 pause
exit /b
:nonode
echo.
echo   This app needs Node.js, version 18 or newer.
echo   Get it from https://nodejs.org (the button marked LTS), install it, then start this app again.
echo.
pause
