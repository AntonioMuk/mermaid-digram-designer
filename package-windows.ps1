[CmdletBinding()]
param(
  [string]$Version = "1.0.1",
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

if ($ReuseDeps) {
  Write-Warning "-ReuseDeps is obsolete: dependencies are reused by default. Use -Clean to reinstall them."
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
const { app, BrowserWindow, Menu, protocol, session, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

const WEB_ROOT = path.join(__dirname, "web");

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
      preload: path.join(__dirname, "preload.js"),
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

  // The page registers beforeunload, which Electron turns into a silent cancel of the close.
  // Ask the renderer for the dirty state here instead, and destroy() on confirm so a stale
  // beforeunload can never keep the process alive again.
  let closeConfirmed = false;
  let closePending = false;
  mainWindow.on("close", function (event) {
    if (closeConfirmed) return;
    event.preventDefault();
    if (closePending) return;
    closePending = true;
    (async function () {
      const dirty = await Promise.race([
        mainWindow.webContents.executeJavaScript(
          "!!(window.App && window.Project && App.getProject() && Project.anyDirty(App.getProject()))",
          true
        ),
        // A hung renderer must not keep the window alive; treat a timeout as "no changes".
        new Promise(function (resolve) { setTimeout(function () { resolve(false); }, 2000); })
      ]).catch(function () { return false; });
      if (!dirty) {
        closeConfirmed = true;
        mainWindow.destroy();
        return;
      }
      const choice = dialog.showMessageBoxSync(mainWindow, {
        type: "warning",
        title: "未保存的更改",
        message: "工程还有未保存的更改，仍要退出吗？",
        buttons: ["放弃更改并退出", "取消"],
        defaultId: 1,
        cancelId: 1,
        noLink: true
      });
      if (choice === 0) {
        closeConfirmed = true;
        mainWindow.destroy();
      } else {
        closePending = false;
      }
    })();
  });
  mainWindow.once("ready-to-show", function () {
    mainWindow.show();
  });
  mainWindow.on("closed", function () {
    mainWindow = null;
  });

  mainWindow.loadURL("app://app/index.html");
}

// File System Access API is not implemented by Electron, so saving and opening go
// through native dialogs exposed to the page by preload.js as window.mddDesktop.
function registerFileBridge() {
  ipcMain.handle("mdd:save-project", async function (_event, payload) {
    const data = payload || {};
    let target = typeof data.path === "string" ? data.path : "";
    if (!target) {
      const picked = await dialog.showSaveDialog(mainWindow, {
        title: "保存工程",
        defaultPath: data.name || "project.mdd",
        filters: [{ name: "Mermaid 工程", extensions: ["mdd"] }]
      });
      if (picked.canceled || !picked.filePath) return { canceled: true };
      target = picked.filePath;
    }
    await fs.promises.writeFile(target, String(data.text || ""), "utf8");
    return { canceled: false, path: target, fileName: path.basename(target) };
  });

  ipcMain.handle("mdd:open-project", async function () {
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: "打开工程",
      properties: ["openFile"],
      filters: [{ name: "Mermaid 工程", extensions: ["mdd"] }]
    });
    if (picked.canceled || !picked.filePaths.length) return { canceled: true };
    const target = picked.filePaths[0];
    const text = await fs.promises.readFile(target, "utf8");
    return { canceled: false, path: target, fileName: path.basename(target), text: text };
  });

  ipcMain.handle("mdd:export-files", async function (_event, payload) {
    const data = payload || {};
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: "选择导出目录",
      properties: ["openDirectory", "createDirectory"]
    });
    if (picked.canceled || !picked.filePaths.length) return { canceled: true };
    const safeDir = String(data.dirName || "export").replace(/[\\/:*?"<>|]+/g, "_");
    const base = path.join(picked.filePaths[0], safeDir);
    const files = Array.isArray(data.files) ? data.files : [];
    let written = 0;
    for (const file of files) {
      const sub = String(file.dir || "").replace(/[\\/:*?"<>|]+/g, "_");
      const name = String(file.name || "export.md").replace(/[\\/:*?"<>|]+/g, "_");
      const target = path.join(base, sub, name);
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.writeFile(target, String(file.text || ""), "utf8");
      written += 1;
    }
    return { canceled: false, dir: base, count: written };
  });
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
    registerFileBridge();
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

$preloadJs = @'
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mddDesktop", {
  isDesktop: true,
  saveProject: function (payload) {
    return ipcRenderer.invoke("mdd:save-project", payload);
  },
  openProject: function () {
    return ipcRenderer.invoke("mdd:open-project");
  },
  exportFiles: function (payload) {
    return ipcRenderer.invoke("mdd:export-files", payload);
  }
});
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
      "preload.js",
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
[System.IO.File]::WriteAllText((Join-Path $BuildDir "preload.js"), $preloadJs, $utf8NoBom)
[System.IO.File]::WriteAllText((Join-Path $BuildDir "package.json"), $packageJson.Replace("__VERSION__", $Version), $utf8NoBom)

# Windows PowerShell 5.1 reads a .ps1 without a BOM as ANSI, which turns the Chinese
# strings in main.js into mojibake and can break the generated file. Fail loudly instead.
foreach ($generated in @("main.js", "preload.js")) {
  $text = [System.IO.File]::ReadAllText((Join-Path $BuildDir $generated), $utf8NoBom)
  if ($text.IndexOf([char]0xFFFD) -ge 0) {
    throw ("Generated " + $generated + " contains invalid characters. Save package-windows.ps1 as UTF-8 with BOM and run again.")
  }
}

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
