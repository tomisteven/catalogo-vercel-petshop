@echo off
cd /d "%~dp0"
title Poroto Mayorista
if not exist node_modules (
  echo Instalando dependencias...
  call npm install
)
if not exist dist (
  echo Compilando la app...
  call npm run build
)
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3100"
node dev/vercel-server.js
