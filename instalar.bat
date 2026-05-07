@echo off
setlocal

echo ==========================================
echo   Instalador - Inv-Wellcome
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado no PATH.
  echo Instale o Node.js em: https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERRO] NPM nao encontrado no PATH.
  echo Verifique a instalacao do Node.js.
  pause
  exit /b 1
)

echo [1/2] Verificando versoes...
node -v
npm -v
echo.

echo [2/2] Instalando dependencias...
call npm install
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao instalar dependencias.
  pause
  exit /b 1
)

echo.
echo [OK] Dependencias instaladas com sucesso.
echo Execute "iniciar.bat" para subir o sistema.
echo.
pause
endlocal
