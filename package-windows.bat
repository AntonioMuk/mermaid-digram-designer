@echo off
setlocal
cd /d "%~dp0"

set "INTERACTIVE="
if "%~1"=="" set "INTERACTIVE=1"

where powershell >nul 2>nul
if errorlevel 1 (
  echo PowerShell is required to build the portable EXE.
  if defined INTERACTIVE pause
  exit /b 1
)

set "WIN7="
for %%A in (%*) do if /I "%%~A"=="-Win7" set "WIN7=1"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0package-windows.ps1" %*
if errorlevel 1 (
  echo.
  echo Build failed. Review the message above.
  if defined INTERACTIVE pause
  exit /b 1
)

echo.
if defined WIN7 (
  echo Portable EXE:
  echo   %~dp0.desktop-dist-win7\MermaidDesigner-portable-win7.exe
) else (
  echo Portable EXE:
  echo   %~dp0.desktop-dist\MermaidDesigner-portable.exe
)
if defined INTERACTIVE pause
exit /b 0
