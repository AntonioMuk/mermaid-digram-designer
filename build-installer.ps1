param(
  [string]$Version = "1.0.1",
  [string]$PortableExe = "",
  [string]$OutputDir = "releases",
  # Build the Windows 7 variant: it uses the Win7 portable EXE and installs into its own folder.
  [switch]$Win7
)

$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
if ($Win7) {
  $VariantSuffix = "-win7"
  $AppFolder = "mermaid-digram-designer-win7"
  $AppExeName = "MermaidDesigner-Win7.exe"
  $RegKey = "Mermaid Designer Win7"
  $ShortcutName = "Mermaid Designer Win7"
  $DefaultPortable = Join-Path $Root ".desktop-dist-win7\MermaidDesigner-portable-win7.exe"
} else {
  $VariantSuffix = ""
  $AppFolder = "mermaid-digram-designer"
  $AppExeName = "MermaidDesigner.exe"
  $RegKey = "Mermaid Designer"
  $ShortcutName = "Mermaid Designer"
  $DefaultPortable = Join-Path $Root ".desktop-dist\MermaidDesigner-portable.exe"
}
if (-not $PortableExe) {
  $PortableExe = $DefaultPortable
}
if (-not [System.IO.Path]::IsPathRooted($PortableExe)) {
  $PortableExe = Join-Path $Root $PortableExe
}
if (-not (Test-Path $PortableExe)) {
  throw "Portable EXE not found: $PortableExe. Run package-windows.ps1 first."
}
if (-not [System.IO.Path]::IsPathRooted($OutputDir)) {
  $OutputDir = Join-Path $Root $OutputDir
}
New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null

$nsisCandidates = @(
  (Join-Path $env:LOCALAPPDATA "electron-builder\Cache\nsis\nsis-3.0.4.1\Bin\makensis.exe"),
  (Join-Path $env:LOCALAPPDATA "electron-builder\Cache\nsis\nsis-3.0.4.1\makensis.exe"),
  (Join-Path ${env:ProgramFiles(x86)} "NSIS\makensis.exe"),
  (Join-Path $env:ProgramFiles "NSIS\makensis.exe")
) | Where-Object { $_ -and (Test-Path $_) }

$makensis = $nsisCandidates | Select-Object -First 1
if (-not $makensis) {
  $cacheRoot = Join-Path $env:LOCALAPPDATA "electron-builder\Cache\nsis"
  if (Test-Path $cacheRoot) {
    $makensis = Get-ChildItem -LiteralPath $cacheRoot -Recurse -Filter makensis.exe -File |
      Sort-Object LastWriteTime -Descending |
      Select-Object -First 1 -ExpandProperty FullName
  }
}
if (-not $makensis) {
  throw "NSIS makensis.exe was not found. Run package-windows.ps1 once to populate the electron-builder cache, or install NSIS."
}

$outFile = Join-Path $OutputDir "MermaidDesigner-Setup-$Version$VariantSuffix.exe"
$isOwnVariant = {
  param([System.IO.FileInfo]$File)
  if ($Win7) { return $File.Name -like "*-win7.exe" }
  return $File.Name -notlike "*-win7.exe"
}
Get-ChildItem -LiteralPath $OutputDir -Filter "MermaidDesigner-Setup-*.exe" -File -ErrorAction SilentlyContinue |
  Where-Object { & $isOwnVariant $_ } |
  ForEach-Object {
    try { Remove-Item -LiteralPath $_.FullName -Force }
    catch { Write-Warning ("Could not remove old installer: " + $_.FullName) }
  }

