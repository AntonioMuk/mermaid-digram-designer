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
  [switch]$ReuseDeps,
  # Build a Windows 7 compatible package with Electron 22 instead of Electron 33.
  [switch]$Win7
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
# Mainline builds target Windows 10+ with Electron 33. Electron 22 is the last release
# supporting Windows 7 / 8 / 8.1, so the Win7 variant pins it exactly and keeps its own
# dependency folder and output folder to avoid mixing the two Electron binaries.
if ($Win7) {
  $VariantLabel = "Win7"
  $BuildDir = Join-Path $Root ".desktop-build-win7"
  $DistDir = Join-Path $Root ".desktop-dist-win7"
  $ElectronSpec = "22.3.27"
  $ArtifactName = "MermaidDesigner-portable-win7.exe"
} else {
  $VariantLabel = "Win10+"
  $BuildDir = Join-Path $Root ".desktop-build"
  $DistDir = Join-Path $Root ".desktop-dist"
  $ElectronSpec = "^33.0.0"
  $ArtifactName = "MermaidDesigner-portable.exe"
}
if ($ElectronMirror) { $env:ELECTRON_MIRROR = $ElectronMirror }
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
  Write-Step ("Cleaning " + $BuildDir + " and " + $DistDir + " (dependencies will be reinstalled)")
  Remove-BuildOutput $BuildDir
  Remove-BuildOutput $DistDir
  $depsReady = $false
} elseif (-not $WrapperOnly) {
  Write-Step ("Cleaning previous build output (" + $DistDir + ")")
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
const { spawnSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const WEB_ROOT = path.join(__dirname, "web");

// Electron 22（Win7 兼容版）没有 protocol.handle，也没有 stream 权限，这里按能力选择实现。
const HAS_PROTOCOL_HANDLE = typeof protocol.handle === "function";
const APP_SCHEME_PRIVILEGES = {
  standard: true,
  secure: true,
  supportFetchAPI: true,
  corsEnabled: true
};
if (HAS_PROTOCOL_HANDLE) APP_SCHEME_PRIVILEGES.stream = true;

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: APP_SCHEME_PRIVILEGES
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

const PROJECT_EXT = ".mdd";
const ASSOC_PROG_ID = "MermaidDesigner.mdd";

function stripQuotes(value) {
  const text = String(value == null ? "" : value);
  if (text.length > 1 && text.startsWith('"') && text.endsWith('"')) {
    return text.slice(1, -1);
  }
  return text;
}

function isProjectFileArg(value) {
  const file = stripQuotes(value);
  if (!file || file.startsWith("-")) return false;
  if (path.extname(file).toLowerCase() !== PROJECT_EXT) return false;
  try {
    return fs.statSync(file).isFile();
  } catch (_) {
    return false;
  }
}

// 双击关联文件时 Windows 把路径追加到命令行；便携版启动器已把参数原样转发给内部 EXE
function collectProjectPaths(argv) {
  const out = [];
  (argv || []).slice(1).forEach(function (value) {
    const file = stripQuotes(value);
    if (!isProjectFileArg(file)) return;
    if (out.indexOf(file) < 0) out.push(file);
  });
  return out;
}

async function deliverProjectFile(target) {
  if (!mainWindow || !target) return;
  let payload;
  try {
    const text = await fs.promises.readFile(target, "utf8");
    payload = { path: target, fileName: path.basename(target), text: text };
  } catch (err) {
    payload = { path: target, fileName: path.basename(target), error: (err && err.message) || "无法读取文件" };
  }
  const send = function () {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("mdd:open-external", payload);
    }
  };
  // 页面还没加载完时先排队，等页面脚本注册好监听再发，避免请求丢失
  if (mainWindow.webContents.isLoading()) {
    mainWindow.webContents.once("did-finish-load", send);
  } else {
    send();
  }
}

function runReg(args) {
  const res = spawnSync("reg.exe", args, { windowsHide: true, encoding: "utf8" });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    const detail = String(res.stderr || res.stdout || "").trim();
    throw new Error(detail || ("注册表写入失败，退出码 " + res.status));
  }
}

