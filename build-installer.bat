@echo off
setlocal
cd /d "%~dp0"

set "INTERACTIVE="
if "%~1"=="" set "INTERACTIVE=1"

where powershell >nul 2>nul
if errorlevel 1 (
  echo PowerShell is required to build the installer.
  if defined INTERACTIVE pause
  exit /b 1
)

echo Building installer only. The portable EXE is reused, not rebuilt.
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-installer.ps1" %*
if errorlevel 1 (
  echo.
  echo Installer build failed. Review the message above.
  if defined INTERACTIVE pause
  exit /b 1
)

if exist "%~dp0releases\MermaidDesigner-Setup-*.exe" (
  echo.
  echo Installer:
  for %%F in ("%~dp0releases\MermaidDesigner-Setup-*.exe") do echo   %%F
)
if defined INTERACTIVE pause
exit /b 0
