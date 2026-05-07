@echo off
setlocal

echo ==========================================
echo   Inicializacao - Inv-Wellcome
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado no PATH.
  echo Rode "instalar.bat" apos instalar o Node.js.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERRO] NPM nao encontrado no PATH.
  echo Rode "instalar.bat" apos corrigir o Node.js.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] Dependencias nao encontradas. Rodando instalacao...
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
  )
)

echo Iniciando sistema...
echo API: http://localhost:4666
echo Frontend: http://localhost:4667
echo.
call npm run dev

endlocal
