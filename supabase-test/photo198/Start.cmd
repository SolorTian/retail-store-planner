@echo off
cd /d "%~dp0"
set "PHOTO_DOWNLOAD_ROOT=%~dp0"
powershell.exe -NoProfile -Command "& ([ScriptBlock]::Create([IO.File]::ReadAllText((Join-Path $env:PHOTO_DOWNLOAD_ROOT 'Download-Photos.ps1')))) -ManifestPath (Join-Path $env:PHOTO_DOWNLOAD_ROOT 'photos.json')"
echo.
pause

