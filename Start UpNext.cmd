@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 or newer from https://nodejs.org/ and try again.
  goto error
)
if exist start.mjs (
  node start.mjs
  if errorlevel 1 goto error
  exit /b 0
)
if not exist package-lock.json (
  echo Extract the whole UpNext folder first.
  goto error
)
if not exist node_modules (
  call npm ci
  if errorlevel 1 goto error
)
call npm run local
if errorlevel 1 goto error
exit /b 0
:error
pause
exit /b 1
