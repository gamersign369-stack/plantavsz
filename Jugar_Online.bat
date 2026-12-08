@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instalalo desde nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b
)
node iniciar.js
pause
