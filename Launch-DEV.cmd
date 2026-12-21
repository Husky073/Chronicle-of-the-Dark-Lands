@echo off
node "%~dp0serve-game.cjs" dev %*
if not errorlevel 1 exit /b 0
pause
exit /b 1
