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

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0package-windows.ps1" %*
if errorlevel 1 (
  echo.
  echo Build failed. Review the message above.
  if defined INTERACTIVE pause
  exit /b 1
)

echo.
echo Portable EXE:
echo   %~dp0.desktop-dist\MermaidDesigner-portable.exe
if exist "%~dp0releases\MermaidDesigner-Setup-*.exe" (
  echo.
  echo Installer:
  for %%F in ("%~dp0releases\MermaidDesigner-Setup-*.exe") do echo   %%F
)
if defined INTERACTIVE pause
exit /b 0
