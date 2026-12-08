@echo off
cd /d "%~dp0"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" (
 "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" -m pip install --target "%~dp0vendor" -r "%~dp0requirements.txt"
) else (
 py -3.12 -m pip install --target "%~dp0vendor" -r "%~dp0requirements.txt"
)
pause
