@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  echo Python wurde nicht gefunden. Installiere Python 3 und aktiviere den Launcher "py".
  pause
  exit /b 1
)
start "" http://localhost:8000
echo SKYBOUND laeuft unter http://localhost:8000
echo Dieses Fenster offen lassen. Zum Beenden STRG+C druecken.
py -m http.server 8000
pause