function queryRegDefault(key) {
  const res = spawnSync("reg.exe", ["query", key, "/ve"], { windowsHide: true, encoding: "utf8" });
  if (res.status !== 0) return "";
  const line = String(res.stdout || "").split(/\r?\n/).find(function (item) {
    return /REG_[A-Z_]+\s+/.test(item);
  });
  if (!line) return "";
  const match = /REG_[A-Z_]+\s+([\s\S]+)$/.exec(line);
  return match ? match[1].trim() : "";
}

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

  // 页面导出（PNG/SVG/HTML/MD）：浏览器下载在桌面外壳里会被静默写进系统下载目录，
  // 这里改成原生保存对话框，由用户决定保存位置
  ipcMain.handle("mdd:save-file", async function (_event, payload) {
    const data = payload || {};
    const name = path.basename(String(data.name || "export"));
    const filters = (Array.isArray(data.filters) ? data.filters : []).filter(function (item) {
      return item && Array.isArray(item.extensions) && item.extensions.length;
    });
    const options = {
      title: "导出文件",
      defaultPath: path.join(app.getPath("downloads"), name)
    };
    if (filters.length) options.filters = filters;
    const picked = await dialog.showSaveDialog(mainWindow, options);
    if (picked.canceled || !picked.filePath) return { canceled: true };
    if (typeof data.base64 === "string") {
      await fs.promises.writeFile(picked.filePath, Buffer.from(data.base64, "base64"));
    } else {
      await fs.promises.writeFile(picked.filePath, String(data.text || ""), "utf8");
    }
    return { canceled: false, path: picked.filePath, fileName: path.basename(picked.filePath) };
  });

  // 把 .mdd 的打开方式指向本程序（写 HKCU，无需管理员）。
  // 便携版进程自身运行在临时解压目录，必须用启动器的真实路径
  ipcMain.handle("mdd:associate", async function () {
    try {
      if (!app.isPackaged) {
        return { ok: false, message: "请在打包后的程序中设置文件关联" };
      }
      const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
      const commandKey = "HKCU\\Software\\Classes\\" + ASSOC_PROG_ID + "\\shell\\open\\command";
      const already = queryRegDefault(commandKey).indexOf(exe) >= 0;
      runReg(["add", "HKCU\\Software\\Classes\\.mdd", "/ve", "/d", ASSOC_PROG_ID, "/f"]);
      runReg(["add", "HKCU\\Software\\Classes\\" + ASSOC_PROG_ID, "/ve", "/d", "Mermaid 工程", "/f"]);
      runReg(["add", "HKCU\\Software\\Classes\\" + ASSOC_PROG_ID + "\\DefaultIcon", "/ve", "/d", '"' + exe + '",0', "/f"]);
      runReg(["add", commandKey, "/ve", "/d", '"' + exe + '" "%1"', "/f"]);
      // 通知资源管理器刷新关联图标
      spawnSync("ie4uinit.exe", ["-show"], { windowsHide: true });
      return { ok: true, exe: exe, already: already };
    } catch (err) {
      return { ok: false, message: (err && err.message) || String(err) };
    }
  });
}

const APP_MIME_TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

// 只有这些文本类响应才附带 charset=utf-8；Electron 22 的 registerBufferProtocol 要求
// mimeType 不带参数（带 `; charset=` 会把 HTML 降级成纯文本渲染），charset 需单独给出。
const APP_TEXT_MIME_TYPES = {
  "text/html": true,
  "text/javascript": true,
  "text/css": true,
  "application/json": true
};

// 解析 app:// 请求到 web 目录内的文件，返回状态码或（状态 200 时的）文件路径、MIME 与是否文本类型。
function resolveAppRequest(requestUrl) {
  const requestUrlObj = new URL(requestUrl);
  let pathname = decodeURIComponent(requestUrlObj.pathname || "/");
  if (!pathname || pathname === "/") pathname = "/index.html";
  const filePath = path.normalize(path.join(WEB_ROOT, pathname.replace(/^[/\\]+/, "")));
  if (filePath !== WEB_ROOT && !filePath.startsWith(WEB_ROOT + path.sep)) {
    return { status: 403 };
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return { status: 404 };
  }
  const mimeType = APP_MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
  return {
    status: 200,
    filePath: filePath,
    mimeType: mimeType,
    isText: !!APP_TEXT_MIME_TYPES[mimeType]
  };
}

