@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 exit /b 1
if not exist "%~dp0output" mkdir "%~dp0output"
echo [%date% %time%] Launcher entered >> "%~dp0output\startup.log"

where node.exe >nul 2>&1
if errorlevel 1 (
  echo [QuizNest] Node.js was not found. Install Node.js and try again.
  goto failed
)

node.exe "%~dp0scripts\check-service.mjs"
set "quiznest_check_exit=%errorlevel%"
echo [%date% %time%] Service check: %quiznest_check_exit% >> "%~dp0output\startup.log"
if "%quiznest_check_exit%"=="2" goto start_service
if not "%quiznest_check_exit%"=="0" goto failed
if /i "%BROWSER%"=="none" exit /b 0
start "" "http://localhost:5173/"
echo [%date% %time%] Browser launch: %errorlevel% >> "%~dp0output\startup.log"
if errorlevel 1 goto failed
exit /b 0

:start_service
where pnpm.cmd >nul 2>&1
if errorlevel 1 (
  echo [QuizNest] pnpm was not found. Install pnpm and try again.
  goto failed
)

if not exist "apps\web\node_modules\.bin\vite.cmd" (
  echo [QuizNest] Installing project dependencies...
  call pnpm.cmd install --frozen-lockfile
  if errorlevel 1 goto failed
)

echo [QuizNest] Starting at http://localhost:5173
echo [QuizNest] Keep this window open. Press Ctrl+C to stop the server.
echo.
call pnpm.cmd --filter web exec vite --host localhost --port 5173 --strictPort --open
if errorlevel 1 (
  echo.
  echo [QuizNest] Startup failed. If port 5173 is in use, close the previous server first.
  goto failed
)
exit /b 0

:failed
echo.
echo [QuizNest] See the error above. Press any key to close this window.
pause >nul
exit /b 1
