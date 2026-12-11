[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [string]$Registry = "https://registry.npmjs.org",
  # Mirror used to download the Electron binary; set to "" to use the default GitHub URL.
  [string]$ElectronMirror = "https://npmmirror.com/mirrors/electron/",
  # Wipe .desktop-build / .desktop-dist and reinstall dependencies from scratch.
  [switch]$Clean,
  # Build only the portable EXE and skip the NSIS setup package.
  [Alias("SkipInstaller")]
  [switch]$NoSetup,
  # Only write main.js / package.json / web assets, then stop.
  [Alias("PrepareOnly")]
  [switch]$WrapperOnly,
  # Kept for backwards compatibility; reusing dependencies is now the default.
  [Alias("SkipInstall")]
  [switch]$ReuseDeps
)

$ErrorActionPreference = "Stop"

function Write-Step {
  param([string]$Message)
  Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] " + $Message)
}

$Root = $PSScriptRoot
$BuildDir = Join-Path $Root ".desktop-build"
$DistDir = Join-Path $Root ".desktop-dist"
$AppDir = Join-Path $BuildDir "web"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js is required. Install Node.js 18 or newer first."
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw "npm is required. Install Node.js 18 or newer first."
}

# Only one packaging run may write into the build folders; a second run would delete
# package.json / node_modules while the first one is still using them.
$buildLock = New-Object System.Threading.Mutex($false, "MermaidDesigner-Packaging")
if (-not $buildLock.WaitOne(0)) {
  throw "Another packaging run is already in progress. Wait for it to finish (or close its window) and try again."
}