function registerAppProtocol() {
  if (HAS_PROTOCOL_HANDLE) {
    protocol.handle("app", function (request) {
      const resolved = resolveAppRequest(request.url);
      if (resolved.status === 403) return new Response("Forbidden", { status: 403 });
      if (resolved.status === 404) return new Response("Not found", { status: 404 });
      const contentType = resolved.isText ? resolved.mimeType + "; charset=utf-8" : resolved.mimeType;
      return new Response(fs.readFileSync(resolved.filePath), {
        headers: { "Content-Type": contentType }
      });
    });
    return;
  }
  // Electron 22：registerBufferProtocol 内联文件内容，错误码对应 net::ERR_ACCESS_DENIED / ERR_FILE_NOT_FOUND。
  protocol.registerBufferProtocol("app", function (request, callback) {
    const resolved = resolveAppRequest(request.url);
    if (resolved.status === 403) {
      callback({ error: -10 });
      return;
    }
    if (resolved.status === 404) {
      callback({ error: -6 });
      return;
    }
    const response = {
      mimeType: resolved.mimeType,
      data: fs.readFileSync(resolved.filePath)
    };
    if (resolved.isText) response.charset = "utf-8";
    callback(response);
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", function (_event, argv) {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    // 已有一个实例时，双击 .mdd / 拖文件到 EXE 会走这里
    const files = collectProjectPaths(argv);
    if (files.length) deliverProjectFile(files[0]);
  });

  app.whenReady().then(function () {
    Menu.setApplicationMenu(null);
    configurePermissions();
    registerAppProtocol();
    registerFileBridge();
    createWindow();

    // 把 .mdd 拖到 EXE（或通过文件关联双击启动）时，路径在启动参数里
    const initialFiles = collectProjectPaths(process.argv);
    if (initialFiles.length) deliverProjectFile(initialFiles[0]);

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
  },
  saveFile: function (payload) {
    return ipcRenderer.invoke("mdd:save-file", payload);
  },
  onExternalOpen: function (callback) {
    if (typeof callback !== "function") return;
    ipcRenderer.on("mdd:open-external", function (_event, payload) {
      callback(payload);
    });
  },
  associateProjectFile: function () {
    return ipcRenderer.invoke("mdd:associate");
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
    "electron": "__ELECTRON_SPEC__",
    "electron-builder": "^25.0.0"
  },
  "build": {
    "appId": "com.pgyx.mermaiddesigner",
    "productName": "Mermaid Designer",
    "asar": true,
    "compression": "normal",
    "directories": {
      "output": "__DIST_OUTPUT__"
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
      "artifactName": "__ARTIFACT_NAME__"
    }
  }
}
'@

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $BuildDir "main.js"), $mainJs, $utf8NoBom)
[System.IO.File]::WriteAllText((Join-Path $BuildDir "preload.js"), $preloadJs, $utf8NoBom)
[System.IO.File]::WriteAllText((Join-Path $BuildDir "package.json"), $packageJson.Replace("__VERSION__", $Version).Replace("__ELECTRON_SPEC__", $ElectronSpec).Replace("__ARTIFACT_NAME__", $ArtifactName).Replace("__DIST_OUTPUT__", "../" + (Split-Path -Leaf $DistDir)), $utf8NoBom)

# Windows PowerShell 5.1 reads a .ps1 without a BOM as ANSI, which turns the Chinese
# strings in main.js into mojibake and can break the generated file. Fail loudly instead.
foreach ($generated in @("main.js", "preload.js")) {
  $text = [System.IO.File]::ReadAllText((Join-Path $BuildDir $generated), $utf8NoBom)
  if ($text.IndexOf([char]0xFFFD) -ge 0) {
    throw ("Generated " + $generated + " contains invalid characters. Save package-windows.ps1 as UTF-8 with BOM and run again.")
  }
}

Write-Step ("Electron wrapper (" + $VariantLabel + ") written to " + $BuildDir)

if ($WrapperOnly) {
  Write-Host "WrapperOnly specified; skipped npm install and EXE build."
  exit 0
}

Push-Location $BuildDir
try {
  if (-not $depsReady) {
    Write-Step ("Installing Electron build dependencies from " + $Registry + " (one time only)")
    npm install --registry $Registry --no-audit --no-fund --loglevel=error
    if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
  } else {
    Write-Step ("Reusing dependencies already present in " + $BuildDir + " (use -Clean to reinstall)")
  }

  $builder = Join-Path $BuildDir "node_modules\.bin\electron-builder.cmd"
  if (-not (Test-Path $builder)) { throw "electron-builder is missing. Run the script with -Clean to install dependencies." }

  Write-Step ("Building portable Windows EXE (" + $VariantLabel + ", this can take a few minutes, keep the window open)")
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
    $setupName = "MermaidDesigner-Setup-$Version" + $(if ($Win7) { "-win7" } else { "" }) + ".exe"
    Write-Step ("Building NSIS installer (releases\" + $setupName + ")")
    & $installerScript -Version $Version -PortableExe $exe.FullName -OutputDir (Join-Path $Root "releases") -Win7:$Win7
  } else {
    Write-Warning "build-installer.ps1 was not found; skipping installer generation."
  }
}
