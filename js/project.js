/*
 * 工程模型与文件读写
 *  - 一个工程（.mdd，JSON）包含九类图表，每类图表有多个画布页
 *  - 优先使用 File System Access API 直接写盘；不支持时降级为下载 / 选择文件
 *  - 浏览器 localStorage 中另存一份会话草稿，刷新或误关页面后可恢复
 */
(function (global) {
  'use strict';

  var U = global.U;
  var Charts = global.Charts;
  var Codec = global.MermaidCodec;
  var I18n = global.I18n;

  var TYPES = ['hierarchy', 'usecase', 'framework', 'dfd', 'sequence', 'flowchart', 'state', 'er', 'class'];
  var SESSION_KEY = 'mermaid-designer-v3:session';
  var FILE_VERSION = 1;
  var AUTOSAVE_MS = 5 * 60 * 1000;

  function typeName(t) {
    return Charts[t] ? I18n.t(Charts[t].name) : t;
  }

  function sanitize(name) {
    var text = String(name == null ? '' : name)
      .replace(/[<>:"\\|?*\u0000-\u001f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/g, '');
    return text || I18n.t('未命名');
  }

  function uniquePageName(pages, base, exceptId) {
    var clean = sanitize(base);
    var used = {};
    pages.forEach(function (p) {
      if (p.id !== exceptId) used[p.name] = true;
    });
    if (!used[clean]) return clean;
    var i = 2;
    while (used[clean + ' ' + i]) i++;
    return clean + ' ' + i;
  }

  function normalizeState(t, raw) {
    if (!raw || typeof raw !== 'object') return null;
    var data;
    try {
      data = JSON.parse(JSON.stringify(raw));
    } catch (e) {
      return null;
    }
    if (t === 'sequence') {
      if (!Array.isArray(data.participants) || !Array.isArray(data.messages) || !Array.isArray(data.groups)) return null;
    } else {
      if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) return null;
    }
    if (!data.view || !isFinite(data.view.k)) data.view = { x: 0, y: 0, k: 1 };
    return data;
  }

  function makePage(t, name, useTemplate) {
    var state = useTemplate ? I18n.localizeState(Charts[t].createDefault()) : Charts[t].createEmpty();
    if (!state.view) state.view = { x: 0, y: 0, k: 1 };
    return {
      id: U.uid('page'),
      name: name || typeName(t) + ' 1',
      state: state,
      dirty: true
    };
  }

  function createProject(name, fromTemplate) {
    var project = {
      version: FILE_VERSION,
      name: sanitize(name || I18n.t('未命名工程')),
      pages: {},
      lastActive: {},
      active: { type: 'sequence', pageId: null },
      structureDirty: false
    };
    TYPES.forEach(function (t) {
      var page = makePage(t, typeName(t) + ' 1', fromTemplate);
      // 刚创建的工程还没做过任何编辑，不标记未保存；首次编辑才会出现 *
      page.dirty = false;
      project.pages[t] = [page];
      project.lastActive[t] = page.id;
    });
    project.active = { type: 'sequence', pageId: project.pages.sequence[0].id };
    return project;
  }

  function serialize(project) {
    var pages = {};
    TYPES.forEach(function (t) {
      pages[t] = (project.pages[t] || []).map(function (p) {
        return { id: p.id, name: p.name, state: p.state };
      });
    });
    return {
      version: FILE_VERSION,
      kind: 'mermaid-designer-project',
      name: project.name,
      savedAt: new Date().toISOString(),
      pages: pages,
      active: project.active,
      lastActive: project.lastActive
    };
  }

  function parseProject(text) {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error(I18n.t('文件不是有效的 JSON，无法识别为 Mermaid 工程。'));
    }
    if (!data || typeof data !== 'object' || !data.pages) {
      throw new Error(I18n.t('文件缺少工程结构，请选择本工具导出的 .mdd 工程文件。'));
    }
    var project = {
      version: FILE_VERSION,
      name: sanitize(data.name || I18n.t('未命名工程')),
      pages: {},
      lastActive: {},
      active: { type: 'sequence', pageId: null },
      structureDirty: false
    };
    TYPES.forEach(function (t) {
      var list = Array.isArray(data.pages[t]) ? data.pages[t] : [];
      var pages = [];
      list.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        var st = normalizeState(t, item.state);
        if (!st) return;
        pages.push({
          id: item.id || U.uid('page'),
          name: sanitize(item.name || typeName(t)),
          state: st,
          dirty: false
        });
      });
      if (!pages.length) {
        var blank = makePage(t, typeName(t) + ' 1', false);
        blank.dirty = false;
        pages.push(blank);
      }
      var usedNames = {};
      pages.forEach(function (p) {
        var base = p.name;
        var next = base;
        var i = 2;
        while (usedNames[next]) { next = base + ' ' + i; i++; }
        p.name = next;
        usedNames[next] = true;
      });
      project.pages[t] = pages;
      var remembered = data.lastActive && data.lastActive[t];
      project.lastActive[t] = pages.some(function (p) { return p.id === remembered; }) ? remembered : pages[0].id;
    });
    var activeType = TYPES.indexOf(data.active && data.active.type) >= 0 ? data.active.type : 'sequence';
    var activePages = project.pages[activeType];
    var activeId = data.active && data.active.pageId;
    if (!activePages.some(function (p) { return p.id === activeId; })) activeId = project.lastActive[activeType];
    project.active = { type: activeType, pageId: activeId };
    return project;
  }

  function anyDirty(project) {
    if (!project) return false;
    if (project.structureDirty) return true;
    return TYPES.some(function (t) {
      return (project.pages[t] || []).some(function (p) { return p.dirty; });
    });
  }

  function clearDirty(project) {
    project.structureDirty = false;
    TYPES.forEach(function (t) {
      (project.pages[t] || []).forEach(function (p) { p.dirty = false; });
    });
  }

  /* ---------------- 文件读写 ---------------- */

  // Electron 外壳通过 preload 暴露原生对话框。Electron 没有实现 File System Access API 的
  // 目录/文件选择器，调用 showDirectoryPicker 后 Promise 永远不会结束，界面会一直停在“保存中”，
  // 因此检测到桌面桥接时一律走原生对话框。
  function canUseDesktop() {
    return !!(global.mddDesktop && typeof global.mddDesktop.saveProject === 'function');
  }

  function canUseFS() {
    if (canUseDesktop()) return false;
    return typeof global.showDirectoryPicker === 'function' && typeof global.showOpenFilePicker === 'function';
  }

  // File System Access API 在 Electron 里缺少选择器实现，Promise 可能永远不结算。
  // 桌面版任何代码路径误用它都立刻失败，而不是让界面停在“保存中”。
  function assertNotDesktop(caller) {
    if (!canUseDesktop()) return;
    var err = new Error(caller + ' 在桌面版不可用，请改用原生对话框');
    err.name = 'NotSupportedError';
    throw err;
  }

  function isCancel(err) {
    return !!(err && (err.name === 'AbortError' || err.name === 'NotAllowedError' && /abort/i.test(err.message || '')));
  }

  async function writeText(fileHandle, text) {
    var writable = await fileHandle.createWritable();
    await writable.write(text);
    await writable.close();
  }

  async function pickProjectFile() {
    if (canUseDesktop()) {
      var picked = await global.mddDesktop.openProject();
      if (!picked || picked.canceled) return null;
      return { text: picked.text, handle: null, desktop: true, path: picked.path, fileName: picked.fileName, dirName: '' };
    }
    if (canUseFS()) {
      var handles = await global.showOpenFilePicker({
        id: 'mdd-open',
        multiple: false,
        types: [{ description: I18n.t('Mermaid 工程'), accept: { 'application/json': ['.mdd'] } }]
      });
      var handle = handles[0];
      if (!handle) return null;
      var file = await handle.getFile();
      return { text: await file.text(), handle: handle, fileName: file.name, dirName: '' };
    }
    return new Promise(function (resolve, reject) {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = '.mdd,application/json';
      input.style.display = 'none';
      document.body.appendChild(input);
      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        input.remove();
        if (!file) { resolve(null); return; }
        var reader = new FileReader();
        reader.onload = function () { resolve({ text: String(reader.result || ''), handle: null, fileName: file.name, dirName: '' }); };
        reader.onerror = function () { reject(new Error(I18n.t('读取文件失败'))); };
        reader.readAsText(file, 'utf-8');
      });
      input.addEventListener('cancel', function () {
        input.remove();
        resolve(null);
      });
      input.click();
    });
  }

  // 桌面、文档、OneDrive 同步目录等受保护位置可能不允许创建子目录，
  // 此时退化为直接把 .mdd 存进所选目录，保证首次保存仍然可用
  async function chooseLocation(project) {
    assertNotDesktop('目录选择器');
    var root = await global.showDirectoryPicker({ id: 'mdd-save', mode: 'readwrite' });
    var dirName = sanitize(project.name);
    var fileName = dirName + '.mdd';
    try {
      var dir = await root.getDirectoryHandle(dirName, { create: true });
      var file = await dir.getFileHandle(fileName, { create: true });
      return { file: file, fileName: fileName, dirName: dirName, rootName: root.name, flat: false };
    } catch (err) {
      if (isCancel(err)) throw err;
      var flatFile = await root.getFileHandle(fileName, { create: true });
      return { file: flatFile, fileName: fileName, dirName: '', rootName: root.name, flat: true };
    }
  }

  var ERROR_HINTS = {
    NotAllowedError: '系统或安全软件拒绝了写入权限（桌面、文档等受保护目录常见此限制）',
    SecurityError: '浏览器安全策略不允许访问该位置',
    InvalidModificationError: '该位置不允许创建文件夹或文件',
    NoModificationAllowedError: '该位置为只读，无法写入',
    NotFoundError: '目标路径不存在或已被移动',
    TypeMismatchError: '同名项目已存在且类型不匹配'
  };

  function friendlyError(err) {
    if (!err) return I18n.t('未知错误');
    var hintKey = ERROR_HINTS[err.name];
    var hint = hintKey ? I18n.t(hintKey) : '';
    var detail = err.message || err.name || String(err);
    return hint ? I18n.t('%s（%s）', hint, detail) : detail;
  }

  /* ---------------- 文件句柄持久化 ---------------- */

  // FileSystemHandle 可以结构化克隆到 IndexedDB，刷新后据此恢复文件位置，
  // 避免每次保存都重新选择目录（权限需在保存时由用户手势确认一次）。
  var DB_NAME = 'mermaid-designer-v3';
  var DB_STORE = 'handles';
  var HANDLE_KEY = 'project-file';

  function openDB() {
    return new Promise(function (resolve) {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      try {
        var req = global.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function idbPut(key, value) {
    var db = await openDB();
    if (!db) return false;
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
        tx.onabort = function () { resolve(false); };
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function idbGet(key) {
    var db = await openDB();
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(DB_STORE, 'readonly');
        var req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function idbDel(key) {
    var db = await openDB();
    if (!db) return;
    await new Promise(function (resolve) {
      try {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (e) {
        resolve();
      }
    });
  }

  async function saveHandle(location) {
    if (!location || !location.file) {
      await idbDel(HANDLE_KEY);
      return;
    }
    await idbPut(HANDLE_KEY, {
      handle: location.file,
      fileName: location.fileName || '',
      dirName: location.dirName || '',
      rootName: location.rootName || '',
      flat: !!location.flat,
      savedAt: Date.now()
    });
  }

  async function loadHandle() {
    var rec = await idbGet(HANDLE_KEY);
    if (!rec || !rec.handle) return null;
    var permission = 'granted';
    try {
      if (typeof rec.handle.queryPermission === 'function') {
        permission = await rec.handle.queryPermission({ mode: 'readwrite' });
      }
    } catch (e) {
      permission = 'prompt';
    }
    return {
      file: rec.handle,
      fileName: rec.fileName,
      dirName: rec.dirName,
      rootName: rec.rootName,
      flat: !!rec.flat,
      permission: permission,
      restored: true
    };
  }

  async function clearHandle() {
    await idbDel(HANDLE_KEY);
  }

  // 只在用户手势内调用（按钮 / Ctrl+S）；返回是否已获得写权限
  async function ensurePermission(location) {
    var handle = location && location.file;
    if (!handle || typeof handle.queryPermission !== 'function') return true;
    var state;
    try {
      state = await handle.queryPermission({ mode: 'readwrite' });
    } catch (e) {
      state = 'prompt';
    }
    if (state === 'granted') {
      location.permission = 'granted';
      return true;
    }
    if (state === 'denied') {
      location.permission = 'denied';
      return false;
    }
    var result = 'denied';
    try {
      result = await handle.requestPermission({ mode: 'readwrite' });
    } catch (e) {
      result = 'denied';
    }
    location.permission = result;
    return result === 'granted';
  }

  async function saveToLocation(project, location) {
    await writeText(location.file, JSON.stringify(serialize(project), null, 2));
  }

  // 桌面外壳：未指定路径时弹原生保存对话框，之后直接写回同一路径
  async function saveToDesktop(project, location) {
    var fallbackName = sanitize(project.name) + '.mdd';
    var result = await global.mddDesktop.saveProject({
      name: fallbackName,
      text: JSON.stringify(serialize(project), null, 2),
      path: location && location.desktop ? location.path : ''
    });
    if (!result || result.canceled) {
      var cancel = new Error('已取消保存');
      cancel.name = 'AbortError';
      throw cancel;
    }
    return {
      desktop: true,
      path: result.path,
      fileName: result.fileName || fallbackName,
      dirName: '',
      rootName: ''
    };
  }

  function describeLocation(location) {
    if (!location) return '';
    if (location.desktop) return location.path || location.fileName || '';
    if (location.downloadOnly) return I18n.t('浏览器下载：%s', location.fileName);
    var parts = [];
    if (location.rootName) parts.push(location.rootName);
    if (location.dirName) parts.push(location.dirName);
    parts.push(location.fileName || '');
    return parts.filter(Boolean).join(' / ');
  }

  /* ---------------- Markdown 导出 ---------------- */

  function pageMarkdown(project, t, page) {
    var title = '# ' + project.name + ' / ' + typeName(t) + ' / ' + page.name;
    var code = Codec.wrap(Codec.toText(t, page.state));
    return title + '\n\n' + code + '\n';
  }

  function exportEntries(project) {
    var entries = [];
    var skipped = [];
    TYPES.forEach(function (t) {
      var pages = project.pages[t] || [];
      var used = {};
      pages.forEach(function (page) {
        var base = sanitize(page.name);
        var fileName = base;
        var i = 2;
        while (used[fileName]) { fileName = base + '-' + i; i++; }
        used[fileName] = true;
        try {
          entries.push({ type: t, dir: typeName(t), file: fileName + '.md', text: pageMarkdown(project, t, page) });
        } catch (e) {
          skipped.push(typeName(t) + ' / ' + page.name + '：' + e.message);
        }
      });
    });
    return { entries: entries, skipped: skipped };
  }

  async function exportToDirectory(project) {
    assertNotDesktop('目录导出');
    var root = await global.showDirectoryPicker({ id: 'mdd-export', mode: 'readwrite' });
    var dirName = sanitize(project.name);
    var dir = await root.getDirectoryHandle(dirName, { create: true });
    var result = exportEntries(project);
    var dirs = {};
    for (var i = 0; i < result.entries.length; i++) {
      var entry = result.entries[i];
      if (!dirs[entry.dir]) dirs[entry.dir] = await dir.getDirectoryHandle(entry.dir, { create: true });
      var file = await dirs[entry.dir].getFileHandle(entry.file, { create: true });
      await writeText(file, entry.text);
    }
    return { count: result.entries.length, skipped: result.skipped, dirName: dirName };
  }

  // 桌面外壳：选一个目录后由主进程写盘，避免 Electron 未实现的 File System Access API
  async function exportToDesktop(project) {
    var result = exportEntries(project);
    var dirName = sanitize(project.name);
    var files = result.entries.map(function (entry) {
      return { dir: entry.dir, name: entry.file, text: entry.text };
    });
    var res = await global.mddDesktop.exportFiles({ dirName: dirName, files: files });
    if (!res || res.canceled) {
      var cancel = new Error('已取消导出');
      cancel.name = 'AbortError';
      throw cancel;
    }
    return { count: res.count || files.length, skipped: result.skipped, dirName: res.dir || dirName };
  }

  function exportByDownload(project) {
    var result = exportEntries(project);
    var prefix = sanitize(project.name);
    result.entries.forEach(function (entry, index) {
      setTimeout(function () {
        U.downloadText(prefix + '-' + entry.dir + '-' + entry.file, entry.text, 'text/markdown;charset=utf-8');
      }, index * 180);
    });
    return { count: result.entries.length, skipped: result.skipped, dirName: '' };
  }

  /* ---------------- Skill 包导出（任意文件树） ---------------- */

  // files: [{ path: 'SKILL.md', content: '...' }, { path: 'scripts/check.mjs', ... }]
  function splitPackagePath(pathStr) {
    var idx = String(pathStr || '').lastIndexOf('/');
    return { dir: idx >= 0 ? String(pathStr).slice(0, idx) : '', name: String(pathStr).slice(idx + 1) };
  }

  async function getOrCreateSubdir(dirHandle, relPath) {
    if (!relPath) return dirHandle;
    var current = dirHandle;
    var parts = relPath.split('/').filter(Boolean);
    for (var i = 0; i < parts.length; i++) {
      current = await current.getDirectoryHandle(parts[i], { create: true });
    }
    return current;
  }

  async function exportSkillToDirectory(dirName, files) {
    assertNotDesktop('Skill 包导出');
    var root = await global.showDirectoryPicker({ id: 'skill-save', mode: 'readwrite' });
    var dir = await root.getDirectoryHandle(dirName, { create: true });
    for (var i = 0; i < files.length; i++) {
      var parts = splitPackagePath(files[i].path);
      var target = await getOrCreateSubdir(dir, parts.dir);
      var file = await target.getFileHandle(parts.name, { create: true });
      await writeText(file, files[i].content);
    }
    return { count: files.length, dirName: dirName };
  }

  async function exportSkillToDesktop(dirName, files) {
    var res = await global.mddDesktop.exportFiles({
      dirName: dirName,
      files: files.map(function (f) {
        var parts = splitPackagePath(f.path);
        return { dir: parts.dir, name: parts.name, text: f.content };
      })
    });
    if (!res || res.canceled) {
      var cancel = new Error('已取消导出');
      cancel.name = 'AbortError';
      throw cancel;
    }
    return { count: res.count || files.length, dirName: res.dir || dirName };
  }

  function exportSkillByDownload(dirName, files) {
    var prefix = sanitize(dirName);
    files.forEach(function (f, index) {
      var parts = splitPackagePath(f.path);
      setTimeout(function () {
        U.downloadText(prefix + '-' + parts.name, f.content, 'text/plain;charset=utf-8');
      }, index * 180);
    });
    return { count: files.length, dirName: '' };
  }

  /* ---------------- 会话草稿 ---------------- */

  function saveDraft(project, location) {
    if (!project) return;
    var dirtyPages = [];
    TYPES.forEach(function (t) {
      (project.pages[t] || []).forEach(function (p) { if (p.dirty) dirtyPages.push(p.id); });
    });
    var payload = {
      project: serialize(project),
      dirtyPages: dirtyPages,
      structureDirty: !!project.structureDirty,
      dirtyModel: 2,
      location: location ? {
        fileName: location.fileName || '',
        dirName: location.dirName || '',
        rootName: location.rootName || '',
        downloadOnly: !!location.downloadOnly,
        desktop: !!location.desktop,
        path: location.path || ''
      } : null
    };
    try {
      global.localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    } catch (e) {
      /* 空间不足或隐私模式下忽略草稿 */
    }
  }

  function loadDraft() {
    try {
      var raw = global.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var payload = JSON.parse(raw);
      if (!payload || !payload.project) return null;
      var project = parseProject(JSON.stringify(payload.project));
      // 旧草稿把所有页都标成未保存（新建工程时留下的），恢复时忽略这些标记，避免打开就一片 *
      var legacyDirty = payload.dirtyModel !== 2;
      var dirty = legacyDirty ? [] : (payload.dirtyPages || []);
      TYPES.forEach(function (t) {
        (project.pages[t] || []).forEach(function (p) { p.dirty = dirty.indexOf(p.id) >= 0; });
      });
      project.structureDirty = legacyDirty ? false : !!payload.structureDirty;
      return { project: project, location: payload.location || null };
    } catch (e) {
      return null;
    }
  }

  function clearDraft() {
    try {
      global.localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* ignore */ }
  }

  // 旧版按图表类型保存在 localStorage 的画布，首次启动时整理成一个工程
  function legacyProject() {
    try {
      if (global.localStorage.getItem('mermaid-designer-v3:legacy-migrated') === '1') return null;
    } catch (e) {
      return null;
    }
    var project = createProject(I18n.t('历史画布'), false);
    var found = false;
    TYPES.forEach(function (t) {
      var raw = null;
      try {
        raw = global.localStorage.getItem('mermaid-designer-v2:' + t);
      } catch (e) {
        return;
      }
      if (!raw) return;
      var st = null;
      try {
        st = normalizeState(t, JSON.parse(raw));
      } catch (e) {
        st = null;
      }
      if (!st) return;
      found = true;
      var page = project.pages[t][0];
      page.state = st;
      page.dirty = true;
    });
    if (!found) return null;
    project.legacy = true;
    return project;
  }

  global.Project = {
    TYPES: TYPES,
    AUTOSAVE_MS: AUTOSAVE_MS,
    typeName: typeName,
    sanitize: sanitize,
    uniquePageName: uniquePageName,
    makePage: makePage,
    createProject: createProject,
    serialize: serialize,
    parseProject: parseProject,
    anyDirty: anyDirty,
    clearDirty: clearDirty,
    canUseFS: canUseFS,
    isCancel: isCancel,
    friendlyError: friendlyError,
    saveHandle: saveHandle,
    loadHandle: loadHandle,
    clearHandle: clearHandle,
    ensurePermission: ensurePermission,
    pickProjectFile: pickProjectFile,
    chooseLocation: chooseLocation,
    saveToLocation: saveToLocation,
    describeLocation: describeLocation,
    exportToDirectory: exportToDirectory,
    exportToDesktop: exportToDesktop,
    exportByDownload: exportByDownload,
    exportSkillToDirectory: exportSkillToDirectory,
    exportSkillToDesktop: exportSkillToDesktop,
    exportSkillByDownload: exportSkillByDownload,
    saveDraft: saveDraft,
    loadDraft: loadDraft,
    clearDraft: clearDraft,
    legacyProject: legacyProject,
    canUseDesktop: canUseDesktop,
    saveToDesktop: saveToDesktop
  };
})(window);