function Close-ProcessesLockingPath {
  param([string]$Directory)

  $prefix = $Directory.TrimEnd('\') + '\'
  $candidates = @()
  foreach ($proc in (Get-Process -ErrorAction SilentlyContinue)) {
    if ($proc.Id -eq $PID) { continue }
    $exe = $null
    try { $exe = $proc.Path } catch { $exe = $null }
    if ($exe -and $exe.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) {
      $candidates += $proc
    }
  }

  if ($candidates.Count -eq 0) {
    foreach ($name in @("Mermaid Designer", "MermaidDesigner", "electron")) {
      $candidates += @(Get-Process -Name $name -ErrorAction SilentlyContinue)
    }
  }

  $candidates = @($candidates | Where-Object { $_ -and ($_.Id -ne $PID) } | Sort-Object Id -Unique)
  if ($candidates.Count -eq 0) { return $false }

  foreach ($proc in $candidates) {
    try {
      if (-not $proc.HasExited -and $proc.MainWindowHandle -ne 0) { $proc.CloseMainWindow() | Out-Null }
    } catch { }
  }
  Start-Sleep -Milliseconds 1200

  foreach ($proc in $candidates) {
    $exited = $false
    try {
      if ($proc.HasExited) {
        $exited = $true
      } else {
        $proc.Kill()
        $exited = $proc.WaitForExit(3000)
        if (-not $exited) { $exited = $proc.HasExited }
      }
    } catch {
      try { $exited = $proc.HasExited } catch { $exited = $false }
    }
    if ($exited) {
      Write-Host ("Closed process " + $proc.ProcessName + " (PID " + $proc.Id + ") that was locking the build folder.")
    } else {
      Write-Warning ("Cannot close " + $proc.ProcessName + " (PID " + $proc.Id + "). Close its window manually, then run the script again.")
    }
  }
  Start-Sleep -Milliseconds 800
  return $true
}

function Remove-BuildOutput {
  param([string]$Path)

  if (-not (Test-Path $Path)) { return }
  try {
    Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction Stop
    return
  } catch {
    $reason = $_.Exception.Message
  }

  if (Close-ProcessesLockingPath $Path) {
    try {
      Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction Stop
      return
    } catch {
      $reason = $_.Exception.Message
    }
  }

  Write-Warning ("Could not fully clean the previous output directory: " + $reason)
}

$builderCmd = Join-Path $BuildDir "node_modules\.bin\electron-builder.cmd"
$electronExe = Join-Path $BuildDir "node_modules\electron\dist\electron.exe"
# Dependencies count as ready only when both electron-builder and the Electron binary exist;
# a half-finished install (postinstall aborted) must be reinstalled.
$depsReady = (Test-Path $builderCmd) -and (Test-Path $electronExe)

if ($Clean) {
  Write-Step "Cleaning .desktop-build and .desktop-dist (dependencies will be reinstalled)"
  Remove-BuildOutput $BuildDir
  Remove-BuildOutput $DistDir
  $depsReady = $false
} elseif (-not $WrapperOnly) {
  Write-Step "Cleaning previous build output (.desktop-dist)"
  Remove-BuildOutput $DistDir
}

if (Test-Path $AppDir) { Remove-BuildOutput $AppDir }
New-Item -ItemType Directory -Path $BuildDir, $DistDir, $AppDir -Force | Out-Null

Write-Step "Staging web assets into .desktop-build\web"
Copy-Item -LiteralPath (Join-Path $Root "index.html") -Destination $AppDir
Copy-Item -LiteralPath (Join-Path $Root "css") -Destination $AppDir -Recurse
Copy-Item -LiteralPath (Join-Path $Root "js") -Destination $AppDir -Recurse
Copy-Item -LiteralPath (Join-Path $Root "icon") -Destination $AppDir -Recurse

$appIcon = Join-Path $Root "icon\app-icon.ico"
if (-not (Test-Path $appIcon)) {
  throw "Application icon not found: $appIcon"
}
Copy-Item -LiteralPath $appIcon -Destination (Join-Path $BuildDir "app-icon.ico")

$mainJs = @'
const { app, BrowserWindow, Menu, protocol, session } = require("electron");
const path = require("path");
const fs = require("fs");

const WEB_ROOT = path.join(__dirname, "web");

app.commandLine.appendSwitch("enable-features", "FileSystemAccessAPI");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

if (process.env.PORTABLE_EXECUTABLE_DIR) {
  try {
    const portableData = path.join(process.env.PORTABLE_EXECUTABLE_DIR, "MermaidDesigner-data");
    fs.mkdirSync(portableData, { recursive: true });
    app.setPath("userData", portableData);
  } catch (_) {
    // Fall back to the normal Electron userData directory.
  }
}

let mainWindow = null;

function configurePermissions() {
  const ses = session.defaultSession;

  ses.setPermissionRequestHandler(function (_webContents, _permission, callback) {
    callback(true);
  });

  ses.setPermissionCheckHandler(function () {
    return true;
  });

  ses.on("will-download", function (_event, item) {
    if (item.getSavePath()) return;
    const downloads = app.getPath("downloads");
    const original = item.getFilename() || "download";
    const parsed = path.parse(original);
    let target = path.join(downloads, original);
    let index = 1;
    while (fs.existsSync(target)) {
      target = path.join(downloads, parsed.name + " (" + index + ")" + parsed.ext);
      index += 1;
    }
    item.setSavePath(target);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: "#e1e8f1",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.webContents.setWindowOpenHandler(function () {
    return { action: "deny" };
  });
  mainWindow.once("ready-to-show", function () {
    mainWindow.show();
  });
  mainWindow.on("closed", function () {
    mainWindow = null;
  });

  mainWindow.loadURL("app://app/index.html");
}

function registerAppProtocol() {
  const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2"
  };

  protocol.handle("app", function (request) {
    const requestUrl = new URL(request.url);
    let pathname = decodeURIComponent(requestUrl.pathname || "/");
    if (!pathname || pathname === "/") pathname = "/index.html";
    const filePath = path.normalize(path.join(WEB_ROOT, pathname.replace(/^[/\\]+/, "")));
    if (filePath !== WEB_ROOT && !filePath.startsWith(WEB_ROOT + path.sep)) {
      return new Response("Forbidden", { status: 403 });
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return new Response("Not found", { status: 404 });
    }
    const mime = mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    return new Response(fs.readFileSync(filePath), {
      headers: { "Content-Type": mime }
    });
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", function () {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(function () {
    Menu.setApplicationMenu(null);
    configurePermissions();
    registerAppProtocol();
    createWindow();

    app.on("activate", function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", function () {
    if (process.platform !== "darwin") app.quit();
  });
}
'@

$packageJson = @'
{
  "name": "mermaid-designer-desktop",
  "private": true,
  "version": "__VERSION__",
  "description": "Portable desktop wrapper for Mermaid Designer",
  "main": "main.js",
  "scripts": {
    "dist": "electron-builder --win portable --x64"
  },
  "devDependencies": {
    "electron": "^33.0.0",
    "electron-builder": "^25.0.0"
  },
  "build": {
    "appId": "com.pgyx.mermaiddesigner",
    "productName": "Mermaid Designer",
    "asar": true,
    "compression": "normal",
    "directories": {
      "output": "../.desktop-dist"
    },
    "files": [
      "main.js",
      "package.json",
      "web/**/*"
    ],
    "win": {
      "icon": "app-icon.ico",
      "target": [
        {
          "target": "portable",
          "arch": ["x64"]
        }
      ],
      "artifactName": "MermaidDesigner-portable.exe"
    }
  }
}
'@

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $BuildDir "main.js"), $mainJs, $utf8NoBom)
[System.IO.File]::WriteAllText((Join-Path $BuildDir "package.json"), $packageJson.Replace("__VERSION__", $Version), $utf8NoBom)

Write-Step "Electron wrapper written to .desktop-build"

if ($WrapperOnly) {
  Write-Host "WrapperOnly specified; skipped npm install and EXE build."
  exit 0
}

Push-Location $BuildDir
try {
  if (-not $depsReady) {
    Write-Step ("Installing Electron build dependencies from " + $Registry + " (one time only)")
    if ($ElectronMirror) { $env:ELECTRON_MIRROR = $ElectronMirror }
    npm install --registry $Registry --no-audit --no-fund --loglevel=error
    if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
  } else {
    Write-Step "Reusing dependencies already present in .desktop-build (use -Clean to reinstall)"
  }

  $builder = Join-Path $BuildDir "node_modules\.bin\electron-builder.cmd"
  if (-not (Test-Path $builder)) { throw "electron-builder is missing. Run the script with -Clean to install dependencies." }

  Write-Step "Building portable Windows EXE (this can take a few minutes, keep the window open)"
  & $builder --win portable --x64
  if ($LASTEXITCODE -ne 0) { throw "electron-builder failed." }
} finally {
  Pop-Location
}

$exe = Get-ChildItem -LiteralPath $DistDir -Filter "*.exe" -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $exe) { throw "The build completed but no EXE was found in $DistDir" }

Write-Host ""
Write-Host "Portable build:"
Write-Host ("  " + $exe.FullName)
Write-Host ("  " + [math]::Round($exe.Length / 1MB, 1) + " MB")
Write-Host ""
Write-Host "Double-click the EXE to run. Portable data is stored next to the EXE in MermaidDesigner-data."

if (-not $NoSetup) {
  $installerScript = Join-Path $Root "build-installer.ps1"
  if (Test-Path $installerScript) {
    Write-Step "Building NSIS installer (releases\MermaidDesigner-Setup-$Version.exe)"
    & $installerScript -Version $Version -PortableExe $exe.FullName -OutputDir (Join-Path $Root "releases")
  } else {
    Write-Warning "build-installer.ps1 was not found; skipping installer generation."
  }
}