$workDir = Join-Path $env:TEMP ("mermaid-designer-installer-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $workDir -Force | Out-Null

try {
  $nsi = @'
Unicode true
__SETUP_ICON__!include "MUI2.nsh"

Name "Mermaid Designer"
OutFile "__OUTFILE__"
InstallDir "$LOCALAPPDATA\Programs"
InstallDirRegKey HKCU "Software\__REG_KEY__" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "Mermaid Designer"

!define MUI_ABORTWARNING
!define MUI_DIRECTORYPAGE_TEXT_TOP "Choose the base install location. The installer creates the __APP_FOLDER__ subdirectory and places the application EXE inside it."
!define MUI_FINISHPAGE_RUN "$INSTDIR\__APP_FOLDER__\__APP_EXE__"
!define MUI_FINISHPAGE_RUN_TEXT "Run Mermaid Designer"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "English"

LangString NAME_SEC_APP ${LANG_SIMPCHINESE} "Mermaid Designer application"
LangString NAME_SEC_APP ${LANG_ENGLISH} "Mermaid Designer application"
LangString NAME_SEC_DESKTOP ${LANG_SIMPCHINESE} "Create desktop shortcut"
LangString NAME_SEC_DESKTOP ${LANG_ENGLISH} "Create desktop shortcut"
LangString DESC_SEC_APP ${LANG_SIMPCHINESE} "Install Mermaid Designer into the __APP_FOLDER__ folder under the selected location."
LangString DESC_SEC_APP ${LANG_ENGLISH} "Install Mermaid Designer into the __APP_FOLDER__ folder under the selected location."
LangString DESC_SEC_DESKTOP ${LANG_SIMPCHINESE} "Create a Mermaid Designer shortcut on the desktop. Selected by default; clear it to skip."
LangString DESC_SEC_DESKTOP ${LANG_ENGLISH} "Create a Mermaid Designer shortcut on the desktop. Selected by default; clear it to skip."

Section "$(NAME_SEC_APP)" SEC_APP
  SectionIn RO
  SetShellVarContext current
  CreateDirectory "$INSTDIR\__APP_FOLDER__"
  SetOutPath "$INSTDIR\__APP_FOLDER__"
  IfFileExists "$INSTDIR\__APP_FOLDER__\__APP_EXE__" 0 +2
    Delete "$INSTDIR\__APP_FOLDER__\__APP_EXE__"
  File "/oname=__APP_EXE__" "__PORTABLE_EXE__"
  WriteRegStr HKCU "Software\__REG_KEY__" "InstallDir" "$INSTDIR"
SectionEnd

Section "$(NAME_SEC_DESKTOP)" SEC_DESKTOP
  SetShellVarContext current
  CreateShortCut "$DESKTOP\__SHORTCUT__.lnk" "$INSTDIR\__APP_FOLDER__\__APP_EXE__"
SectionEnd

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SEC_APP} $(DESC_SEC_APP)
  !insertmacro MUI_DESCRIPTION_TEXT ${SEC_DESKTOP} $(DESC_SEC_DESKTOP)
!insertmacro MUI_FUNCTION_DESCRIPTION_END
'@

  $setupIcon = Join-Path $Root "icon\app-icon.ico"
  if (Test-Path $setupIcon) {
    # MUI2.nsh replaces the plain "Icon" directive with its own MUI_ICON, so the icon
    # must be injected through MUI_ICON / MUI_UNICON before MUI2.nsh is included.
    $iconDirective = '!define MUI_ICON "' + $setupIcon + '"' + "`r`n" +
                     '!define MUI_UNICON "' + $setupIcon + '"' + "`r`n"
  } else {
    $iconDirective = ""
    Write-Warning ("Setup icon not found: " + $setupIcon + ". The installer will use the default NSIS icon.")
  }

  $nsi = $nsi.Replace("__OUTFILE__", $outFile).Replace("__PORTABLE_EXE__", $PortableExe).Replace("__SETUP_ICON__", $iconDirective).Replace("__APP_FOLDER__", $AppFolder).Replace("__APP_EXE__", $AppExeName).Replace("__REG_KEY__", $RegKey).Replace("__SHORTCUT__", $ShortcutName)
  $nsiPath = Join-Path $workDir "installer.nsi"
  $utf8Bom = New-Object System.Text.UTF8Encoding($true)
  [System.IO.File]::WriteAllText($nsiPath, $nsi, $utf8Bom)

  Write-Host "Building installer..."
  & $makensis /V2 $nsiPath
  if ($LASTEXITCODE -ne 0) { throw "NSIS failed with exit code $LASTEXITCODE." }
  if (-not (Test-Path $outFile)) { throw "Installer output was not created: $outFile" }

  Get-ChildItem -LiteralPath $OutputDir -Filter "MermaidDesigner-Setup-*.exe" -File |
    Where-Object { $_.FullName -ne $outFile -and (& $isOwnVariant $_) } |
    ForEach-Object {
      try { Remove-Item -LiteralPath $_.FullName -Force }
      catch { Write-Warning ("Could not remove old installer: " + $_.FullName) }
    }

  Write-Host ""
  Write-Host "Installer:"
  Write-Host ("  " + $outFile)
  Write-Host ("  " + [math]::Round((Get-Item $outFile).Length / 1MB, 1) + " MB")
} finally {
  if (Test-Path $workDir) {
    try { Remove-Item -LiteralPath $workDir -Recurse -Force } catch { }
  }
}
