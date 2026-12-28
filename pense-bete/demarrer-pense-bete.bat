@echo off
title Pense-bete
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js est introuvable. Installez-le depuis https://nodejs.org puis relancez ce fichier.
    pause
    exit /b 1
)

if exist "node_modules\electron\dist\electron.exe" goto lancer

echo Premiere utilisation : installation en cours, quelques minutes...
call npm ci --no-audit --no-fund
if errorlevel 1 goto erreur
call npx --no-install install-electron
if errorlevel 1 goto erreur
if not exist "node_modules\electron\dist\electron.exe" goto erreur

:lancer
start "" "node_modules\electron\dist\electron.exe" "%CD%"
exit /b 0

:erreur
echo.
echo L'installation a echoue. Verifiez la connexion Internet puis relancez ce fichier.
pause
exit /b 1
