(function (global) {
  'use strict';

  var U = global.U;
  var Charts = global.Charts;
  var Render = global.Render;
  var Codec = global.MermaidCodec;
  var Project = global.Project;
  var I18n = global.I18n;
  var S = Charts.sequence;

  var ACCENT = '#2f6fed';

  function accentColor() {
    return (U.palette && U.palette().accent) || ACCENT;
  }

  function themeLabel() {
    return I18n.t(U.theme() === 'dark' ? '主题：黑暗' : '主题：明亮');
  }

  var THEME_ICONS = {
    light: '<circle cx="10" cy="10" r="3.4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 2.2v1.8M10 16v1.8M2.2 10h1.8M16 10h1.8M4.5 4.5l1.3 1.3M14.2 14.2l1.3 1.3M15.5 4.5l-1.3 1.3M5.8 14.2l-1.3 1.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    dark: '<path d="M16.2 12.3A6.6 6.6 0 0 1 7.7 3.8 6.9 6.9 0 1 0 16.2 12.3Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
  };

  function setThemeLabel() {
    if (refs.themeLabel) refs.themeLabel.textContent = themeLabel();
    else if (refs.btnTheme) refs.btnTheme.setAttribute('aria-label', themeLabel());
  }

  function applyTheme(name) {
    U.setTheme(name);
    var resolved = U.theme();
    document.documentElement.setAttribute('data-theme', resolved);
    if (refs.themeIcon) refs.themeIcon.innerHTML = THEME_ICONS[resolved] || THEME_ICONS.light;
    if (refs.btnTheme) refs.btnTheme.title = resolved === 'dark' ? '切换到明亮主题' : '切换到黑暗主题';
    setThemeLabel();
    try {
      localStorage.setItem('mermaid-designer:theme', resolved);
    } catch (e) {
      /* storage may be unavailable */
    }
  }

  function switchTheme() {
    var next = U.theme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    Render.syncMarkers();
    renderAll();
    toast(next === 'dark' ? '已切换为黑暗主题' : '已切换为明亮主题');
  }

  var type = 'sequence';
  var state = null;
  var project = null;        // 当前打开的工程，所有编辑都围绕它展开
  var location = null;       // 工程文件位置：{ file, fileName, dirName, rootName, downloadOnly }
  var currentPageId = null;  // 当前画布页 id，state 始终指向该页的 state
  var saveBusy = false;
  var savingSince = 0;
  var savingHideTimer = null;
  var dragPageId = null;
  var sel = null;
  var multiSel = [];
  var histories = {};        // 以页 id 为键，每页独立撤销/重做
  var editing = null;
  var drag = null;
  var activeDragCleanup = null;
  var preview = null;
  var liveEdgeDrag = null;   // 拖动连线端点时让这一端直接停在光标处的临时状态
  var hover = null;
  var activeRow = null;      // 当前高亮的 ER 字段行 / 类图属性方法行：{ nodeId, rowKey }
  var lastTap = null;
  var spaceDown = false;
  var saveTimer = null;
  var tipTimer = null;
  var showActivation = localStorage.getItem('mermaid-designer:activation') !== '0';
  var showFlow = localStorage.getItem('mermaid-designer:flow') === '1';   // 数据流图：连线流动动画

  var refs = {};

  function $(id) { return document.getElementById(id); }

  function init() {
    refs.wrap = $('canvas-wrap');
    refs.svg = $('canvas');
    refs.viewport = $('viewport');
    refs.defs = $('canvas-defs');
    refs.menu = $('context-menu');
    refs.editorLayer = $('editor-layer');
    refs.tip = $('canvas-tip');
    refs.modalRoot = $('modal-root');
    refs.typeSwitch = $('type-switch');
    refs.createTools = $('create-tools');
    refs.alignTools = $('align-tools');
    refs.toolTip = $('tool-tip');
    refs.count = $('status-count');
    refs.btnUndo = $('btn-undo');
    refs.btnRedo = $('btn-redo');
    refs.btnDelete = $('btn-delete');
    refs.btnLayout = $('btn-layout');
    refs.btnTheme = $('btn-theme');
    refs.themeIcon = $('theme-icon');
    refs.themeLabel = $('theme-label');
    refs.activationToggle = $('activation-toggle');
    refs.chkActivation = $('chk-activation');
    refs.autonumberToggle = $('autonumber-toggle');
    refs.chkAutonumber = $('chk-autonumber');
    refs.flowToggle = $('flow-toggle');
    refs.chkFlow = $('chk-flow');
    refs.btnZoomReset = $('btn-zoom-reset');
    refs.zoomLabel = $('zoom-label');
    refs.toolbar = $('toolbar');
    refs.projectName = $('project-name');
    refs.projectStar = $('project-star');
    refs.projectPath = $('project-path');
    refs.emptyState = $('empty-state');
    refs.pagebar = $('pagebar');
    refs.pageTabs = $('page-tabs');
    refs.statusProject = $('status-project');
    refs.statusProgress = $('status-progress');
    refs.btnAppMenu = $('btn-app-menu');
    refs.btnLang = $('btn-lang');
    refs.langCode = $('lang-code');

    refs.layers = {
      groups: $('layer-groups'),
      activation: $('layer-activation'),
      edges: $('layer-edges'),
      nodes: $('layer-nodes'),
      overlay: $('layer-overlay')
    };

    document.documentElement.lang = I18n.current() === 'zh' ? 'zh-CN' : I18n.current();
    Render.ensureDefs(refs.svg);
    applyTheme(localStorage.getItem('mermaid-designer:theme') || 'light');
    Render.syncMarkers();
    buildTypeSwitch();
    bindEvents();
    bindTooltips();
    applyChromeI18n();
    restoreSession();
    setInterval(autoSaveTick, Project.AUTOSAVE_MS);
  }

  /* ---------------- state ---------------- */

  function currentPage() {
    if (!project) return null;
    var pages = project.pages[type] || [];
    for (var i = 0; i < pages.length; i++) {
      if (pages[i].id === currentPageId) return pages[i];
    }
    return null;
  }

  function pageById(id) {
    if (!project) return null;
    var pages = project.pages[type] || [];
    for (var i = 0; i < pages.length; i++) {
      if (pages[i].id === id) return pages[i];
    }
    return null;
  }

  // 替换整页状态（撤销/重做、导入、清空）时必须同步回工程里的页对象
  function replaceState(next) {
    state = next;
    multiSel = [];
    if (!state.view) state.view = { x: 0, y: 0, k: 1 };
    ensureOwnership();
    var page = currentPage();
    if (page) page.state = state;
  }

  function persistDraft() {
    if (!project) return;
    Project.saveDraft(project, location);
  }

  function flushSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    persistDraft();
  }

  function saveState() {
    if (!project) return;
    var page = currentPage();
    if (page) page.dirty = true;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 260);
    updateDirtyUI();
  }

  // 仅画布平移/缩放等视图变化：写入会话草稿，但不把当前页标记为未保存
  function saveViewState() {
    if (!project) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 260);
  }

  // 工程级结构变更（改名、页顺序、增删页）不污染单页内容，只标工程脏
  function touchStructure() {
    if (!project) return;
    project.structureDirty = true;
    persistDraft();
    updateDirtyUI();
  }

  function pushUndo() {
    if (!state || !currentPageId) return;
    var h = histories[currentPageId] || (histories[currentPageId] = { undo: [], redo: [] });
    h.undo.push(JSON.stringify(state));
    if (h.undo.length > 80) h.undo.shift();
    h.redo.length = 0;
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    var h = histories[currentPageId] || { undo: [], redo: [] };
    refs.btnUndo.disabled = !project || !h.undo.length;
    refs.btnRedo.disabled = !project || !h.redo.length;
  }

  function undo() {
    var h = histories[currentPageId];
    if (!h || !h.undo.length) return;
    h.redo.push(JSON.stringify(state));
    replaceState(JSON.parse(h.undo.pop()));
    sel = null;
    cancelEditorSilently();
    renderAll();
    saveState();
    updateHistoryButtons();
  }

  function redo() {
    var h = histories[currentPageId];
    if (!h || !h.redo.length) return;
    h.undo.push(JSON.stringify(state));
    replaceState(JSON.parse(h.redo.pop()));
    sel = null;
    cancelEditorSilently();
    renderAll();
    saveState();
    updateHistoryButtons();
  }

  function mutate(fn) {
    pushUndo();
    fn(state);
    renderAll();
    saveState();
  }

  /* ---------------- type switch ---------------- */

  function buildTypeSwitch() {
    var order = ['hierarchy', 'usecase', 'framework', 'dfd', 'sequence', 'flowchart', 'state', 'er', 'class'];
    refs.typeSwitch.innerHTML = '';
    order.forEach(function (key) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'type-btn';
      btn.textContent = I18n.t(Charts[key].name);
      btn.setAttribute('data-type', key);
      refs.typeSwitch.appendChild(btn);
    });
  }

  function setType(nextType, opts) {
    if (!project) {
      setProjectUI();
      return;
    }
    opts = opts || {};
    flushSave();
    type = nextType;
    var pages = project.pages[type] || (project.pages[type] = []);
    if (!pages.length) {
      pages.push(Project.makePage(type, Project.typeName(type) + ' 1', false));
      project.structureDirty = true;
    }
    var wanted = opts.pageId || project.lastActive[type];
    var page = null;
    pages.forEach(function (p) { if (p.id === wanted) page = p; });
    if (!page) page = pages[0];
    project.lastActive[type] = page.id;
    project.active = { type: type, pageId: page.id };

    Array.prototype.forEach.call(refs.typeSwitch.children, function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-type') === type);
    });

    activatePage(page);
    var v = page.state.view;
    // 新建页、以及尚未适应过的页面（初始 view 仍为 k=1,x=0,y=0）都自动适应画布居中；
    // 模板工程里各类图表的初始页此前只在首次打开时适应，切换到其它类型时不会居中，这里统一补上。
    if (opts.fresh || !v || (v.k === 1 && v.x === 0 && v.y === 0)) {
      requestAnimationFrame(function () { fitView(true); });
    }
  }

  function activatePage(page) {
    currentPageId = page.id;
    multiSel = [];
    state = page.state;
    if (!state.view) state.view = { x: 0, y: 0, k: 1 };
    ensureOwnership();
    histories[page.id] = histories[page.id] || { undo: [], redo: [] };
    sel = null;
    preview = null;
    hover = null;
    lastTap = null;
    clearActiveDrag();
    cancelEditorSilently();
    hideMenu();
    setProjectUI();
    buildCreateTools();
    buildPageTabs();
    updateUI();
    renderAll();
    updateDirtyUI();
    persistDraft();
  }

  // 无工程时：隐藏类型选项卡与工具栏，只显示居中的创建入口
  function setProjectUI() {
    var has = !!project;
    refs.typeSwitch.hidden = !has;
    refs.toolbar.hidden = !has;
    refs.pagebar.hidden = !has;
    refs.emptyState.hidden = has;
    refs.wrap.hidden = !has;
    // 未打开工程时标题栏不显示撤销/重做及其分隔符
    refs.btnUndo.hidden = !has;
    refs.btnRedo.hidden = !has;
    var topSep = $('top-actions-sep');
    if (topSep) topSep.hidden = !has;
    Array.prototype.forEach.call(document.querySelectorAll('[data-project-only]'), function (btn) {
      btn.disabled = !has;
    });
    if (!has) {
      if (refs.statusProgress) refs.statusProgress.hidden = true;
      refs.pageTabs.innerHTML = '';
      refs.count.textContent = '';
      Render.clear(refs.layers);
    }
    updateUI();
    updateDirtyUI();
  }

  /* ---------------- page tabs ---------------- */

  function buildPageTabs() {
    refs.pageTabs.innerHTML = '';
    if (!project) return;
    var pages = project.pages[type] || [];
    pages.forEach(function (page) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'page-tab' + (page.id === currentPageId ? ' is-active' : '');
      tab.setAttribute('data-page', page.id);
      tab.draggable = true;
      tab.title = page.name;
      var label = document.createElement('span');
      label.className = 'tab-name';
      label.textContent = page.name;
      var star = document.createElement('span');
      star.className = 'tab-star';
      star.textContent = '*';
      star.hidden = !page.dirty;
      tab.appendChild(label);
      tab.appendChild(star);
      refs.pageTabs.appendChild(tab);
    });
    updateDirtyUI();
  }

  function switchPage(id) {
    if (!project || id === currentPageId) return;
    var page = pageById(id);
    if (!page) return;
    setType(type, { pageId: id });
  }

  function addPage() {
    if (!project) return;
    var pages = project.pages[type];
    var name = Project.uniquePageName(pages, Project.typeName(type) + ' ' + (pages.length + 1));
    var page = Project.makePage(type, name, false);
    pages.push(page);
    touchStructure();
    setType(type, { pageId: page.id, fresh: true });
    toast(I18n.t('已新建页「%s」', page.name));
  }

  function duplicatePage(sourceId) {
    if (!project) return;
    var pages = project.pages[type];
    var source = pageById(sourceId);
    if (!source) return;
    var base = source.name + ' ' + I18n.t('副本');
    var name = Project.uniquePageName(pages, base);
    var page = Project.makePage(type, name, false);
    page.state = JSON.parse(JSON.stringify(source.state));
    if (!page.state.view) page.state.view = { x: 0, y: 0, k: 1 };
    page.dirty = true;
    var index = pages.indexOf(source);
    pages.splice(index + 1, 0, page);
    touchStructure();
    setType(type, { pageId: page.id, fresh: true });
    toast(I18n.t('已复制页「%s」', page.name));
  }

  function renamePage(id) {
    var page = pageById(id);
    if (!page) return;
    promptText({
      title: '重命名画布页',
      label: '页名称',
      value: page.name,
      onOk: function (name) {
        page.name = Project.uniquePageName(project.pages[type], name, page.id);
        page.dirty = true;
        touchStructure();
        buildPageTabs();
        toast(I18n.t('已重命名为「%s」', page.name));
      }
    });
  }

  function movePage(id, dir) {
    var pages = project.pages[type];
    var index = -1;
    pages.forEach(function (p, i) { if (p.id === id) index = i; });
    var target = index + dir;
    if (index < 0 || target < 0 || target >= pages.length) return;
    var item = pages.splice(index, 1)[0];
    pages.splice(target, 0, item);
    touchStructure();
    buildPageTabs();
  }

  function reorderPage(id, targetId, before) {
    var pages = project.pages[type];
    if (id === targetId) return;
    var from = -1;
    var to = -1;
    pages.forEach(function (p, i) {
      if (p.id === id) from = i;
      if (p.id === targetId) to = i;
    });
    if (from < 0 || to < 0) return;
    var item = pages.splice(from, 1)[0];
    pages.forEach(function (p, i) { if (p.id === targetId) to = i; });
    var index = before ? to : to + 1;
    pages.splice(index, 0, item);
    touchStructure();
    buildPageTabs();
  }

  function deletePage(id) {
    var pages = project.pages[type];
    if (pages.length <= 1) {
      toast('每类图表至少保留一页画布');
      return;
    }
    var page = pageById(id);
    if (!page) return;
    var body = document.createElement('p');
    body.className = 'empty-note';
    body.textContent = I18n.t('将删除画布页「%s」，页内所有图形与连线一并移除，此操作不可撤销。', page.name);
    openModal({
      title: '删除画布页',
      small: true,
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '删除',
          danger: true,
          onClick: function (close) {
            close();
            var index = pages.indexOf(page);
            pages.splice(index, 1);
            delete histories[id];
            if (currentPageId === id) {
              var next = pages[Math.min(index, pages.length - 1)];
              setType(type, { pageId: next.id });
            }
            touchStructure();
            buildPageTabs();
            toast(I18n.t('已删除画布页「%s」', page.name));
          }
        }
      ]
    });
  }

  function pageMenu(page) {
    var pages = project.pages[type];
    var index = pages.indexOf(page);
    var items = [
      { label: '切换页面', action: function () { switchPage(page.id); } },
      { label: '重命名', action: function () { renamePage(page.id); } },
      { sep: true },
      { label: '左移', disabled: index <= 0, action: function () { movePage(page.id, -1); } },
      { label: '右移', disabled: index >= pages.length - 1, action: function () { movePage(page.id, 1); } },
      { sep: true },
      { label: '新建页', action: addPage },
      { label: '复制页', action: function () { duplicatePage(page.id); } }
    ];
    if (pages.length > 1) {
      items.push({ label: '删除该页', danger: true, action: function () { deletePage(page.id); } });
    }
    return items;
  }

  function bindPageTabs() {
    refs.pageTabs.addEventListener('click', function (e) {
      var tab = e.target.closest('[data-page]');
      if (tab) switchPage(tab.getAttribute('data-page'));
    });
    refs.pageTabs.addEventListener('dblclick', function (e) {
      var tab = e.target.closest('[data-page]');
      if (tab) renamePage(tab.getAttribute('data-page'));
    });
    refs.pageTabs.addEventListener('contextmenu', function (e) {
      var tab = e.target.closest('[data-page]');
      if (!tab) return;
      e.preventDefault();
      var page = pageById(tab.getAttribute('data-page'));
      if (page) showMenu(pageMenu(page), e.clientX, e.clientY);
    });
    refs.pageTabs.addEventListener('dragstart', function (e) {
      var tab = e.target.closest('[data-page]');
      if (!tab) return;
      dragPageId = tab.getAttribute('data-page');
      tab.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragPageId); } catch (err) { /* ignore */ }
      }
    });
    refs.pageTabs.addEventListener('dragover', function (e) {
      if (!dragPageId) return;
      var tab = e.target.closest('[data-page]');
      if (!tab) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      clearDropMarks();
      var rect = tab.getBoundingClientRect();
      var before = e.clientX < rect.left + rect.width / 2;
      tab.classList.add(before ? 'is-drop-before' : 'is-drop-after');
      tab.setAttribute('data-drop', before ? 'before' : 'after');
    });
    refs.pageTabs.addEventListener('drop', function (e) {
      if (!dragPageId) return;
      var tab = e.target.closest('[data-page]');
      if (!tab) return;
      e.preventDefault();
      var targetId = tab.getAttribute('data-page');
      var before = tab.getAttribute('data-drop') !== 'after';
      reorderPage(dragPageId, targetId, before);
      clearDragState();
    });
    refs.pageTabs.addEventListener('dragend', clearDragState);
    $('btn-add-page').addEventListener('click', addPage);
  }

  function clearDropMarks() {
    Array.prototype.forEach.call(refs.pageTabs.children, function (tab) {
      tab.classList.remove('is-drop-before', 'is-drop-after');
      tab.removeAttribute('data-drop');
    });
  }

  function clearDragState() {
    dragPageId = null;
    clearDropMarks();
    Array.prototype.forEach.call(refs.pageTabs.children, function (tab) {
      tab.classList.remove('is-dragging');
    });
  }

  function updateDirtyUI() {
    if (!refs.projectName) return;
    var has = !!project;
    if (refs.statusProject) refs.statusProject.hidden = !has;
    refs.projectName.textContent = has ? project.name : '未打开工程';
    refs.projectName.title = has ? '双击重命名工程' : '';
    refs.projectStar.hidden = !has || !Project.anyDirty(project);
    var pathText = has ? Project.describeLocation(location) : '';
    refs.projectPath.textContent = pathText;
    refs.projectPath.title = pathText;
    Array.prototype.forEach.call(refs.pageTabs.children, function (tab) {
      var page = pageById(tab.getAttribute('data-page'));
      var star = tab.querySelector('.tab-star');
      if (star) star.hidden = !(page && page.dirty);
      tab.classList.toggle('is-dirty', !!(page && page.dirty));
    });
  }

  /* ---------------- project lifecycle ---------------- */

  function openProjectObject(next, loc, fitWhenUntouched) {
    project = next;
    location = loc;
    if (!loc || !loc.file) Project.clearHandle();
    histories = {};
    sel = null;
    preview = null;
    hover = null;
    clearActiveDrag();
    cancelEditorSilently();
    hideMenu();
    setType(project.active.type, { pageId: project.active.pageId, fresh: false });
    var page = currentPage();
    var v = page && page.state.view;
    if (fitWhenUntouched && (!v || (v.k === 1 && v.x === 0 && v.y === 0))) {
      requestAnimationFrame(function () { fitView(true); });
    }
  }

  function confirmUnsaved(next) {
    if (!project || !Project.anyDirty(project)) {
      next();
      return;
    }
    var body = document.createElement('p');
    body.className = 'empty-note';
    body.textContent = I18n.t('工程「%s」还有未保存的更改。', project.name);
    openModal({
      title: '未保存的更改',
      small: true,
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '不保存',
          danger: true,
          onClick: function (close) {
            close();
            next();
          }
        },
        {
          label: '保存并继续',
          primary: true,
          onClick: function (close) {
            saveProject(false).then(function (ok) {
              if (!ok) return;
              close();
              next();
            });
          }
        }
      ]
    });
  }

  function newProjectFlow(fromTemplate) {
    confirmUnsaved(function () {
      promptText({
        title: fromTemplate ? '从模板创建工程' : '创建空白工程',
        label: '工程名称',
        value: I18n.t(fromTemplate ? '示例工程' : '未命名工程'),
        hint: fromTemplate
          ? '每类图表自动创建一页示例画布，可直接编辑。首次保存时会要求选择工程目录。'
          : '每类图表自动创建一页空白画布，可在底部页签继续添加。首次保存时会要求选择工程目录。',
        onOk: function (name) {
          openProjectObject(Project.createProject(name, fromTemplate), null, true);
          toast(fromTemplate ? '已从模板创建工程，每类图表各一页示例' : I18n.t('已创建空白工程「%s」', project.name));
        }
      });
    });
  }

  function renameProject() {
    if (!project) return;
    promptText({
      title: '重命名工程',
      label: '工程名称',
      value: project.name,
      hint: '工程目录与 .mdd 文件名不会自动改名；如需让文件名与名称一致，请使用「另存为」保存到新位置。',
      onOk: function (name) {
        project.name = Project.sanitize(name);
        touchStructure();
        updateDirtyUI();
        toast(I18n.t('工程已重命名为「%s」', project.name));
      }
    });
  }

  function openProjectFlow() {    confirmUnsaved(function () {
      (async function () {
        try {
          var picked = await Project.pickProjectFile();
          if (!picked) return;
          var next = Project.parseProject(picked.text);
          var loc = {
            file: picked.handle || null,
            desktop: !!picked.desktop,
            path: picked.path || '',
            fileName: picked.fileName,
            dirName: picked.dirName || '',
            rootName: '',
            downloadOnly: !picked.handle && !picked.desktop
          };
          openProjectObject(next, loc, false);
          toast(I18n.t('已打开工程「%s」', next.name));
        } catch (err) {
          if (Project.isCancel(err)) return;
          toast(I18n.t('打开失败：%s', err && err.message ? err.message : err));
        }
      })();
    });
  }

  // 桌面外壳把 .mdd 作为启动参数传进来（双击关联文件、把文件拖到 EXE/快捷方式上），
  // 走与「打开工程…」相同的未保存确认流程
  function openProjectFromPayload(payload) {
    if (!payload) return;
    if (payload.error) {
      toast(I18n.t('打开失败：%s', payload.error));
      return;
    }
    if (!payload.text) return;
    confirmUnsaved(function () {
      try {
        var next = Project.parseProject(payload.text);
        var loc = {
          file: null,
          desktop: true,
          path: payload.path || '',
          fileName: payload.fileName || '',
          dirName: '',
          rootName: '',
          downloadOnly: false
        };
        openProjectObject(next, loc, false);
        toast(I18n.t('已打开工程「%s」', next.name));
      } catch (err) {
        toast(I18n.t('打开失败：%s', err && err.message ? err.message : err));
      }
    });
  }

  function associateProjectFile() {
    if (!window.mddDesktop || typeof window.mddDesktop.associateProjectFile !== 'function') return;
    window.mddDesktop.associateProjectFile().then(function (res) {
      if (res && res.ok) {
        toast(res.already ? '已关联 .mdd 文件，双击即可打开' : '已将 .mdd 文件关联到本软件，双击即可打开');
      } else {
        toast(I18n.t('关联失败：%s', (res && res.message) || '未知错误'));
      }
    }).catch(function (err) {
      toast(I18n.t('关联失败：%s', err && err.message ? err.message : err));
    });
  }

  function closeProjectFlow() {
    if (!project) return;
    confirmUnsaved(function () {
      cancelEditorSilently();
      hideMenu();
      closeModal();
      project = null;
      location = null;
      state = null;
      currentPageId = null;
      histories = {};
      sel = null;
      preview = null;
      hover = null;
      clearActiveDrag();
        Project.clearDraft();
      Project.clearHandle();
      setProjectUI();
      toast('已关闭工程');
    });
  }

  function saveProject(saveAs, silent) {
    if (!project || saveBusy) return Promise.resolve(false);
    if (editing) commitEditor();
    flushSave();
    saveBusy = true;
    setSaving(true);
    updateDirtyUI();
    return (async function () {
      try {
        if (!saveAs && location && location.desktop) {
          // 桌面外壳：已保存过一次，直接写回原路径
          location = await Project.saveToDesktop(project, location);
        } else if (!saveAs && location && location.file) {
          // 刷新后句柄已恢复，但写入权限可能需要用户手势确认一次
          var allowed = await Project.ensurePermission(location);
          if (!allowed) {
            var denied = new Error('未获得该工程文件的写入权限');
            denied.name = 'NotAllowedError';
            throw denied;
          }
          await Project.saveToLocation(project, location);
          await Project.saveHandle(location);
        } else if (Project.canUseDesktop()) {
          // 桌面外壳：弹原生保存对话框，避免使用 Electron 未实现的 File System Access API
          location = await Project.saveToDesktop(project, null);
        } else if (Project.canUseFS()) {
          // 新工程首次保存、另存为、或句柄已失效：要求选择目录
          location = await Project.chooseLocation(project);
          location.permission = 'granted';
          await Project.saveToLocation(project, location);
          await Project.saveHandle(location);
        } else {
          var fileName = Project.sanitize(project.name) + '.mdd';
          U.downloadText(fileName, JSON.stringify(Project.serialize(project), null, 2), 'application/json;charset=utf-8');
          location = { file: null, fileName: fileName, dirName: '', rootName: '', downloadOnly: true };
          await Project.clearHandle();
        }
        Project.clearDirty(project);
        if (project.legacy) {
          // 旧版画布成功保存一次后不再重复导入
          project.legacy = false;
          try {
            localStorage.setItem('mermaid-designer-v3:legacy-migrated', '1');
          } catch (e) { /* ignore */ }
        }
        persistDraft();
        if (!silent) {
          var where = Project.describeLocation(location);
          toast(location.flat
            ? I18n.t('已保存：%s（该目录不允许创建工程文件夹，已直接保存工程文件）', where)
            : I18n.t('已保存：%s', where));
        }
        return true;
      } catch (err) {
        if (!Project.isCancel(err)) {
          showSaveError(err, silent);
        }
        return false;
      } finally {
        saveBusy = false;
        setSaving(false);
        updateDirtyUI();
      }
    })();
  }

  // 保存时的状态条：至少显示一小段时间，避免快速写盘时一闪而过
  function setSaving(active) {
    if (!refs.statusProgress) return;
    if (active) {
      savingSince = Date.now();
      if (savingHideTimer) {
        clearTimeout(savingHideTimer);
        savingHideTimer = null;
      }
      refs.statusProgress.hidden = false;
      return;
    }
    var wait = Math.max(0, 420 - (Date.now() - savingSince));
    if (savingHideTimer) clearTimeout(savingHideTimer);
    savingHideTimer = setTimeout(function () {
      savingHideTimer = null;
      if (!saveBusy) {
        refs.statusProgress.hidden = true;
        updateDirtyUI();
      }
    }, wait);
  }

  // 写盘失败时的恢复通道：换目录重试，或直接下载 .mdd，避免用户内容无法落盘
  function showSaveError(err, silent) {
    if (silent) {
      toast(I18n.t('自动保存失败：%s', Project.friendlyError(err)));
      return;
    }
    var body = document.createElement('div');
    var note = document.createElement('p');
    note.className = 'empty-note';
    note.textContent = I18n.t('无法写入所选位置：%s。可以换一个普通文件夹（如 D 盘下的自建目录）重试，或直接下载工程文件保存到本机。', Project.friendlyError(err));
    body.appendChild(note);
    openModal({
      title: '保存失败',
      small: true,
      body: body,
      actions: [
        { label: '取消' },
        { label: '重新选择目录', onClick: function (close) { close(); saveProject(true); } },
        {
          label: '下载工程文件',
          primary: true,
          onClick: function (close) {
            close();
            downloadProjectFile();
          }
        }
      ]
    });
  }

  function downloadProjectFile() {
    if (!project) return;
    var fileName = Project.sanitize(project.name) + '.mdd';
    var text = JSON.stringify(Project.serialize(project), null, 2);
    U.saveText(fileName, text, 'application/json;charset=utf-8', EXPORT_FILTERS.mdd).then(function (res) {
      if (!res || res.canceled) return;
      Project.clearDirty(project);
      // 桌面版记住用户选定的文件位置，之后「保存工程」直接写回同一文件
      location = res.downloaded
        ? { file: null, fileName: fileName, dirName: '', rootName: '', downloadOnly: true }
        : { file: null, desktop: true, path: res.path || '', fileName: res.fileName || fileName, dirName: '', rootName: '' };
      persistDraft();
      updateDirtyUI();
      toast(I18n.t('已下载工程文件「%s」，之后可用「打开工程」继续编辑', res.fileName || fileName));
    }, function (err) {
      toast(I18n.t('导出失败：%s', err && err.message ? err.message : err));
    });
  }

  function autoSaveTick() {
    if (!project) return;
    persistDraft();
    if (!Project.anyDirty(project) || saveBusy) return;
    var hasTarget = location && ((location.desktop && location.path) || location.file);
    if (hasTarget && location.permission !== 'prompt' && location.permission !== 'denied') {
      saveProject(false, true);
    } else {
      // 尚未关联文件、或需要用户手势授权时，只保留草稿，避免打断操作
      updateDirtyUI();
    }
  }

  function exportMdFlow() {
    if (!project) return;
    if (editing) commitEditor();
    flushSave();
    (async function () {
      try {
        var desktop = Project.canUseDesktop();
        var direct = Project.canUseFS();
        var result = desktop
          ? await Project.exportToDesktop(project)
          : (direct ? await Project.exportToDirectory(project) : Project.exportByDownload(project));
        var message = (desktop || direct)
          ? I18n.t('已导出 %s 个 md 文件到目录「%s」', result.count, result.dirName)
          : I18n.t('已下载 %s 个 md 文件（当前浏览器不支持写目录，文件名已带工程与图表类型前缀）', result.count);
        if (!result.skipped.length) {
          toast(message);
          return;
        }
        var body = document.createElement('div');
        var note = document.createElement('p');
        note.className = 'empty-note';
        note.textContent = I18n.t('%s，以下页面导出失败：', message);
        body.appendChild(note);
        var list = document.createElement('pre');
        list.className = 'code-area';
        list.style.whiteSpace = 'pre-wrap';
        list.textContent = result.skipped.join('\n');
        body.appendChild(list);
        openModal({ title: '导出结果', small: true, body: body, actions: [{ label: '知道了', primary: true }] });
      } catch (err) {
        if (Project.isCancel(err)) return;
        if (!Project.canUseFS() && !Project.canUseDesktop()) {
          toast(I18n.t('导出失败：%s', Project.friendlyError(err)));
          return;
        }
        var failBody = document.createElement('div');
        var failNote = document.createElement('p');
        failNote.className = 'empty-note';
        failNote.textContent = I18n.t('无法写入所选目录：%s。可以改为下载全部 md 文件（文件名会带上工程与图表类型前缀）。', Project.friendlyError(err));
        failBody.appendChild(failNote);
        openModal({
          title: '导出失败',
          small: true,
          body: failBody,
          actions: [
            { label: '取消' },
            {
              label: '改为下载',
              primary: true,
              onClick: function (close) {
                close();
                var fallback = Project.exportByDownload(project);
                toast(fallback.skipped.length
                  ? I18n.t('已下载 %s 个文件，%s 页导出失败', fallback.count, fallback.skipped.length)
                  : I18n.t('已下载 %s 个 md 文件', fallback.count));
              }
            }
          ]
        });
      }
    })();
  }

  // 保存 AI Agent Skill 插件（路由技能 + 4 个子技能与共享引擎）到用户所选目录
  function saveSkillPack() {
    var pack = global.SkillPack;
    if (!pack || !Array.isArray(pack.files) || !pack.files.length) {
      toast('Skill 包内容缺失，无法保存');
      return;
    }
    (async function () {
      try {
        var desktop = Project.canUseDesktop();
        var direct = Project.canUseFS();
        var result = desktop
          ? await Project.exportSkillToDesktop(pack.dirName, pack.files)
          : (direct ? await Project.exportSkillToDirectory(pack.dirName, pack.files) : Project.exportSkillByDownload(pack.dirName, pack.files));
        var message = (desktop || direct)
          ? '已保存 AI Skill 插件到目录「' + result.dirName + '」（含路由技能、4 个子技能与脚本）'
          : '已下载 ' + result.count + ' 个 Skill 文件（当前浏览器不支持写目录）';
        toast(message);
      } catch (err) {
        if (Project.isCancel(err)) return;
        if (!Project.canUseFS() && !Project.canUseDesktop()) {
          toast('保存失败：' + Project.friendlyError(err));
          return;
        }
        var fallback = Project.exportSkillByDownload(pack.dirName, pack.files);
        toast('无法写入所选目录，已改为下载 ' + fallback.count + ' 个文件');
      }
    })();
  }

  async function restoreSession() {
    var draft = Project.loadDraft();
    if (!draft) {
      await Project.clearHandle();
      var legacy = Project.legacyProject();
      if (legacy) {
        openProjectObject(legacy, null, true);
        toast('检测到旧版画布，已整理为工程「历史画布」，保存后即可继续使用');
        return;
      }
      setProjectUI();
      return;
    }
    // 恢复 IndexedDB 中持久化的文件句柄，刷新后保存无需重新选目录
    var stored = null;
    if (draft.location && !draft.location.downloadOnly) {
      try {
        stored = await Project.loadHandle();
      } catch (e) {
        stored = null;
      }
      if (stored) {
        draft.location.file = stored.file;
        draft.location.fileName = stored.fileName || draft.location.fileName;
        draft.location.dirName = stored.dirName || draft.location.dirName || '';
        draft.location.rootName = stored.rootName || '';
        draft.location.flat = stored.flat;
        draft.location.permission = stored.permission;
        draft.location.restored = true;
      }
    }
    openProjectObject(draft.project, draft.location, false);
    if (Project.anyDirty(project)) toast('已恢复上次未保存的工程草稿');
    if (stored && stored.permission !== 'granted') {
      toast('已恢复工程与文件位置，保存时确认一次写入权限即可');
    }
  }

  function promptText(options) {
    var wrap = document.createElement('div');
    var field = document.createElement('div');
    field.className = 'form-field';
    var label = document.createElement('label');
    label.className = 'form-label';
    label.textContent = options.label || '名称';
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'form-input';
    input.value = options.value || '';
    input.spellcheck = false;
    field.appendChild(label);
    field.appendChild(input);
    wrap.appendChild(field);
    if (options.hint) {
      var hint = document.createElement('p');
      hint.className = 'empty-note';
      hint.textContent = options.hint;
      wrap.appendChild(hint);
    }
    var errBox = document.createElement('div');
    errBox.className = 'form-error';
    errBox.hidden = true;
    wrap.appendChild(errBox);
    openModal({
      title: options.title,
      small: true,
      body: wrap,
      actions: [
        { label: '取消' },
        {
          label: options.okLabel || '确定',
          primary: true,
          onClick: function (close) {
            var value = input.value.trim();
            if (!value) {
              errBox.textContent = '名称不能为空';
              errBox.hidden = false;
              input.focus();
              return;
            }
            close();
            options.onOk(value);
          }
        }
      ]
    });
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var value = input.value.trim();
      if (!value) {
        errBox.textContent = '名称不能为空';
        errBox.hidden = false;
        return;
      }
      closeModal();
      options.onOk(value);
    });
    setTimeout(function () { input.focus(); input.select(); }, 30);
  }

  function syncUsecaseCreateButton() {
    if (!refs.createTools) return;
    var btn = refs.createTools.querySelector('[data-create="usecase"]');
    if (btn) {
      var ok = false;
      if (type === 'usecase' && sel && sel.kind === 'node' && !multiSel.length) {
        var node = nodeByIdSafe(sel.id);
        ok = !!(node && node.kind === 'boundary');
      }
      btn.disabled = type === 'usecase' ? !ok : false;
      var usecaseTip = type === 'usecase' && !ok ? '请先选中一个系统边界' : '用例';
      btn.removeAttribute('title');
      btn.setAttribute('data-tip', usecaseTip);
      btn.setAttribute('aria-label', usecaseTip);
    }

    var moduleBtn = refs.createTools.querySelector('[data-create="module"]');
    if (moduleBtn) {
      moduleBtn.disabled = false;
      moduleBtn.removeAttribute('title');
      moduleBtn.setAttribute('data-tip', '模块');
      moduleBtn.setAttribute('aria-label', '模块');
    }
  }

  function syncSequenceGroupToolColors() {
    if (type !== 'sequence' || !refs.createTools) return;
    var pal = U.palette().seqGroup || {};
    [['seq-alt', 'alt'], ['seq-loop', 'loop'], ['seq-par', 'par'], ['seq-opt', 'opt']].forEach(function (pair) {
      var btn = refs.createTools.querySelector('[data-create="' + pair[0] + '"] .create-icon');
      if (btn && pal[pair[1]]) btn.style.color = pal[pair[1]].tag;
    });
  }

  function buildCreateTools() {
    refs.createTools.innerHTML = '';
    var chart = Charts[type];
    if (type === 'usecase') {
      ['actor', 'boundary', 'usecase'].forEach(function (kind) {
        var cfg = chart.nodeKinds[kind];
        refs.createTools.appendChild(createButton(kind, I18n.t(cfg.label)));
      });
      return;
    }
    if (type === 'sequence') {
      refs.createTools.appendChild(createButton('participant', I18n.t('参与者')));
      var seqPalette = U.palette().seqGroup || {};
      [['seq-alt', 'alt', 'alt'], ['seq-loop', 'loop', 'loop'], ['seq-par', 'par', 'par'], ['seq-opt', 'opt', 'opt']].forEach(function (pair) {
        refs.createTools.appendChild(createButton(pair[0], pair[1], seqPalette[pair[2]] && seqPalette[pair[2]].tag));
      });
      refs.createTools.appendChild(createButton('seq-note', I18n.t('备注')));
      refs.createTools.appendChild(createButton('seq-rect', I18n.t('阶段框')));
      return;
    }
    Object.keys(chart.nodeKinds).forEach(function (kind) {
      var cfg = chart.nodeKinds[kind];
      refs.createTools.appendChild(createButton(kind, I18n.t(cfg.label), null, chart.id));
    });
  }

  var CREATE_ICONS = {
    hier: '<rect x="6.4" y="3" width="7.2" height="4.6" rx="1.3" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 7.6v3.2M10 10.8H5.6v3.2M10 10.8h4.4v3.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><rect x="3" y="14" width="5.2" height="3.6" rx="1.1" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="11.8" y="14" width="5.2" height="3.6" rx="1.1" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    actor: '<circle cx="10" cy="5.4" r="2.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 8v6M10 10.2 6.8 12.4M10 10.2l3.2 2.2M10 14l-2.6 3M10 14l2.6 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
    usecase: '<ellipse cx="10" cy="10" rx="7" ry="4.6" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    boundary: '<rect x="2.6" y="4.2" width="14.8" height="11.6" rx="2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 2.4"/>',
    entity: '<rect x="3" y="5" width="14" height="10" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    process: '<circle cx="10" cy="10" r="6.4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.8 10h6.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>',
    'flowchart:process': '<rect x="3" y="5.2" width="14" height="9.6" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 8.4h8M6 11.8h5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>',
    store: '<ellipse cx="10" cy="5" rx="6.2" ry="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M3.8 5v10c0 1.1 2.8 2 6.2 2s6.2-.9 6.2-2V5M3.8 10c0 1.1 2.8 2 6.2 2s6.2-.9 6.2-2" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    layer: '<rect x="2.8" y="3.4" width="14.4" height="4" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2.8" y="8.2" width="14.4" height="4" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2.8" y="13" width="14.4" height="4" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    module: '<rect x="3.4" y="5.2" width="13.2" height="9.6" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 9h6M7 11.4h4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>',
    participant: '<rect x="6.6" y="2.8" width="6.8" height="3.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 6.4v10.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.6 2.2"/>',
    'seq-alt': '<rect x="2.8" y="4.2" width="14.4" height="11.6" rx="2" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 10h8.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2.2 1.8"/>',
    'seq-loop': '<rect x="2.8" y="4.2" width="14.4" height="11.6" rx="2" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/><path d="M12.9 12a3.3 3.3 0 1 1 .3-3.9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M11.3 7.6 13.2 8.2 12.7 6.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>',
    'seq-par': '<rect x="2.8" y="4.2" width="14.4" height="11.6" rx="2" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/><path d="M10 6.2v7.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2.2 1.8"/>',
    'seq-opt': '<rect x="2.8" y="4.2" width="14.4" height="11.6" rx="2" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/><polygon points="10,7.2 12.8,10 10,12.8 7.2,10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>',
    'seq-note': '<path d="M4 3.5h9l3 3v10H4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 3.5v3h3M6.5 9h5M6.5 12h4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
    'seq-rect': '<rect x="2.5" y="4" width="15" height="12" rx="0" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 2"/>',
    subgraph: '<rect x="2.4" y="4" width="15.2" height="12.4" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2.4 7.6h15.2" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="5.4" y="9.8" width="4" height="3.4" rx="0.8" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M11 11.5h3.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
    'dfd:group': '<rect x="2.4" y="4.2" width="15.2" height="11.6" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3.2 2.2"/><rect x="4.8" y="7.2" width="3.8" height="3" rx="0.7" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="11.4" y="9.8" width="3.8" height="3" rx="0.7" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8.6 8.7h1.6l1.2 1.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>',
    'er:group': '<rect x="2.4" y="4" width="15.2" height="12.4" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="5.4" y="6.8" width="9.2" height="7.4" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M5.4 9.2h9.2M7.4 11.2h5M7.4 12.8h3.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>',
    'er:entity': '<rect x="3.2" y="4" width="13.6" height="12" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M3.2 7.6h13.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M5.8 10.2h2.4M10.6 10.2h3.6M5.8 12.8h4.6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" opacity="0.75"/>',
    decision: '<polygon points="10,3.2 17,10 10,16.8 3,10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    terminal: '<rect x="2.6" y="6" width="14.8" height="8" rx="4" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    io: '<polygon points="5.2,5.4 17.2,5.4 14.8,14.6 2.8,14.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    database: '<ellipse cx="10" cy="5" rx="5.8" ry="1.9" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4.2 5v9.6c0 1.05 2.6 1.9 5.8 1.9s5.8-.85 5.8-1.9V5M4.2 9.8c0 1.05 2.6 1.9 5.8 1.9s5.8-.85 5.8-1.9" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    document: '<path d="M4 3.6h12v11.4c-2.6-1.5-4.6 1.4-7 0-1.9-1.1-3.3.3-5 0V3.6Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    subroutine: '<rect x="2.8" y="5" width="14.4" height="10" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.8 5v10M14.2 5v10" fill="none" stroke="currentColor" stroke-width="1.3"/>',
    circle: '<circle cx="10" cy="10" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    hexagon: '<polygon points="5.4,4.6 14.6,4.6 17.2,10 14.6,15.4 5.4,15.4 2.8,10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    manual: '<polygon points="6,5.4 14,5.4 17.2,14.6 2.8,14.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    composite: '<rect x="2.4" y="4.2" width="15.2" height="11.6" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="5.4" y="7.4" width="5.2" height="5.2" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="13.6" cy="10" r="1.5" fill="currentColor"/>',
    start: '<circle cx="10" cy="10" r="4.4" fill="currentColor"/>',
    end: '<circle cx="10" cy="10" r="5.4" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="2.8" fill="currentColor"/>',
    state: '<rect x="2.8" y="5.2" width="14.4" height="9.6" rx="3.4" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    choice: '<polygon points="10,4 16,10 10,16 4,10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    fork: '<path d="M10 3.4v4.2M7 8.2v8M13 8.2v8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M3.4 8.2h13.2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    join: '<path d="M7 3.4v8.4M13 3.4v8.4M10 11.8v4.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M3.4 11.8h13.2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    note: '<path d="M4 3.6h9l3 3v9.8H4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 3.6v3h3M6.6 9h5.8M6.6 12h4.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
    group: '<rect x="2.4" y="4" width="15.2" height="12.4" rx="2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3.2 2.4"/><path d="M5.4 7h5.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
    namespace: '<path d="M2.6 6.2V4.7a1 1 0 0 1 1-1h4.1l1.5 1.7h6.2a1 1 0 0 1 1 1v9.4a1 1 0 0 1-1 1H3.6a1 1 0 0 1-1-1V6.2Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><rect x="6.2" y="8.6" width="7.6" height="5.6" rx="0.9" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M6.2 10.8h7.6M8.4 12.6h3.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>',
    'class': '<rect x="3.2" y="4" width="13.6" height="12" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M3.2 8h13.6M3.2 12.4h13.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M5.4 6.2h4.2M5.4 10.2h5.4M5.4 14.2h4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" opacity=".65"/>'
  };

  function createButton(kind, label, color, chartId) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'create-btn';
    btn.setAttribute('data-create', kind);
    var icon = document.createElement('span');
    icon.className = 'create-icon';
    icon.innerHTML = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">' +
      ((chartId && CREATE_ICONS[chartId + ':' + kind]) || CREATE_ICONS[kind] || '<path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>') +
      '</svg>';
    if (color) icon.style.color = color;
    if (window.U && U.menuIconWithPlus) icon.innerHTML = U.menuIconWithPlus(icon.innerHTML);
    btn.setAttribute('data-tip', label);
    btn.setAttribute('aria-label', label);
    btn.appendChild(icon);
    return btn;
  }

  function updateUI() {
    var chart = Charts[type];
    refs.activationToggle.hidden = type !== 'sequence';
    refs.chkActivation.checked = showActivation;
    if (refs.autonumberToggle) refs.autonumberToggle.hidden = type !== 'sequence';
    if (refs.chkAutonumber) refs.chkAutonumber.checked = !state || state.autonumber !== false;
    if (refs.flowToggle) refs.flowToggle.hidden = type !== 'dfd';
    if (refs.chkFlow) refs.chkFlow.checked = showFlow;
    refs.btnLayout.hidden = typeof chart.autoLayout !== 'function';
    refs.btnDelete.disabled = !sel && !multiSel.length;
    syncSequenceGroupToolColors();
    syncUsecaseCreateButton();
    syncAlignTools();
    updateHistoryButtons();
    updateZoomLabel();
  }

  /* ---------------- rendering ---------------- */

  function renderAll() {
    if (!state) {
      Render.clear(refs.layers);
      refs.count.textContent = '';
      return;
    }
    if (sel && !selectionExists(sel)) sel = null;
    multiSel = multiSel.filter(function (item) { return selectionExists(item); });
    Render.clear(refs.layers);
    var editId = editing && editing.opts ? editing.opts.id : null;
    var editCell = editing && editing.opts ? editing.opts.editCell : null;
    if (type === 'sequence') {
      S.render(state, sel, { showActivation: showActivation, hover: hover, editId: editId, multi: multiSel }, refs.layers);
    } else {
      Render.generic(Charts[type], state, sel, refs.layers, { hover: hover, editId: editId, editCell: editCell, live: liveEdgeDrag, flow: showFlow && type === 'dfd', multi: multiSel, activeRow: activeRow });
    }
    if (preview) drawPreview();
    if (multiSel.length) drawMultiSelection();
    else if (sel) drawSingleSelection();
    if (refs.chkAutonumber) refs.chkAutonumber.checked = state.autonumber !== false;
    applyView();
    updateCounts();
    refs.btnDelete.disabled = !sel && !multiSel.length;
    syncUsecaseCreateButton();
    syncAlignTools();
  }

  function applyView() {
    if (!state) return;
    var v = state.view;
    refs.viewport.setAttribute('transform', 'translate(' + v.x + ',' + v.y + ') scale(' + v.k + ')');
    updateZoomLabel();
  }

  function updateZoomLabel() {
    if (!state) return;
    refs.zoomLabel.textContent = Math.round(state.view.k * 100) + '%';
  }

  function chartCounts() {
    var chart = Charts[type];
    if (typeof chart.counts === 'function') {
      return chart.counts(state) || [];
    }
    var parts = [];
    var nodes = state.nodes || [];
    var edges = state.edges || [];
    Object.keys(chart.nodeKinds || {}).forEach(function (k) {
      var n = nodes.filter(function (item) { return item.kind === k; }).length;
      parts.push(I18n.joinCount(chart.nodeKinds[k].label, n));
    });
    Object.keys(chart.edgeKinds || {}).forEach(function (k) {
      var n = edges.filter(function (item) { return item.kind === k; }).length;
      parts.push(I18n.joinCount(chart.edgeKinds[k].label, n));
    });
    return parts;
  }

  function updateCounts() {
    refs.count.textContent = chartCounts().join(' · ');
  }

  function drawPreviewDot(layer, x, y) {
    layer.appendChild(U.svg('circle', {
      cx: x, cy: y, r: 4,
      fill: '#ffffff', stroke: accentColor(), 'stroke-width': 1.6,
      'pointer-events': 'none'
    }));
  }

  function drawPreview() {
    var layer = refs.layers.overlay;
    if (!preview) return;
    if (preview.type === 'rect') {
      layer.appendChild(U.svg('rect', {
        x: preview.x,
        y: preview.y,
        width: preview.w,
        height: preview.h,
        rx: 8,
        fill: 'rgba(47,111,237,0.08)',
        stroke: accentColor(),
        'stroke-width': 1.4,
        'stroke-dasharray': '6 4',
        'pointer-events': 'none'
      }));
      return;
    }
    if (preview.type === 'self') {
      var sx = preview.x;
      var sy = preview.y;
      var sh = preview.h || 30;
      layer.appendChild(U.svg('path', {
        d: 'M' + sx + ',' + sy +
          ' H' + (sx + 42) +
          ' Q' + (sx + 50) + ',' + sy + ' ' + (sx + 50) + ',' + (sy + 10) +
          ' V' + (sy + sh - 10) +
          ' Q' + (sx + 50) + ',' + (sy + sh) + ' ' + (sx + 42) + ',' + (sy + sh) +
          ' H' + (sx + 4),
        fill: 'none',
        stroke: accentColor(),
        'stroke-width': 1.8,
        'stroke-dasharray': '6 4',
        'marker-end': 'url(#mk-arrow-seq)',
        'pointer-events': 'none'
      }));
      if (preview.startDot) drawPreviewDot(layer, preview.startDot.x, preview.startDot.y);
      if (preview.endDot) drawPreviewDot(layer, preview.endDot.x, preview.endDot.y);
      return;
    }
    if (preview.type === 'line') {
      var arrowMarker = preview.arrow ? (type === 'sequence' ? 'url(#mk-arrow-seq)' : 'url(#mk-arrow)') : null;
      layer.appendChild(U.svg('path', {
        d: 'M' + preview.x1 + ',' + preview.y1 + ' L' + preview.x2 + ',' + preview.y2,
        fill: 'none',
        stroke: accentColor(),
        'stroke-width': 1.8,
        'stroke-dasharray': '6 4',
        'marker-end': arrowMarker,
        'pointer-events': 'none'
      }));
      if (preview.startDot) drawPreviewDot(layer, preview.startDot.x, preview.startDot.y);
      if (type === 'sequence') {
        if (preview.endDot) drawPreviewDot(layer, preview.endDot.x, preview.endDot.y);
      } else {
        drawPreviewDot(layer, preview.x2, preview.y2);
      }
    }
  }

  function selectionExists(target) {
    if (type === 'sequence') {
      if (target.kind === 'participant') return (state.participants || []).some(function (p) { return p.id === target.id; });
      if (target.kind === 'message') return (state.messages || []).some(function (m) { return m.id === target.id; });
      if (target.kind === 'group') return (state.groups || []).some(function (g) { return g.id === target.id; });
      if (target.kind === 'divider') return (state.groups || []).some(function (g) { return (g.dividers || []).some(function (d) { return d.id === target.id; }); });
      if (target.kind === 'note') return (state.notes || []).some(function (n) { return n.id === target.id; });
      if (target.kind === 'rect') return (state.rects || []).some(function (r) { return r.id === target.id; });
      return false;
    }
    if (target.kind === 'node') return (state.nodes || []).some(function (n) { return n.id === target.id; });
    if (target.kind === 'edge') return (state.edges || []).some(function (e) { return e.id === target.id; });
    return false;
  }

  function select(next) {
    if (sel && next && sel.kind === next.kind && sel.id === next.id && !multiSel.length) return;
    sel = next || null;
    multiSel = [];
    renderAll();
  }

  // 设置当前“活动行”（ER 字段行 / 类图属性方法行），变化时重绘以显示高亮
  function setActiveRow(next) {
    var changed = (!!activeRow) !== (!!next) ||
      (activeRow && next && (activeRow.nodeId !== next.nodeId || activeRow.rowKey !== next.rowKey || activeRow.cellId !== next.cellId));
    activeRow = next;
    if (changed) renderAll();
  }

  /* ---------------- coordinates ---------------- */

  function toWorld(ev) {
    var rect = refs.wrap.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left - state.view.x) / state.view.k,
      y: (ev.clientY - rect.top - state.view.y) / state.view.k
    };
  }

  function worldCenter() {
    var rect = refs.wrap.getBoundingClientRect();
    return toWorld({ clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
  }

  function applyZoomAt(clientX, clientY, factor) {
    if (!state) return;
    var rect = refs.wrap.getBoundingClientRect();
    var mx = clientX - rect.left;
    var my = clientY - rect.top;
    var oldK = state.view.k;
    var nextK = U.clamp(oldK * factor, 0.2, 3);
    state.view.x = mx - (mx - state.view.x) * (nextK / oldK);
    state.view.y = my - (my - state.view.y) * (nextK / oldK);
    state.view.k = nextK;
    applyView();
    saveViewState();
  }

  function fitView(silent) {
    if (!state) return;
    var bb;
    try {
      bb = refs.viewport.getBBox();
    } catch (e) {
      bb = null;
    }
    var rect = refs.wrap.getBoundingClientRect();
    if (!bb || !bb.width || !bb.height) {
      state.view = { x: 0, y: 0, k: 1 };
      applyView();
      if (silent) persistDraft();
      return;
    }
    var padX = 56;
    var padTop = 56;
    var padBottom = 96; // 底部页签悬浮在画布上，适应画布时为它留出空间
    var availW = rect.width - padX * 2;
    var availH = rect.height - padTop - padBottom;
    if (availW <= 20 || availH <= 20) {
      state.view = { x: 0, y: 0, k: 1 };
      applyView();
      if (silent) persistDraft();
      return;
    }
    var k = Math.min(1.3, Math.max(0.2, Math.min(availW / bb.width, availH / bb.height)));
    state.view.k = k;
    state.view.x = (rect.width - bb.width * k) / 2 - bb.x * k;
    state.view.y = padTop + (availH - bb.height * k) / 2 - bb.y * k;
    applyView();
    // 打开工程/新建页时的自动适应不算用户修改，不点亮未保存标记
    if (silent) persistDraft();
    else saveViewState();
  }

  /* ---------------- creation / deletion ---------------- */

  function shapeOfNode(node) {
    var chart = Charts[type];
    var cfg = chart && chart.nodeKinds[node.kind];
    return (cfg && cfg.shape) || 'rect';
  }

  function isContainerShape(shape) {
    return shape === 'layer' || shape === 'boundary';
  }

  function isContainerNode(node) {
    return isContainerShape(shapeOfNode(node));
  }

  function nodeBox(node) {
    return { x: node.x - node.w / 2, y: node.y - node.h / 2, w: node.w, h: node.h };
  }

  /* ---------------- 容器归属与自动尺寸 ---------------- */

  function isContainerKind(kind) {
    var kinds = Charts[type].containerKinds;
    return !!(kinds && kinds[kind]);
  }

  function nodeByIdSafe(id) {
    if (!state || !id) return null;
    for (var i = 0; i < state.nodes.length; i++) {
      if (state.nodes[i].id === id) return state.nodes[i];
    }
    return null;
  }

  function isNodeDescendant(id, ancestorId) {
    var guard = 0;
    var node = nodeByIdSafe(id);
    while (node && node.containerId && guard++ < 50) {
      if (node.containerId === ancestorId) return true;
      node = nodeByIdSafe(node.containerId);
    }
    return false;
  }

  function descendantNodeIds(rootId) {
    var ids = [];
    (state.nodes || []).forEach(function (n) {
      if (n.containerId === rootId) {
        ids.push(n.id);
        ids = ids.concat(descendantNodeIds(n.id));
      }
    });
    return ids;
  }

  function directChildren(id) {
    return (state.nodes || []).filter(function (n) { return n.containerId === id; });
  }

  function nodeContainsPoint(node, x, y, extra) {
    var pad = extra || 0;
    return x >= node.x - node.w / 2 - pad && x <= node.x + node.w / 2 + pad &&
      y >= node.y - node.h / 2 - pad && y <= node.y + node.h / 2 + pad;
  }

  function nodeHeaderHit(node, x, y) {
    return nodeContainsPoint(node, x, y, 0) && y <= node.y - node.h / 2 + Math.min(46, node.h * 0.34);
  }

  function containerPadding(node) {
    var chart = Charts[type];
    if (typeof chart.containerPaddingFor === 'function') return chart.containerPaddingFor(node);
    return chart.containerPadding || { l: 36, r: 36, t: 48, b: 26 };
  }

  function containerMinSize(node) {
    var chart = Charts[type];
    if (typeof chart.containerMinFor === 'function') return chart.containerMinFor(node);
    return chart.containerMin || { w: 260, h: 150 };
  }

  // 自动尺寸：auto 模式贴合直接子内容；manual 只保证装得下，绝不自动缩小
  function fitNodeContainer(node) {
    if (!node || !isContainerKind(node.kind)) return;
    var kids = directChildren(node.id);
    if (node.sizing !== 'manual') {
      kids = kids.filter(function (kid) {
        return kid.x >= node.x - node.w / 2 && kid.x <= node.x + node.w / 2 &&
          kid.y >= node.y - node.h / 2 && kid.y <= node.y + node.h / 2;
      });
    }
    if (!kids.length) return;
    var pad = containerPadding(node);
    var min = containerMinSize(node);
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    kids.forEach(function (kid) {
      var b = nodeBox(kid);
      x1 = Math.min(x1, b.x);
      y1 = Math.min(y1, b.y);
      x2 = Math.max(x2, b.x + b.w);
      y2 = Math.max(y2, b.y + b.h);
    });
    if (!isFinite(x1)) return;
    var want = {
      x1: x1 - pad.l,
      y1: y1 - pad.t,
      x2: x2 + pad.r,
      y2: y2 + pad.b
    };
    if (want.x2 - want.x1 < min.w) {
      var cx = (want.x1 + want.x2) / 2;
      want.x1 = cx - min.w / 2;
      want.x2 = cx + min.w / 2;
    }
    if (want.y2 - want.y1 < min.h) {
      var cy = (want.y1 + want.y2) / 2;
      want.y1 = cy - min.h / 2;
      want.y2 = cy + min.h / 2;
    }
    var cur = {
      x1: node.x - node.w / 2,
      y1: node.y - node.h / 2,
      x2: node.x + node.w / 2,
      y2: node.y + node.h / 2
    };
    if (node.sizing === 'manual') {
      want.x1 = Math.min(want.x1, cur.x1);
      want.y1 = Math.min(want.y1, cur.y1);
      want.x2 = Math.max(want.x2, cur.x2);
      want.y2 = Math.max(want.y2, cur.y2);
    }
    node.x = U.snap((want.x1 + want.x2) / 2, 2);
    node.y = U.snap((want.y1 + want.y2) / 2, 2);
    node.w = Math.max(min.w, Math.round(want.x2 - want.x1));
    node.h = Math.max(min.h, Math.round(want.y2 - want.y1));
  }

  function fitNodeAncestors(id) {
    var guard = 0;
    var parent = nodeByIdSafe(id);
    while (parent && parent.containerId && guard++ < 50) {
      var container = nodeByIdSafe(parent.containerId);
      if (!container) break;
      fitNodeContainer(container);
      parent = container;
    }
  }

  // 第一优先标题栏，其次面积更小（更深/更具体），最后更靠上的 z 顺序
  function containerCandidatesAt(x, y, dragged) {
    if (!Charts[type].containerKinds) return [];
    var list = [];
    (state.nodes || []).forEach(function (n, index) {
      if (!isContainerKind(n.kind)) return;
      if (n.id === dragged.id || isNodeDescendant(n.id, dragged.id)) return;
      if (!nodeContainsPoint(n, x, y, 0)) return;
      list.push({ node: n, index: index, header: nodeHeaderHit(n, x, y) ? 1 : 0, area: n.w * n.h });
    });
    list.sort(function (a, b) {
      if (a.header !== b.header) return b.header - a.header;
      if (a.area !== b.area) return a.area - b.area;
      return b.index - a.index;
    });
    return list;
  }

  function pickContainerTarget(x, y, dragged, alt) {
    if (type === 'framework' && dragged && dragged.kind === 'module') {
      var moduleCands = containerCandidatesAt(x, y, dragged).filter(function (c) { return c.node.kind === 'module'; });
      if (moduleCands.length) return moduleCands[0].node.id;
    }
    var stickyId = dragged.containerId || null;
    var sticky = stickyId ? nodeByIdSafe(stickyId) : null;
    // 未按 Alt 且仍在当前父容器内时保持父级，避免重叠区误换归属
    if (!alt && sticky && nodeContainsPoint(sticky, x, y, 0)) {
      var cands = containerCandidatesAt(x, y, dragged);
      var header = null;
      cands.forEach(function (c) {
        if (c.header && c.node.id !== sticky.id) header = c.node; 
      });
      if (header) return header.id;
      var nested = cands.filter(function (c) { return isNodeDescendant(c.node.id, sticky.id); });
      if (nested.length) return nested[0].node.id;
      return sticky.id;
    }
    var list = containerCandidatesAt(x, y, dragged);
    if (!list.length) return null;
    if (alt) {
      // Alt：优先选择最上层的重叠容器，便于指定被压住的目标
      list.sort(function (a, b) {
        if (a.header !== b.header) return b.header - a.header;
        return b.index - a.index;
      });
    }
    return list[0].node.id;
  }

  var dropHintEl = null;
  function clearDropHint() {
    if (dropHintEl && dropHintEl.parentNode) dropHintEl.parentNode.removeChild(dropHintEl);
    dropHintEl = null;
  }

  function showDropHintBox(box) {
    clearDropHint();
    if (!box) return;
    dropHintEl = U.svg('rect', {
      x: box.x - 3,
      y: box.y - 3,
      width: box.w + 6,
      height: box.h + 6,
      rx: 8,
      fill: 'none',
      stroke: U.palette().accent,
      'stroke-width': 2,
      'stroke-dasharray': '6 5',
      'pointer-events': 'none',
      class: 'container-drop-hint'
    });
    refs.viewport.appendChild(dropHintEl);
  }

  function showDropHint(id) {
    var node = nodeByIdSafe(id);
    if (!node) return;
    showDropHintBox(nodeBox(node));
  }

  function reparentNode(node, targetId) {
    var next = targetId || null;
    if (!node || (node.containerId || null) === next) return false;
    if (type === 'framework' && (node.kind === 'module' || node.kind === 'layer') && next) {
      var targetLayer = nodeByIdSafe(next);
      if (targetLayer && targetLayer.kind === 'layer') targetLayer.sizing = 'manual';
    }
    if (type === 'usecase' && node.kind === 'usecase' && next) {
      var targetBoundary = nodeByIdSafe(next);
      if (targetBoundary && targetBoundary.kind === 'boundary') targetBoundary.sizing = 'manual';
    }
    if (next && (next === node.id || isNodeDescendant(next, node.id))) return false;
    var old = node.containerId || null;
    node.containerId = next;
    node.sizing = node.sizing || 'auto';
    if (old) fitNodeContainer(nodeByIdSafe(old));
    if (next) {
      fitNodeContainer(nodeByIdSafe(next));
      fitNodeAncestors(next);
    }
    if (old) fitNodeAncestors(old);
    return true;
  }

  // 旧数据一次性按“先到先得”推断容器归属；之后只允许显式拖动/创建改归属
  function ensureOwnership() {
    if (!state || state.ownerReady) return;
    var chart = Charts[type];
    if (type === 'sequence') {
      var groups = state.groups || [];
      groups.forEach(function (g) {
        if (g.parentId === undefined) {
          g.parentId = null;
          var best = null;
          for (var i = 0; i < groups.length; i++) {
            var other = groups[i];
            if (other.id === g.id || other === g || i > groups.indexOf(g)) continue;
            if (g.x1 >= other.x1 - 1 && g.x2 <= other.x2 + 1 && g.y1 >= other.y1 - 1 && g.y2 <= other.y2 + 1) {
              if (!best || (other.x2 - other.x1) * (other.y2 - other.y1) < (best.x2 - best.x1) * (best.y2 - best.y1)) best = other;
            }
          }
          if (best) g.parentId = best.id;
        }
        if (!Array.isArray(g.msgIds)) g.msgIds = [];
      });
    } else if (chart.containerKinds) {
      var containers = state.nodes.filter(function (n) { return isContainerKind(n.kind); });
      state.nodes.forEach(function (n) {
        if (n.containerId !== undefined) return;
        n.containerId = null;
        for (var i = 0; i < state.nodes.length; i++) {
          var c = state.nodes[i];
          if (c.id === n.id || !isContainerKind(c.kind)) continue;
          if (state.nodes.indexOf(c) > state.nodes.indexOf(n)) break;
          var inside = n.x - n.w / 2 >= c.x - c.w / 2 - 1 &&
            n.x + n.w / 2 <= c.x + c.w / 2 + 1 &&
            n.y - n.h / 2 >= c.y - c.h / 2 - 1 &&
            n.y + n.h / 2 <= c.y + c.h / 2 + 1;
          if (inside) { n.containerId = c.id; break; }
        }
      });
    }
    state.ownerReady = true;
  }

  // 普通元素创建时优先寻找不重叠的位置；容器直接使用提交的位置
  // 在 (x, y) 附近找一个不与已有节点重叠的位置。
  // bounds 给定时只在该矩形内搜索，找不到返回 null（调用方自行决定扩边界或放宽范围）。
  function findFreeSpot(x, y, w, h, containerMode, bounds) {
    if (containerMode) return { x: x, y: y };
    var gap = 16;
    var nodes = state.nodes || [];
    var within = function (nx, ny) {
      if (!bounds) return true;
      return nx - w / 2 >= bounds.x1 && nx + w / 2 <= bounds.x2 &&
        ny - h / 2 >= bounds.y1 && ny + h / 2 <= bounds.y2;
    };
    var isFree = function (nx, ny) {
      if (!within(nx, ny)) return false;
      var box = { x: nx - w / 2 - gap, y: ny - h / 2 - gap, w: w + gap * 2, h: h + gap * 2 };
      for (var j = 0; j < nodes.length; j++) {
        var n = nodes[j];
        if (containerMode ? !isContainerNode(n) : isContainerNode(n)) continue;
        if (U.boxesOverlap(box, nodeBox(n))) return false;
      }
      return true;
    };
    if (isFree(x, y)) return { x: x, y: y };
    var step = 20;
    for (var ring = 1; ring <= 40; ring++) {
      for (var ix = -ring; ix <= ring; ix++) {
        for (var iy = -ring; iy <= ring; iy++) {
          if (Math.max(Math.abs(ix), Math.abs(iy)) !== ring) continue;
          var nx = x + ix * step;
          var ny = y + iy * step;
          if (isFree(nx, ny)) return { x: nx, y: ny };
        }
      }
    }
    return bounds ? null : { x: x, y: y };
  }

  // —— 实体/类尺寸变化后的碰撞分离 ——
  // 节点变宽/变高可能盖住相邻图形，这里把与它重叠的普通节点沿重叠量更小的轴向推开。
  // 正在编辑的节点（锚点）尽量保持原位，其余节点让开；按容器分组，避免把子节点推出容器。
  function resolveNodeOverlaps(anchorId) {
    if (!state || !Array.isArray(state.nodes)) return;
    var gap = 12;
    var anchor = null;
    var nodes = state.nodes.filter(function (n) {
      if (isContainerKind(n.kind)) return false;
      if (n.id === anchorId) anchor = n;
      return true;
    });
    if (nodes.length < 2) return;

    function pushApart(a, b, ox, oy) {
      if (ox < oy) {
        var dir = b.x >= a.x ? 1 : -1;
        var half = ox / 2;
        a.x -= dir * half;
        b.x += dir * half;
      } else {
        var dirY = b.y >= a.y ? 1 : -1;
        var halfY = oy / 2;
        a.y -= dirY * halfY;
        b.y += dirY * halfY;
      }
    }
    function pushAway(movable, fixed, ox, oy) {
      if (ox < oy) {
        var dir = movable.x >= fixed.x ? 1 : -1;
        movable.x += dir * ox;
      } else {
        var dirY = movable.y >= fixed.y ? 1 : -1;
        movable.y += dirY * oy;
      }
    }

    // 同容器（或同为游离节点）的普通节点之间才做分离，容器本身交给 fitNodeContainer 管理
    var groups = {};
    nodes.forEach(function (n) {
      var key = n.containerId || '';
      (groups[key] = groups[key] || []).push(n);
    });
    Object.keys(groups).forEach(function (key) {
      var list = groups[key];
      for (var iter = 0; iter < 80; iter++) {
        var changed = false;
        for (var i = 0; i < list.length; i++) {
          for (var j = i + 1; j < list.length; j++) {
            var a = list[i], b = list[j];
            var ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x);
            var oy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y);
            if (ox <= 0 || oy <= 0) continue;
            var aAnch = a === anchor, bAnch = b === anchor;
            if (aAnch && !bAnch) pushAway(b, a, ox, oy);
            else if (bAnch && !aAnch) pushAway(a, b, ox, oy);
            else pushApart(a, b, ox, oy);
            changed = true;
          }
        }
        if (!changed) break;
      }
    });

    // 分离后重新贴合容器（若节点仍在容器内，容器尺寸可能变化）
    var fitted = {};
    nodes.forEach(function (n) {
      if (n.containerId && !fitted[n.containerId]) {
        fitted[n.containerId] = true;
        fitNodeContainer(nodeByIdSafe(n.containerId));
      }
    });
  }

  // 实体/类尺寸变化后的统一处理：先让容器贴合，再做碰撞分离推开重叠节点
  function afterEntityResize(nodeId) {
    var node = nodeByIdSafe(nodeId);
    if (!node) return;
    if (node.containerId) {
      fitNodeContainer(nodeByIdSafe(node.containerId));
      fitNodeAncestors(node.containerId);
    }
    resolveNodeOverlaps(nodeId);
  }

  function freeLaneX(list, target) {
    var gap = 150;
    var base = Math.max(70, Math.round(target));
    for (var step = 0; step <= 60; step++) {
      var cands = step === 0 ? [base] : [base + step * 20, base - step * 20];
      for (var k = 0; k < cands.length; k++) {
        var x = cands[k];
        if (x < 60) continue;
        var clash = list.some(function (q) { return Math.abs(q.x - x) < gap; });
        if (!clash) return Math.round(x);
      }
    }
    return base;
  }

  function addNode(kind, world, opts) {
    opts = opts || {};
    var chart = Charts[type];
    var cfg = chart.nodeKinds[kind];
    if (!cfg) return;
    var count = state.nodes.filter(function (n) { return n.kind === kind; }).length + 1;
    var text = opts.text || I18n.defaultLabel(cfg.defaultText || cfg.label, count);
    var w = cfg.w;
    var h = cfg.h;
    var wantX = world ? world.x : worldCenter().x;
    var wantY = world ? world.y : worldCenter().y;
    if (type === 'usecase' && kind === 'boundary') {
      // 新建系统边界默认避开已有参与者，否则边界把参与者罩住，看起来像参与者被放进了系统里
      var actorsNear = state.nodes.filter(function (n) { return n.kind === 'actor'; });
      var keepOut = 40;
      for (var guard = 0; guard <= actorsNear.length; guard++) {
        var overlap = null;
        for (var ai = 0; ai < actorsNear.length; ai++) {
          var actor = actorsNear[ai];
          if (Math.abs(actor.x - wantX) < (actor.w + w) / 2 + keepOut &&
            Math.abs(actor.y - wantY) < (actor.h + h) / 2 + keepOut) {
            overlap = actor;
            break;
          }
        }
        if (!overlap) break;
        // 与参与者同位置时优先推到右侧，避免边界被顶到画布左侧之外
        var away = wantX < overlap.x ? -1 : 1;
        wantX = overlap.x + away * ((overlap.w + w) / 2 + keepOut);
      }
    }
    var spot = findFreeSpot(wantX, wantY, w, h, isContainerShape(cfg.shape));
    if (chart.modulesRequireContainer && kind === 'module') spot = { x: wantX, y: wantY };
    if (chart.usecaseRequiresBoundary && kind === 'usecase') {
      // 用例必须落在边界内：先在目标边界的可用区域内找空位，避免新用例叠在旧用例上；
      // 边界内确实放不下时退回普通避让，让边界随节点一起扩大
      var ucBoundary = opts.containerId ? nodeByIdSafe(opts.containerId) : null;
      if (!ucBoundary) {
        ucBoundary = state.nodes.filter(function (n) { return n.kind === 'boundary'; }).find(function (b) {
          return nodeContainsPoint(b, wantX, wantY, 0);
        }) || null;
      }
      if (ucBoundary) {
        var ucPad = containerPadding(ucBoundary);
        spot = findFreeSpot(wantX, wantY, w, h, false, {
          x1: ucBoundary.x - ucBoundary.w / 2 + ucPad.l,
          y1: ucBoundary.y - ucBoundary.h / 2 + ucPad.t,
          x2: ucBoundary.x + ucBoundary.w / 2 - ucPad.r,
          y2: ucBoundary.y + ucBoundary.h / 2 - ucPad.b
        });
        if (!spot) spot = findFreeSpot(wantX, wantY, w, h, false);
      } else {
        spot = { x: wantX, y: wantY };
      }
    }
    var freeActor = type === 'usecase' && kind === 'actor';
    if (freeActor) {
      var boundary = state.nodes.filter(function (n) { return n.kind === 'boundary'; }).find(function (b) {
        return spot.x >= b.x - b.w / 2 && spot.x <= b.x + b.w / 2 && spot.y >= b.y - b.h / 2 && spot.y <= b.y + b.h / 2;
      });
      if (boundary) spot = findFreeSpot(boundary.x - boundary.w / 2 - 90, boundary.y, w, h, false);
    }
    var containerId = null;
    if (chart.containerKinds) {
      if (freeActor) containerId = null;
      else if (opts.containerId !== undefined) containerId = opts.containerId || null;
      else containerId = pickContainerTarget(spot.x, spot.y, { id: '__new__', kind: kind, containerId: null, x: spot.x, y: spot.y, w: w, h: h }, false);
    }
    if (type === 'framework' && (kind === 'module' || kind === 'layer') && containerId) {
      var fwTarget = nodeByIdSafe(containerId);
      if (fwTarget && fwTarget.kind === 'layer') fwTarget.sizing = 'manual';
    }
    if ((chart.modulesRequireContainer && kind === 'module') || (chart.usecaseRequiresBoundary && kind === 'usecase')) {
      var targetContainer = containerId ? nodeByIdSafe(containerId) : null;
      var requireKind = chart.usecaseRequiresBoundary && kind === 'usecase' ? 'boundary' : 'layer';
      if (!targetContainer || targetContainer.kind !== requireKind) {
        toast(requireKind === 'boundary' ? '用例必须放在系统边界内' : '模块必须放在层或模块中');
        return;
      }
      if (type === 'usecase' && kind === 'usecase' && targetContainer.kind === 'boundary') targetContainer.sizing = 'manual';
    }

    // 用例图中在边界内新建用例/子边界时，保持原边界选中，不跳到新节点
    var keepBoundarySelection = type === 'usecase' && (kind === 'usecase' || kind === 'boundary') &&
      opts.containerId && sel && sel.kind === 'node' && sel.id === opts.containerId && !multiSel.length;
    var keepParentSelection = keepBoundarySelection ||
      (type === 'framework' && (kind === 'module' || kind === 'layer') && opts.containerId && sel && sel.kind === 'node' && sel.id === opts.containerId && !multiSel.length);
    pushUndo();
    var node = {
      id: U.uid('n'),
      kind: kind,
      x: U.snap(spot.x, 2),
      y: U.snap(spot.y, 2),
      w: w,
      h: h,
      text: text
    };
    Render.fitNode(node, cfg);
    if (chart.containerKinds) node.containerId = containerId;
    state.nodes.push(node);
    if (node.containerId) {
      fitNodeContainer(nodeByIdSafe(node.containerId));
      fitNodeAncestors(node.containerId);
    }

    if (opts.parentId) {
      var parent = state.nodes.find(function (n) { return n.id === opts.parentId; });
      if (parent) {
        var edgeKind = chart.defaultEdge ? chart.defaultEdge(parent, node) : Object.keys(chart.edgeKinds)[0];
        state.edges.push({
          id: U.uid('e'),
          from: parent.id,
          to: node.id,
          kind: edgeKind,
          text: ''
        });
      }
    }

    if (!keepParentSelection) sel = { kind: 'node', id: node.id };
    renderAll();
    saveState();
    toast(I18n.t('已新建「%s」', I18n.t(cfg.label || kind)));
  }

  function addParticipant(world) {
    if (type !== 'sequence') return;
    pushUndo();
    var list = state.participants;
    var target;
    if (world && isFinite(world.x)) {
      target = world.x;
    } else {
      var maxX = 0;
      list.forEach(function (p) { maxX = Math.max(maxX, p.x); });
      target = list.length ? maxX + 210 : 176;
    }
    var p = {
      id: U.uid('p'),
      name: I18n.defaultLabel('参与者', list.length + 1),
      x: freeLaneX(list, target)
    };
    list.push(p);
    list.sort(function (a, b) { return a.x - b.x; });
    sel = { kind: 'participant', id: p.id };
    renderAll();
    saveState();
    toast('已新建参与者');
  }

  function collectDescendants(rootId) {
    var set = new Set([rootId]);
    var changed = true;
    var guard = 0;
    while (changed && guard < 50) {
      guard++;
      changed = false;
      state.edges.forEach(function (e) {
        if (set.has(e.from) && !set.has(e.to)) {
          set.add(e.to);
          changed = true;
        }
      });
    }
    return set;
  }

  function collectNodeTree(rootId) {
    var set = new Set([rootId]);
    var changed = true;
    var guard = 0;
    while (changed && guard < 100) {
      guard++;
      changed = false;
      state.nodes.forEach(function (n) {
        if (n.containerId && set.has(n.containerId) && !set.has(n.id)) {
          set.add(n.id);
          changed = true;
        }
      });
    }
    return set;
  }

    // 删除容器时是否连同子树一起删除：框架图的层、用例图的系统边界，以及流程图/状态机/ER/类图的容器
  function nodeDeletesSubtree(node) {
    if (!node) return false;
    if ((type === 'framework' && node.kind === 'layer') || (type === 'usecase' && node.kind === 'boundary')) return true;
    if (['flowchart', 'state', 'er', 'class'].indexOf(type) >= 0) {
      var kinds = Charts[type].containerKinds;
      return !!(kinds && kinds[node.kind]);
    }
    return false;
  }

  function deleteObject(kind, id) {
    if (!state) return;
    if (!selectionExists({ kind: kind, id: id })) return;
    pushUndo();
    if (type === 'sequence') {
      S.remove(state, kind, id);
    } else if (kind === 'node') {
      var node = nodeByIdSafe(id);
      if (nodeDeletesSubtree(node)) {
        var treeIds = collectNodeTree(node.id);
        state.nodes = state.nodes.filter(function (n) { return !treeIds.has(n.id); });
        state.edges = state.edges.filter(function (e) { return !treeIds.has(e.from) && !treeIds.has(e.to); });
        if (node.containerId) { fitNodeContainer(nodeByIdSafe(node.containerId)); fitNodeAncestors(node.containerId); }
        if (sel && sel.id === id) sel = null;
        renderAll();
        saveState();
        toast('已删除');
        return;
      }
      var promoteTo = node && node.containerId ? node.containerId : null;
      if (node && isContainerKind(node.kind)) {
        state.nodes.forEach(function (n) { if (n.containerId === node.id) n.containerId = promoteTo; });
      }
      var ids = type === 'hierarchy' ? collectDescendants(id) : new Set([id]);
      state.nodes = state.nodes.filter(function (n) { return !ids.has(n.id); });
      state.edges = state.edges.filter(function (e) { return !ids.has(e.from) && !ids.has(e.to); });
      if (promoteTo) { fitNodeContainer(nodeByIdSafe(promoteTo)); fitNodeAncestors(promoteTo); }
      if (node && node.containerId) { fitNodeContainer(nodeByIdSafe(node.containerId)); fitNodeAncestors(node.containerId); }
    } else if (kind === 'edge') {
      state.edges = state.edges.filter(function (e) { return e.id !== id; });
    }
    if (sel && sel.id === id) sel = null;
    renderAll();
    saveState();
    toast('已删除');
  }

  function deleteSelection() {
    if (!sel && !multiSel.length) return;
    if (multiSel.length) {
      pushUndo();
      multiSel.forEach(function (item) {
        if (type === 'sequence') {
          S.remove(state, item.kind, item.id);
          return;
        }
        if (item.kind === 'edge') {
          state.edges = state.edges.filter(function (e) { return e.id !== item.id; });
          return;
        }
        if (item.kind !== 'node') return;
        var node = nodeByIdSafe(item.id);
        if (!node) return;
        if (nodeDeletesSubtree(node)) {
          var treeIds = collectNodeTree(node.id);
          state.nodes = state.nodes.filter(function (n) { return !treeIds.has(n.id); });
          state.edges = state.edges.filter(function (e) { return !treeIds.has(e.from) && !treeIds.has(e.to); });
          if (node.containerId) { fitNodeContainer(nodeByIdSafe(node.containerId)); fitNodeAncestors(node.containerId); }
          return;
        }
        var promoteTo = node.containerId || null;
        if (isContainerKind(node.kind)) {
          state.nodes.forEach(function (n) { if (n.containerId === node.id) n.containerId = promoteTo; });
        }
        var ids = type === 'hierarchy' ? collectDescendants(node.id) : new Set([node.id]);
        state.nodes = state.nodes.filter(function (n) { return !ids.has(n.id); });
        state.edges = state.edges.filter(function (e) { return !ids.has(e.from) && !ids.has(e.to); });
        if (promoteTo) { fitNodeContainer(nodeByIdSafe(promoteTo)); fitNodeAncestors(promoteTo); }
      });
        sel = null;
      multiSel = [];
      renderAll();
      saveState();
      toast('已删除');
      return;
    }
    deleteObject(sel.kind, sel.id);
  }

  /* ---------------- editing text ---------------- */

  function openQuickEdit(hit, clientX, clientY) {
    if (type === 'sequence' && hit.kind === 'group') {
      setTimeout(function () { editObject('block', hit.id); }, 0);
      return;
    }
    if (hit.kind === 'cell') {
      setTimeout(function () { editObject('cell', hit.id, hit.cell); }, 0);
      return;
    }
    setTimeout(function () {
      editObject(hit.kind === 'selfmsg' ? 'message' : hit.kind, hit.id);
    }, 0);
  }

  function editorTextRect(kind, id) {
    var key = kind === 'selfmsg' ? 'message' : kind;
    var selector = null;
    if (key === 'node' || key === 'edge' || key === 'participant' || key === 'message' || key === 'note') {
      selector = '[data-hit="' + key + '"][data-id="' + id + '"]';
    } else if (key === 'block' || key === 'divider') {
      selector = '[data-hit="block"][data-id="' + id + '"]';
    }
    var el = selector ? refs.svg.querySelector(selector) : null;
    if (!el) return null;
    var texts = el.tagName.toLowerCase() === 'text' ? [el] : Array.prototype.slice.call(el.querySelectorAll('text'));
    if (!texts.length) return null;
    var left = Infinity;
    var top = Infinity;
    var right = -Infinity;
    var bottom = -Infinity;
    var fontSize = 0;
    texts.forEach(function (t) {
      var r = t.getBoundingClientRect();
      if (r.width <= 0 && r.height <= 0) return;
      left = Math.min(left, r.left);
      top = Math.min(top, r.top);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
      fontSize = Math.max(fontSize, parseFloat(getComputedStyle(t).fontSize) || 0);
    });
    if (!isFinite(left) || !isFinite(top)) return null;
    return { left: left, top: top, width: right - left, height: bottom - top, fontSize: fontSize };
  }

  function cellTextRect(nodeId, cellId) {
    var selector = '[data-hit="cell"][data-id="' + nodeId + '"][data-cell="' + cellId + '"]';
    var el = refs.svg.querySelector(selector);
    if (!el) return null;
    var t = el.querySelector('text');
    if (!t) return null;
    var r = t.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) return null;
    return {
      left: r.left, top: r.top, width: r.width, height: r.height,
      fontSize: parseFloat(getComputedStyle(t).fontSize) || 12.5
    };
  }

  function cellBox(node, cellId) {
    var chart = Charts[type];
    var cfg = chart.nodeKinds[node.kind] || {};
    var shape = node.shape || cfg.shape;
    var layout = null;
    if (shape === 'entityCard') layout = Render.entityLayout(node);
    else if (shape === 'umlClass') layout = Render.classLayout(node);
    if (layout) {
      for (var i = 0; i < layout.cells.length; i++) {
        if (layout.cells[i].id === cellId) {
          var c = layout.cells[i];
          return { x: c.x, y: c.y, w: c.w, h: c.h };
        }
      }
    }
    return Render.bboxOf(node);
  }

  function editCellObject(nodeId, cellId) {
    var node = Render.nodeById(state, nodeId);
    if (!node) return;
    var chart = Charts[type];
    var cfg = chart.nodeKinds[node.kind];
    if (!cfg) return;
    var shape = node.shape || cfg.shape;
    var value = '';
    var apply = null;
    var editorOpts = null;
    if (shape === 'entityCard') {
      if (cellId === 'name') {
        value = node.text || '';
        apply = function (v) { node.text = v; };
      } else {
        var fm = cellId.match(/^field:(\d+):(type|name|keys|comment)$/);
        if (!fm) return;
        var fi = parseInt(fm[1], 10);
        var field = (node.fields || [])[fi];
        if (!field) return;
        var prop = fm[2];
        if (prop === 'type') {
          value = (field.type || '') + (field.optional ? '?' : '');
          apply = function (v) {
            var optional = /\?\s*$/.test(v);
            field.type = v.replace(/\?\s*$/, '');
            field.optional = optional;
          };
        } else if (prop === 'name') {
          value = field.name || '';
          apply = function (v) { field.name = v; };
        } else if (prop === 'keys') {
          value = Array.isArray(field.keys) ? field.keys.join(', ') : (field.keys || '');
          apply = function (v) {
            field.keys = String(v).split(/[,\s]+/).map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean);
          };
        } else {
          value = field.comment || '';
          apply = function (v) { field.comment = v; };
        }
      }
    } else if (shape === 'umlClass') {
      if (cellId === 'name') {
        value = node.text || '';
        apply = function (v) { node.text = v; };
      } else if (cellId === 'annotation') {
        value = node.annotation ? '<<' + node.annotation + '>>' : '';
        apply = function (v) {
          var m = String(v).trim().replace(/^<<\s*/, '').replace(/\s*>>$/, '').replace(/[«»]/g, '').trim();
          if (m) node.annotation = m;
          else delete node.annotation;
        };
      } else {
        var mm = cellId.match(/^(attr|method):(\d+):(scope|name|type|params|returnType)$/);
        if (!mm) return;
        var isMethod = mm[1] === 'method';
        var list = isMethod ? node.methods : node.attributes;
        if (!Array.isArray(list)) return;
        var mi = parseInt(mm[2], 10);
        if (mi < 0 || mi >= list.length) return;
        var part = mm[3];
        var member = Render.classMember.parse(list[mi]);
        member.method = isMethod;
        if (part === 'scope') {
          editorOpts = { mode: 'select', options: Render.classMember.scopes };
          value = member.scope;
        } else if (part === 'name') {
          editorOpts = { mode: 'text' };
          value = member.name;
        } else if (part === 'type') {
          editorOpts = { mode: 'suggest', suggestions: Render.classMember.valueTypes };
          value = member.type;
        } else if (part === 'params') {
          editorOpts = { mode: 'tags', suggestions: Render.classMember.valueTypes };
          value = member.params;
        } else {
          editorOpts = { mode: 'suggest', suggestions: Render.classMember.types };
          value = member.returnType;
        }
        apply = (function (arr, idx, mem, p) {
          return function (v) {
            if (p === 'scope') mem.scope = v;
            else if (p === 'name') mem.name = v;
            else if (p === 'type') mem.type = v;
            else if (p === 'params') mem.params = v;
            else if (p === 'returnType') mem.returnType = v;
            arr[idx] = Render.classMember.serialize(mem);
          };
        })(list, mi, member, part);
      }
    }
    if (!apply) return;
    openEditor({
      id: node.id,
      editCell: cellId,
      screenRect: cellTextRect(node.id, cellId),
      box: cellBox(node, cellId),
      mode: editorOpts ? editorOpts.mode : null,
      options: editorOpts ? editorOpts.options : null,
      suggestions: editorOpts ? editorOpts.suggestions : null,
      value: value,
      align: 'center',
      apply: function (v) {
        apply(v);
        Render.fitNode(node, cfg);
        if (node.containerId) {
          fitNodeContainer(nodeByIdSafe(node.containerId));
          fitNodeAncestors(node.containerId);
        }
      }
    });
  }

  // —— ER 字段 / 类图属性与方法：针对单个单元格的插入与删除 ——
  function insertField(nodeId, at) {
    mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === nodeId; });
      if (!n) return;
      if (!Array.isArray(n.fields)) n.fields = [];
      at = Math.max(0, Math.min(at, n.fields.length));
      n.fields.splice(at, 0, { type: 'string', name: 'field', keys: [], comment: '' });
      Render.fitNode(n, Charts[type].nodeKinds[n.kind]);
      afterEntityResize(nodeId);
    });
    toast('已插入字段');
  }

  function removeField(nodeId, i) {
    mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === nodeId; });
      if (!n || !Array.isArray(n.fields) || !n.fields[i]) return;
      n.fields.splice(i, 1);
      Render.fitNode(n, Charts[type].nodeKinds[n.kind]);
      afterEntityResize(nodeId);
    });
    toast('已删除字段');
  }

  function insertMember(nodeId, list, at) {
    mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === nodeId; });
      if (!n) return;
      if (!Array.isArray(n[list])) n[list] = [];
      at = Math.max(0, Math.min(at, n[list].length));
      n[list].splice(at, 0, list === 'attributes' ? '- field: string' : '+ method(): void');
      Render.fitNode(n, Charts[type].nodeKinds[n.kind]);
      afterEntityResize(nodeId);
    });
    toast(list === 'attributes' ? '已插入属性' : '已插入方法');
  }

  function removeMember(nodeId, list, i) {
    mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === nodeId; });
      if (!n || !Array.isArray(n[list]) || !n[list][i]) return;
      n[list].splice(i, 1);
      Render.fitNode(n, Charts[type].nodeKinds[n.kind]);
      afterEntityResize(nodeId);
    });
    toast(list === 'attributes' ? '已删除属性' : '已删除方法');
  }

  function moveField(nodeId, i, delta) {
    mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === nodeId; });
      if (!n || !Array.isArray(n.fields)) return;
      var j = i + delta;
      if (j < 0 || j >= n.fields.length) return;
      var tmp = n.fields[i];
      n.fields[i] = n.fields[j];
      n.fields[j] = tmp;
    });
  }

  function moveMember(nodeId, list, i, delta) {
    mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === nodeId; });
      if (!n || !Array.isArray(n[list])) return;
      var j = i + delta;
      if (j < 0 || j >= n[list].length) return;
      var tmp = n[list][i];
      n[list][i] = n[list][j];
      n[list][j] = tmp;
    });
  }

  // 点击活动行右侧 ▲▼ 按钮时移动该行，并让高亮跟随移动后的行
  function moveRowByHit(hit) {
    if (hit.disabled === '1') return;   // 顶部/底部越界方向按钮置灰禁用，不响应
    var node = Render.nodeById(state, hit.id);
    if (!node) return;
    var dir = parseInt(hit.dir, 10) || 0;
    var m = /^(field|attr|method):(\d+)$/.exec(hit.row);
    if (!m) return;
    var kind = m[1];
    var idx = parseInt(m[2], 10);
    var listName = kind === 'field' ? 'fields' : kind === 'attr' ? 'attributes' : 'methods';
    var list = node[listName];
    if (!Array.isArray(list)) return;
    var j = idx + dir;
    if (j < 0 || j >= list.length) return;
    mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === node.id; });
      if (!n || !Array.isArray(n[listName])) return;
      var tmp = n[listName][idx];
      n[listName][idx] = n[listName][j];
      n[listName][j] = tmp;
    });
    if (activeRow) {
      var subKey = (activeRow.cellId || '').replace(/^(field|attr|method):\d+:/, '');
      setActiveRow({ nodeId: node.id, rowKey: kind + ':' + j, cellId: kind + ':' + j + ':' + subKey });
    }
  }

  function cellRowActions(node, cellId) {
    var fm = cellId.match(/^field:(\d+):(type|name|keys|comment)$/);
    if (fm) {
      var i = parseInt(fm[1], 10);
      var total = (node.fields || []).length;
      return [
        { label: '上移此字段', disabled: i <= 0, action: function () { moveField(node.id, i, -1); } },
        { label: '下移此字段', disabled: i >= total - 1, action: function () { moveField(node.id, i, 1); } },
        { sep: true },
        { label: '在上方插入字段', action: function () { insertField(node.id, i); } },
        { label: '在下方插入字段', action: function () { insertField(node.id, i + 1); } },
        { label: '删除此字段', danger: true, action: function () { removeField(node.id, i); } }
      ];
    }
    var am = cellId.match(/^(attr|method):(\d+):(scope|name|type|params|returnType)$/);
    if (am) {
      var list = am[1] === 'attr' ? 'attributes' : 'methods';
      var i2 = parseInt(am[2], 10);
      var label = am[1] === 'attr' ? '属性' : '方法';
      var total2 = (node[list] || []).length;
      return [
        { label: '上移此' + label, disabled: i2 <= 0, action: function () { moveMember(node.id, list, i2, -1); } },
        { label: '下移此' + label, disabled: i2 >= total2 - 1, action: function () { moveMember(node.id, list, i2, 1); } },
        { sep: true },
        { label: '在上方插入' + label, action: function () { insertMember(node.id, list, i2); } },
        { label: '在下方插入' + label, action: function () { insertMember(node.id, list, i2 + 1); } },
        { label: '删除此' + label, danger: true, action: function () { removeMember(node.id, list, i2); } }
      ];
    }
    return [];
  }

  function editObject(kind, id, cell) {
    if (!state) return;
    if (type === 'sequence') {
      var ed = S.editor(state, kind, id);
      if (ed) {
        ed.id = id;
        ed.screenRect = editorTextRect(kind, id);
        openEditor(ed);
      }
      return;
    }
    if (kind === 'cell') {
      editCellObject(id, cell);
      return;
    }
    if (kind === 'node') {
      var node = Render.nodeById(state, id);
      if (!node) return;
      var cfg = Charts[type].nodeKinds[node.kind];
      var box = Render.bboxOf(node);
      var titleShape = cfg && (cfg.shape === 'boundary' || cfg.shape === 'layer');
      if (titleShape) {
        box = { x: box.x + 10, y: box.y + 6, w: Math.min(280, box.w - 20), h: 28 };
      }
      openEditor({
        id: node.id,
        screenRect: editorTextRect('node', node.id),
        box: box,
        align: titleShape ? 'left' : 'center',
        text: node.text,
        apply: function (value) {
          node.text = value;
          Render.fitNode(node, cfg);
          if (type === 'class' && node.kind === 'class') {
            /* 类名变动会重新计算尺寸，容器随后贴合 */
          }
          if (node.containerId) {
            fitNodeContainer(nodeByIdSafe(node.containerId));
            fitNodeAncestors(node.containerId);
          }
        }
      });
      return;
    }
    if (kind === 'edge') {
      var edge = state.edges.find(function (x) { return x.id === id; });
      if (!edge) return;
      var pos = Render.getLabelPos(id);
      if (!pos) {
        var geom = Render.edgeGeom(Charts[type], state, edge);
        pos = geom ? geom.label : { x: worldCenter().x, y: worldCenter().y };
      }
      openEditor({
        id: edge.id,
        screenRect: editorTextRect('edge', edge.id),
        box: { x: pos.x - 100, y: pos.y - 14, w: 200, h: 28 },
        text: edge.text,
        apply: function (value) {
          edge.text = value;
        }
      });
    }
  }

  function editSelected() {
    if (!sel) return;
    editObject(sel.kind, sel.id);
  }

  // —— 自定义下拉面板：替代原生 select / datalist ——
  // 原生下拉在系统偏好为暗色时，即便页面声明 color-scheme: light 也可能渲染成黑色，
  // 故改用受主题变量控制的 HTML 面板，保证明暗主题下颜色一致、可控。
  var suggestState = null;   // { pop, items, activeIdx, onPick, setActive, pickItem }

  function closeSuggest() {
    if (!suggestState) return;
    if (suggestState.pop && suggestState.pop.parentNode) suggestState.pop.parentNode.removeChild(suggestState.pop);
    suggestState = null;
  }

  function openSuggest(anchor, entries, cfg) {
    cfg = cfg || {};
    closeSuggest();
    var st = { pop: null, items: [], activeIdx: -1, onPick: cfg.onPick };
    var pop = document.createElement('div');
    pop.className = 'suggest-pop';
    st.pop = pop;

    st.setActive = function (i) {
      if (st.activeIdx >= 0 && st.items[st.activeIdx]) st.items[st.activeIdx].classList.remove('is-active');
      st.activeIdx = i;
      if (st.activeIdx >= 0 && st.items[st.activeIdx]) {
        st.items[st.activeIdx].classList.add('is-active');
        st.items[st.activeIdx].scrollIntoView({ block: 'nearest' });
      }
    };
    st.pickItem = function (item) {
      var val = item.getAttribute('data-value');
      closeSuggest();
      if (st.onPick) st.onPick(val, item.textContent);
    };

    (entries || []).forEach(function (o) {
      var val = (o && o.value != null) ? String(o.value) : String(o);
      var label = (o && o.label != null) ? String(o.label) : val;
      var item = document.createElement('div');
      item.className = 'suggest-item' + (val === String(cfg.current) ? ' is-selected' : '');
      item.textContent = label;
      item.setAttribute('data-value', val);
      item.addEventListener('pointerdown', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
      item.addEventListener('click', function () { st.pickItem(item); });
      pop.appendChild(item);
      st.items.push(item);
    });

    refs.editorLayer.appendChild(pop);

    var layerH = refs.editorLayer.offsetHeight || 0;
    var ax = anchor.offsetLeft, ay = anchor.offsetTop, ah = anchor.offsetHeight, aw = anchor.offsetWidth;
    pop.style.minWidth = Math.max(aw, 140) + 'px';
    pop.style.left = ax + 'px';
    var belowTop = ay + ah + 4;
    var estH = Math.min(st.items.length * 30 + 8, 260);
    if (belowTop + estH > layerH && ay - estH > 4) {
      pop.style.top = (ay - 4) + 'px';
      pop.style.transform = 'translateY(-100%)';
    } else {
      pop.style.top = belowTop + 'px';
      pop.style.transform = '';
    }

    var curIdx = -1;
    if (cfg.current != null) {
      (entries || []).forEach(function (o, i) {
        var val = (o && o.value != null) ? String(o.value) : String(o);
        if (val === String(cfg.current)) curIdx = i;
      });
    }
    st.setActive(curIdx);
    suggestState = st;
    return pop;
  }

  function handleSuggestKey(ev) {
    if (!suggestState) return false;
    var st = suggestState;
    if (ev.key === 'Escape') { ev.preventDefault(); closeSuggest(); return true; }
    if (!st.items.length) return false;
    if (ev.key === 'ArrowDown') { ev.preventDefault(); st.setActive((st.activeIdx + 1) % st.items.length); return true; }
    if (ev.key === 'ArrowUp') { ev.preventDefault(); st.setActive((st.activeIdx - 1 + st.items.length) % st.items.length); return true; }
    if (ev.key === 'Enter') {
      if (st.activeIdx >= 0 && st.items[st.activeIdx]) { ev.preventDefault(); st.pickItem(st.items[st.activeIdx]); return true; }
    }
    return false;
  }

  function openEditor(opts) {
    if (!opts) return;
    commitEditor();
    var mode = opts.mode || 'text';
    var initialValue = opts.value != null ? opts.value : opts.text;
    var el, focusEl, pickTag = null;

    function makeTagChip(text) {
      var chip = document.createElement('span');
      chip.className = 'tag-chip';
      var label = document.createElement('span');
      label.className = 'tag-label';
      label.textContent = text;
      chip.appendChild(label);
      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'tag-x';
      x.textContent = '×';
      x.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); ev.preventDefault(); });
      x.addEventListener('click', function () {
        chip.remove();
        if (focusEl && focusEl.focus) focusEl.focus();
      });
      chip.appendChild(x);
      return chip;
    }

    if (mode === 'select') {
      el = document.createElement('div');
      el.className = 'text-editor select-editor';
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'combobox');
      var selLabel = document.createElement('span');
      selLabel.className = 'select-value';
      var curOpt = (opts.options || []).filter(function (o) { return o.value === initialValue; })[0];
      selLabel.textContent = curOpt ? (curOpt.label != null ? curOpt.label : curOpt.value) : (initialValue == null ? '' : String(initialValue));
      el.appendChild(selLabel);
      el.setAttribute('data-value', initialValue == null ? '' : String(initialValue));
      focusEl = el;
    } else if (mode === 'tags') {
      el = document.createElement('div');
      el.className = 'text-editor tag-editor';
      var tags = Array.isArray(initialValue) ? initialValue : [];
      tags.forEach(function (t) { if (t) el.appendChild(makeTagChip(String(t))); });
      var tagInput = document.createElement('input');
      tagInput.type = 'text';
      tagInput.className = 'tag-input';
      tagInput.spellcheck = false;
      tagInput.placeholder = '输入或选择类型，可添加多个';
      el.appendChild(tagInput);
      focusEl = tagInput;
      pickTag = function (val) {
        el.insertBefore(makeTagChip(String(val)), tagInput);
        tagInput.value = '';
        tagInput.focus();
        openSuggest(el, opts.suggestions || [], { current: '', onPick: pickTag });
      };
      tagInput.addEventListener('keydown', function (ev) {
        ev.stopPropagation();
        if (handleSuggestKey(ev)) return;
        if (ev.key === 'Enter') {
          ev.preventDefault();
          var v = tagInput.value.trim();
          if (v) { el.insertBefore(makeTagChip(v), tagInput); tagInput.value = ''; }
        } else if (ev.key === 'Backspace' && !tagInput.value) {
          var last = tagInput.previousElementSibling;
          if (last && last.classList.contains('tag-chip')) last.remove();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          cancelEditorSilently();
          renderAll();
        } else if (ev.key === 'ArrowDown' && !suggestState) {
          ev.preventDefault();
          openSuggest(el, opts.suggestions || [], { current: '', onPick: pickTag });
        }
      });
      // 输入完整建议词自动成 chip；否则按输入过滤建议
      tagInput.addEventListener('input', function () {
        var v = tagInput.value.trim();
        if (v && (opts.suggestions || []).indexOf(v) >= 0) {
          el.insertBefore(makeTagChip(v), tagInput);
          tagInput.value = '';
          closeSuggest();
          return;
        }
        var filtered = (opts.suggestions || []).filter(function (s) { return s.indexOf(v) >= 0; });
        closeSuggest();
        openSuggest(el, filtered, { current: '', onPick: pickTag });
      });
    } else {
      el = document.createElement('input');
      el.type = 'text';
      el.className = 'text-editor';
      el.value = initialValue == null ? '' : initialValue;
      el.spellcheck = false;
      focusEl = el;
    }

    var k = state.view.k;
    var boxW;
    var left;
    var top;
    if (opts.screenRect) {
      // 编辑框以原文本中心为中心，文字居中，保证与画布上的文字位置对齐
      var wrapRect = refs.wrap.getBoundingClientRect();
      var minBoxW = mode === 'tags' ? 240 : 110;
      var maxBoxW = mode === 'tags' ? 460 : 360;
      boxW = Math.min(maxBoxW, Math.max(minBoxW, opts.screenRect.width + 44));
      var scx = opts.screenRect.left - wrapRect.left + opts.screenRect.width / 2;
      var scy = opts.screenRect.top - wrapRect.top + opts.screenRect.height / 2;
      left = scx - boxW / 2;
      top = scy - 15;
      el.style.fontSize = (opts.screenRect.fontSize || 14) + 'px';
    } else {
      var minBoxW2 = mode === 'tags' ? 240 : 96;
      var maxBoxW2 = mode === 'tags' ? 460 : 320;
      boxW = Math.min(Math.max(minBoxW2, (opts.box.w || 160) * k), maxBoxW2);
      var cx = state.view.x + (opts.box.x + opts.box.w / 2) * k;
      var cy = state.view.y + (opts.box.y + opts.box.h / 2) * k;
      left = cx - boxW / 2;
      if (opts.align === 'left') left = state.view.x + opts.box.x * k;
      else if (opts.align === 'right') left = state.view.x + (opts.box.x + opts.box.w) * k - boxW;
      top = cy - 15;
      el.style.fontSize = '14px';
    }
    el.style.width = boxW + 'px';
    el.style.left = Math.max(4, left) + 'px';
    el.style.top = Math.max(4, top) + 'px';

    refs.editorLayer.appendChild(el);
    editing = { el: el, opts: opts, mode: mode };
    renderAll();
    focusEl.focus();
    if (focusEl.select) focusEl.select();

    if (mode === 'select') {
      var openSelect = function () {
        openSuggest(el, opts.options, {
          current: el.getAttribute('data-value'),
          onPick: function (val, label) {
            el.setAttribute('data-value', val);
            el.querySelector('.select-value').textContent = label;
            commitEditor();
          }
        });
      };
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (suggestState) { closeSuggest(); return; }
        openSelect();
      });
      el.addEventListener('keydown', function (ev) {
        ev.stopPropagation();
        if (handleSuggestKey(ev)) return;
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
          ev.preventDefault();
          if (!suggestState) openSelect();
        }
      });
      el.addEventListener('blur', function () { commitEditor(); });
    } else if (mode === 'tags') {
      el.addEventListener('focusout', function (ev) {
        if (el.contains(ev.relatedTarget)) return;
        setTimeout(function () { if (editing) commitEditor(); }, 0);
      });
      tagInput.addEventListener('focus', function () {
        if (suggestState) return;
        openSuggest(el, opts.suggestions || [], { current: '', onPick: pickTag });
      });
      tagInput.addEventListener('click', function () {
        if (suggestState) return;
        openSuggest(el, opts.suggestions || [], { current: '', onPick: pickTag });
      });
    } else if (mode === 'suggest') {
      el.addEventListener('keydown', function (ev) {
        ev.stopPropagation();
        if (handleSuggestKey(ev)) return;
        if (ev.key === 'Enter') { ev.preventDefault(); commitEditor(); }
        else if (ev.key === 'Escape') { ev.preventDefault(); cancelEditorSilently(); renderAll(); }
      });
      el.addEventListener('blur', function () { commitEditor(); });
      el.addEventListener('focus', function () {
        if (suggestState) return;
        openSuggest(el, opts.suggestions || [], { current: el.value, onPick: function (val) { el.value = val; commitEditor(); } });
      });
      el.addEventListener('click', function () {
        if (suggestState) return;
        openSuggest(el, opts.suggestions || [], { current: el.value, onPick: function (val) { el.value = val; commitEditor(); } });
      });
      el.addEventListener('input', function () {
        var filtered = (opts.suggestions || []).filter(function (s) { return s.indexOf(el.value) >= 0; });
        closeSuggest();
        openSuggest(el, filtered, { current: el.value, onPick: function (val) { el.value = val; commitEditor(); } });
      });
    } else {
      el.addEventListener('keydown', function (ev) {
        ev.stopPropagation();
        if (ev.key === 'Enter') { ev.preventDefault(); commitEditor(); }
        else if (ev.key === 'Escape') { ev.preventDefault(); cancelEditorSilently(); renderAll(); }
      });
      el.addEventListener('blur', function () { commitEditor(); });
    }
  }

  function commitEditor() {
    if (!editing) return;
    var ed = editing;
    editing = null;
    closeSuggest();
    var oldValue = ed.opts.value != null ? ed.opts.value : ed.opts.text;
    var value;
    var changed;
    if (ed.mode === 'tags') {
      value = Array.prototype.map.call(ed.el.querySelectorAll('.tag-label'), function (s) { return s.textContent; });
      changed = JSON.stringify(value) !== JSON.stringify(Array.isArray(oldValue) ? oldValue : []);
    } else if (ed.mode === 'select') {
      value = ed.el.getAttribute('data-value') || '';
      changed = value !== (oldValue == null ? '' : oldValue);
    } else {
      value = ed.el.value.replace(/\s+$/g, '').replace(/^\s+/g, '');
      changed = value !== (oldValue == null ? '' : oldValue);
    }
    if (ed.el.parentNode) ed.el.parentNode.removeChild(ed.el);
    if (changed) {
      pushUndo();
      ed.opts.apply(value);
      saveState();
      // 实体/类尺寸变化后做碰撞分离，避免盖住相邻图形
      var editedNode = Render.nodeById(state, ed.opts.id);
      if (editedNode) {
        var ecfg = Charts[type] && Charts[type].nodeKinds[editedNode.kind];
        var eshape = editedNode.shape || (ecfg && ecfg.shape);
        if (eshape === 'entityCard' || eshape === 'umlClass') resolveNodeOverlaps(editedNode.id);
      }
    }
    renderAll();
  }

  function cancelEditorSilently() {
    if (!editing) return;
    var ed = editing;
    editing = null;
    closeSuggest();
    if (ed.el.parentNode) ed.el.parentNode.removeChild(ed.el);
  }

  /* ---------------- drags ---------------- */

  function clearActiveDrag() {
    drag = null;
    if (activeDragCleanup) { activeDragCleanup(); activeDragCleanup = null; }
  }

  function startDrag(handlers) {
    // 同一时刻只允许存在一组拖动监听器：新拖动开始前先清理上一个，
    // 避免 beginPan 中途切换 beginMarquee 等场景残留旧监听器，导致框选框卡住不消失。
    if (activeDragCleanup) activeDragCleanup();
    drag = handlers;
    var move = function (ev) {
      if (!drag) return;
      handlers.onMove && handlers.onMove(toWorld(ev), ev);
    };
    var up = function (ev) {
      if (!drag) return;
      var current = drag;
      drag = null;
      cleanup();
      document.body.classList.remove('is-panning');
      current.onUp && current.onUp(toWorld(ev), ev);
    };
    var onBlur = function () {
      if (!drag) return;
      drag = null;
      cleanup();
      document.body.classList.remove('is-panning');
      preview = null;
      renderAll();
    };
    function cleanup() {
      activeDragCleanup = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('blur', onBlur);
    }
    activeDragCleanup = cleanup;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', onBlur);
  }

  function beginPan(e) {
    var start = { x: e.clientX, y: e.clientY, vx: state.view.x, vy: state.view.y };
    var startWorld = toWorld(e);
    var switched = false;
    document.body.classList.add('is-panning');
    startDrag({
      onMove: function (w, ev) {
        if (!switched && (ev.ctrlKey || ev.metaKey) && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 3) {
          switched = true;
          state.view.x = start.vx;
          state.view.y = start.vy;
          applyView();
          document.body.classList.remove('is-panning');
          beginMarquee(e, startWorld, true);
          return;
        }
        if (switched) return;
        state.view.x = start.vx + ev.clientX - start.x;
        state.view.y = start.vy + ev.clientY - start.y;
        applyView();
      },
      onUp: function () {
        document.body.classList.remove('is-panning');
        if (!switched && (state.view.x !== start.vx || state.view.y !== start.vy)) saveViewState();
      }
    });
  }

  function selectionFromHit(hit) {
    if (!hit) return null;
    if (hit.kind === 'lifeline' || hit.kind === 'participant') return { kind: 'participant', id: hit.id };
    if (hit.kind === 'message' || hit.kind === 'selfmsg') return { kind: 'message', id: hit.id };
    if (hit.kind === 'group') return { kind: 'group', id: hit.id };
    if (hit.kind === 'block') return { kind: 'group', id: hit.side || hit.id };
    if (hit.kind === 'divider') return { kind: 'divider', id: hit.id, groupId: hit.side };
    if (hit.kind === 'note') return { kind: 'note', id: hit.id };
    if (hit.kind === 'rect-bg') return { kind: 'rect', id: hit.id };
    if (hit.kind === 'node' || hit.kind === 'edge') return { kind: hit.kind, id: hit.id };
    if (hit.kind === 'cell') return { kind: 'node', id: hit.id };
    return null;
  }

  function toggleMultiSelection(item) {
    if (!item) return;
    if (!multiSel.length && sel) multiSel = [sel];
    var index = -1;
    for (var i = 0; i < multiSel.length; i++) {
      if (multiSel[i].kind === item.kind && multiSel[i].id === item.id) { index = i; break; }
    }
    if (index >= 0) multiSel.splice(index, 1);
    else multiSel.push(item);
    sel = null;
    renderAll();
  }

  function onSequenceHover(e) {
    if (type !== 'sequence' || !state || drag || editing) return;
    if (!refs.modalRoot.hidden) return;
    var world = toWorld(e);
    var best = null;
    var bestDist = Infinity;
    (state.participants || []).forEach(function (p) {
      var d = Math.abs(p.x - world.x);
      if (d < bestDist) { bestDist = d; best = p; }
    });
    var next = null;
    var hoverRadius = 24 / Math.max(0.01, (state.view && state.view.k) || 1);
    if (best && bestDist <= hoverRadius && world.y >= 106 && world.y <= 6000) {
      next = { kind: 'participant', id: best.id, y: world.y, dot: true };
    }
    var same = hover && next && hover.kind === next.kind && hover.id === next.id &&
      Math.abs((hover.y || 0) - next.y) < 0.5 && hover.dot === next.dot;
    if (same || (!hover && !next)) return;
    hover = next;
    renderAll();
  }

  function clearSequenceHover() {
    if (type !== 'sequence' || drag) return;
    if (hover && hover.dot) { hover = null; renderAll(); }
  }

  function beginMarquee(e, startWorld, additive) {
    var start = startWorld;
    var moved = false;
    startDrag({
      onMove: function (w) {
        if (!moved && Math.hypot(w.x - start.x, w.y - start.y) < 4) return;
        moved = true;
        preview = {
          type: 'rect',
          x: Math.min(start.x, w.x), y: Math.min(start.y, w.y),
          w: Math.abs(w.x - start.x), h: Math.abs(w.y - start.y)
        };
        renderAll();
      },
      onUp: function (w) {
        preview = null;
        if (!moved) { renderAll(); return; }
        selectItemsInRect({
          x1: Math.min(start.x, w.x), y1: Math.min(start.y, w.y),
          x2: Math.max(start.x, w.x), y2: Math.max(start.y, w.y)
        }, additive);
        renderAll();
      }
    });
  }

  function selectAllElements() {
    if (!state) return;
    var kinds = ['node', 'edge', 'participant', 'message', 'selfmsg', 'group', 'divider', 'note', 'rect-bg'];
    var found = [];
    var seen = {};
    kinds.forEach(function (rawKind) {
      Array.prototype.forEach.call(refs.svg.querySelectorAll('[data-hit="' + rawKind + '"]'), function (el) {
        var id = el.getAttribute('data-id');
        if (!id) return;
        var kind = rawKind === 'selfmsg' ? 'message' : rawKind === 'rect-bg' ? 'rect' : rawKind;
        var key = kind + ':' + id;
        if (seen[key]) return;
        seen[key] = true;
        found.push({ kind: kind, id: id });
      });
    });
    multiSel = found;
    sel = null;
    renderAll();
  }

  function selectItemsInRect(rect, additive) {
    var kinds = ['node', 'edge', 'participant', 'message', 'selfmsg', 'group', 'note', 'rect-bg'];
    var found = [];
    var seen = {};
    kinds.forEach(function (rawKind) {
      Array.prototype.forEach.call(refs.svg.querySelectorAll('[data-hit="' + rawKind + '"]'), function (el) {
        var id = el.getAttribute('data-id');
        if (!id) return;
        var kind = rawKind === 'selfmsg' ? 'message' : rawKind === 'rect-bg' ? 'rect' : rawKind;
        var key = kind + ':' + id;
        if (seen[key]) return;
        var b;
        try { b = el.getBBox(); } catch (err) { return; }
        if (b.x + b.width < rect.x1 || b.x > rect.x2 || b.y + b.height < rect.y1 || b.y > rect.y2) return;
        seen[key] = true;
        found.push({ kind: kind, id: id });
      });
    });
    if (additive) {
      if (!multiSel.length && sel) multiSel = [sel];
      var merged = {};
      multiSel.forEach(function (item) { merged[item.kind + ':' + item.id] = item; });
      found.forEach(function (item) { merged[item.kind + ':' + item.id] = item; });
      multiSel = Object.keys(merged).map(function (k) { return merged[k]; });
    } else {
      multiSel = found;
    }
    sel = null;
    renderAll();
  }

  function drawSelectionOutline(item) {
    // 各类图形选中时已用自身轮廓/线条高亮（节点描边、连线/分割线加粗、参与者/便签/分组描边等），
    // 不再在外面套一个选中框。
  }

  function drawMultiSelection() {
    if (!multiSel.length) return;
    var seen = {};
    multiSel.forEach(function (item) {
      var key = item.kind + ':' + item.id;
      if (seen[key]) return;
      seen[key] = true;
      drawSelectionOutline(item);
    });
  }

  function drawSingleSelection() {
    if (!sel) return;
    drawSelectionOutline(sel);
  }

  function selectedNodeCount() {
    return multiSel.filter(function (i) { return i.kind === 'node'; }).length;
  }

  function syncAlignTools() {
    if (!refs.alignTools) return;
    var count = selectedNodeCount();
    refs.alignTools.hidden = type !== 'framework' && type !== 'dfd';
    Array.prototype.forEach.call(refs.alignTools.querySelectorAll('[data-align]'), function (btn) {
      var mode = btn.getAttribute('data-align');
      btn.disabled = (mode === 'hdist' || mode === 'vdist') ? count < 3 : count < 2;
    });
  }

  function shiftNodeTree(node, dx, dy, moved) {
    if (!node || moved.has(node.id)) return;
    moved.add(node.id);
    node.x += dx;
    node.y += dy;
    (state.nodes || []).forEach(function (n) {
      if (n.containerId === node.id) shiftNodeTree(n, dx, dy, moved);
    });
  }

  function alignSelected(mode) {
    var nodes = multiSel.filter(function (i) { return i.kind === 'node'; }).map(function (i) { return nodeByIdSafe(i.id); }).filter(Boolean);
    if (nodes.length < 2) return;
    if ((mode === 'hdist' || mode === 'vdist') && nodes.length < 3) return;
    var boxes = nodes.map(function (n) {
      return { n: n, x1: n.x - n.w / 2, y1: n.y - n.h / 2, x2: n.x + n.w / 2, y2: n.y + n.h / 2, w: n.w, h: n.h };
    });
    var minX = Math.min.apply(null, boxes.map(function (b) { return b.x1; }));
    var maxX = Math.max.apply(null, boxes.map(function (b) { return b.x2; }));
    var minY = Math.min.apply(null, boxes.map(function (b) { return b.y1; }));
    var maxY = Math.max.apply(null, boxes.map(function (b) { return b.y2; }));
    var midX = (minX + maxX) / 2;
    var midY = (minY + maxY) / 2;
    pushUndo();
    var moved = new Set();
    nodes.sort(function (a, b) {
      var da = 0, db = 0, x = a;
      while (x.containerId) { da++; x = nodeByIdSafe(x.containerId) || {}; }
      x = b;
      while (x.containerId) { db++; x = nodeByIdSafe(x.containerId) || {}; }
      return da - db;
    });
    if (mode === 'hdist') {
      var hs = boxes.slice().sort(function (a, b) { return a.x1 - b.x1; });
      var totalW = hs.reduce(function (sum, b) { return sum + b.w; }, 0);
      var gapX = (maxX - minX - totalW) / Math.max(1, hs.length - 1);
      var cursorX = minX;
      hs.forEach(function (b) { shiftNodeTree(b.n, cursorX - b.x1, 0, moved); cursorX += b.w + gapX; });
      renderAll(); saveState(); return;
    }
    if (mode === 'vdist') {
      var vs = boxes.slice().sort(function (a, b) { return a.y1 - b.y1; });
      var totalH = vs.reduce(function (sum, b) { return sum + b.h; }, 0);
      var gapY = (maxY - minY - totalH) / Math.max(1, vs.length - 1);
      var cursorY = minY;
      vs.forEach(function (b) { shiftNodeTree(b.n, 0, cursorY - b.y1, moved); cursorY += b.h + gapY; });
      renderAll(); saveState(); return;
    }
    nodes.forEach(function (n) {
      var dx = 0, dy = 0;
      if (mode === 'left') dx = minX - (n.x - n.w / 2);
      else if (mode === 'right') dx = maxX - (n.x + n.w / 2);
      else if (mode === 'top') dy = minY - (n.y - n.h / 2);
      else if (mode === 'bottom') dy = maxY - (n.y + n.h / 2);
      else if (mode === 'hcenter') dx = midX - n.x;
      else if (mode === 'vcenter') dy = midY - n.y;
      if (dx || dy) shiftNodeTree(n, dx, dy, moved);
    });
    renderAll();
    saveState();
  }

  function handleAlignShortcut(e) {
    if ((type !== 'framework' && type !== 'dfd') || !(e.ctrlKey || e.metaKey) || editing) return false;
    var count = selectedNodeCount();
    if (count < 2) return false;
    var mode = null;
    var key = e.key.toLowerCase();
    if (e.altKey) return false;
    if (key === 'h') mode = e.shiftKey ? 'hdist' : 'hcenter';
    else if (key === 'v') mode = e.shiftKey ? 'vdist' : 'vcenter';
    else if (!e.shiftKey && e.key === 'ArrowLeft') mode = 'left';
    else if (!e.shiftKey && e.key === 'ArrowRight') mode = 'right';
    else if (!e.shiftKey && e.key === 'ArrowUp') mode = 'top';
    else if (!e.shiftKey && e.key === 'ArrowDown') mode = 'bottom';
    if (!mode) return false;
    if ((mode === 'hdist' || mode === 'vdist') && count < 3) return false;
    e.preventDefault();
    alignSelected(mode);
    return true;
  }

  function beginNodeDrag(e, node, onTap) {
    var chart = Charts[type];
    var hasContainers = !!chart.containerKinds;
    var ids = new Set([node.id]);
    if (hasContainers) {
      descendantNodeIds(node.id).forEach(function (id) { ids.add(id); });
    } else if (type === 'hierarchy') ids = collectDescendants(node.id);
    else if (typeof chart.dragGroup === 'function') {
      var groupIds = chart.dragGroup(state, node);
      if (groupIds && groupIds.length) ids = new Set(groupIds);
    }
    var start = toWorld(e);
    var multiDrag = multiSel.filter(function (i) { return i.kind === 'node'; }).length > 1;
    if (multiDrag) {
      ids = new Set();
      multiSel.forEach(function (i) {
        if (i.kind !== 'node') return;
        ids.add(i.id);
        descendantNodeIds(i.id).forEach(function (id) { ids.add(id); });
      });
    }
    var keepSize = isContainerNode(node) ? { w: node.w, h: node.h } : null;
    var originals = {};
    ids.forEach(function (id) {
      var item = Render.nodeById(state, id);
      if (item) originals[id] = { x: item.x, y: item.y };
    });
    var moved = false;
    var startParent = node.containerId || null;
    var dropTarget = startParent;

    startDrag({
      onMove: function (w, ev) {
        var dx = w.x - start.x;
        var dy = w.y - start.y;
        if (!moved) {
          if (Math.hypot(dx, dy) < 2) return;
          moved = true;
          pushUndo();
        }
        var step = ev.altKey ? 1 : 4;
        var sdx = Math.round(dx / step) * step;
        var sdy = Math.round(dy / step) * step;
        ids.forEach(function (id) {
          var item = Render.nodeById(state, id);
          var origin = originals[id];
          if (!item || !origin) return;
          item.x = origin.x + sdx;
          item.y = origin.y + sdy;
        });
        renderAll();
        if (multiDrag && type === 'framework') {
          var multiTarget = pickContainerTarget(w.x, w.y, node, ev.altKey);
          var multiTargetNode = multiTarget ? nodeByIdSafe(multiTarget) : null;
          var targetSelected = multiTargetNode && multiSel.some(function (i) { return i.id === multiTargetNode.id; });
          if (multiTargetNode && multiTargetNode.kind === 'layer' && !targetSelected) {
            dropTarget = multiTargetNode.id;
            showDropHint(multiTargetNode.id);
          } else {
            dropTarget = null;
            clearDropHint();
          }
        }
        if (hasContainers && !multiDrag) {
          if (type === 'framework' && node.kind === 'module') {
            dropTarget = pickContainerTarget(w.x, w.y, node, ev.altKey);
          } else if (isContainerNode(node)) {
            dropTarget = pickContainerTarget(w.x, w.y, node, ev.altKey);
          } else {
            var headerCands = containerCandidatesAt(w.x, w.y, node).filter(function (c) { return c.header && c.node.id !== (node.containerId || null); });
            dropTarget = headerCands.length ? headerCands[0].node.id : pickContainerTarget(node.x, node.y, node, ev.altKey);
          }
          showDropHint(dropTarget && dropTarget !== (node.containerId || null) ? dropTarget : null);
        }
      },
      onUp: function (w) {
        clearDropHint();
        if (moved) {
          if (hasContainers && !multiDrag) {
            if (type === 'usecase' && node.kind === 'usecase' && !dropTarget) {
              ids.forEach(function (id) {
                var item = Render.nodeById(state, id);
                var origin = originals[id];
                if (item && origin) { item.x = origin.x; item.y = origin.y; }
              });
              clearDropHint();
              renderAll();
              toast('用例必须放在系统边界内，已撤回');
            } else if (type === 'usecase' && node.kind === 'actor' && dropTarget) {
              ids.forEach(function (id) {
                var item = Render.nodeById(state, id);
                var origin = originals[id];
                if (item && origin) { item.x = origin.x; item.y = origin.y; }
              });
              clearDropHint();
              renderAll();
              toast('参与者不能放入系统边界');
            } else if (chart.modulesRequireContainer && node.kind === 'module' && !dropTarget) {
              ids.forEach(function (id) {
                var item = Render.nodeById(state, id);
                var origin = originals[id];
                if (item && origin) { item.x = origin.x; item.y = origin.y; }
              });
              clearDropHint();
              renderAll();
              toast('模块必须放在层中，已放回原层');
            } else {
              // 只有跨容器才重算尺寸；同一容器内拖动保持原尺寸
              reparentNode(node, dropTarget);
            }
          }
          if (type === 'framework' && node.kind === 'layer' && !multiDrag) {
            var layerTarget = dropTarget;
            if (!layerTarget && w) {
              var layerCands = containerCandidatesAt(w.x, w.y, node).filter(function (c) { return c.node.kind === 'layer'; });
              if (layerCands.length) layerTarget = layerCands[0].node.id;
            }
            if (layerTarget) {
              var parentLayer = nodeByIdSafe(layerTarget);
              if (parentLayer && parentLayer.kind === 'layer' && parentLayer.id !== node.id && !isNodeDescendant(parentLayer.id, node.id)) {
                parentLayer.sizing = 'manual';
                reparentNode(node, parentLayer.id);
              }
            }
          }
          if (type === 'framework' && node.kind === 'module' && !multiDrag) {
            var finalTarget = dropTarget;
            if (!finalTarget && w) {
              var fallbackCands = containerCandidatesAt(w.x, w.y, node).filter(function (c) { return c.node.kind === 'layer'; });
              if (fallbackCands.length) finalTarget = fallbackCands[0].node.id;
            }
            if (!finalTarget) {
              var centerLayers = (state.nodes || []).filter(function (n) {
                return n.kind === 'layer' && n.id !== node.id &&
                  node.x >= n.x - n.w / 2 && node.x <= n.x + n.w / 2 &&
                  node.y >= n.y - n.h / 2 && node.y <= n.y + n.h / 2;
              }).sort(function (a, b) { return a.w * a.h - b.w * b.h; });
              if (centerLayers.length) finalTarget = centerLayers[0].id;
            }
            if (finalTarget) {
              var finalLayer = nodeByIdSafe(finalTarget);
              if (finalLayer && finalLayer.kind === 'layer') {
                finalLayer.sizing = 'manual';
                reparentNode(node, finalLayer.id);
              }
            }
          }
          if (multiDrag && type === 'framework' && dropTarget) {
            var targetLayerNode = nodeByIdSafe(dropTarget);
            if (targetLayerNode && targetLayerNode.kind === 'layer') {
              targetLayerNode.sizing = 'manual';
              var topSelected = multiSel.filter(function (i) { return i.kind === 'node'; }).map(function (i) { return nodeByIdSafe(i.id); }).filter(Boolean).filter(function (n) {
                var p = n.containerId ? nodeByIdSafe(n.containerId) : null;
                while (p) {
                  if (multiSel.some(function (i) { return i.id === p.id; })) return false;
                  p = p.containerId ? nodeByIdSafe(p.containerId) : null;
                }
                return true;
              });
              topSelected.forEach(function (n) {
                if (n.id === targetLayerNode.id || isNodeDescendant(targetLayerNode.id, n.id)) return;
                n.containerId = targetLayerNode.id;
              });
            }
          }
          if (keepSize) { node.w = keepSize.w; node.h = keepSize.h; }
          saveState();
        } else if (onTap) {
          onTap();
        }
      }
    });
  }

  function frameworkLayerContentBounds(node) {
    var kids = (state.nodes || []).filter(function (n) { return n.containerId === node.id; });
    if (!kids.length) return null;
    return {
      x1: Math.min.apply(null, kids.map(function (n) { return n.x - n.w / 2; })),
      y1: Math.min.apply(null, kids.map(function (n) { return n.y - n.h / 2; })),
      x2: Math.max.apply(null, kids.map(function (n) { return n.x + n.w / 2; })),
      y2: Math.max.apply(null, kids.map(function (n) { return n.y + n.h / 2; }))
    };
  }

  function beginNodeResize(e, hit) {
    var node = Render.nodeById(state, hit.id);
    if (!node) return;
    select({ kind: 'node', id: node.id });
    var side = hit.side || 'se';
    var start = toWorld(e);
    var base = {
      x1: node.x - node.w / 2,
      y1: node.y - node.h / 2,
      x2: node.x + node.w / 2,
      y2: node.y + node.h / 2
    };
    var minW = 160;
    var minH = 80;
    var resized = false;
    startDrag({
      onMove: function (w) {
        var step = 4;
        var dx = Math.round((w.x - start.x) / step) * step;
        var dy = Math.round((w.y - start.y) / step) * step;
        if (!resized) {
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
          resized = true;
          pushUndo();
        }
        var want = { x1: base.x1, y1: base.y1, x2: base.x2, y2: base.y2 };
        if (side.indexOf('w') >= 0) want.x1 = Math.min(base.x1 + dx, base.x2 - minW);
        if (side.indexOf('e') >= 0) want.x2 = Math.max(base.x2 + dx, base.x1 + minW);
        if (side.indexOf('n') >= 0) want.y1 = Math.min(base.y1 + dy, base.y2 - minH);
        if (side.indexOf('s') >= 0) want.y2 = Math.max(base.y2 + dy, base.y1 + minH);
        if (type === 'framework' && node.kind === 'layer') {
          var content = frameworkLayerContentBounds(node);
          if (content) {
            var layerPad = containerPadding(node);
            if (side.indexOf('w') >= 0) want.x1 = Math.min(want.x1, content.x1 - layerPad.l);
            if (side.indexOf('e') >= 0) want.x2 = Math.max(want.x2, content.x2 + layerPad.r);
            if (side.indexOf('n') >= 0) want.y1 = Math.min(want.y1, content.y1 - layerPad.t);
            if (side.indexOf('s') >= 0) want.y2 = Math.max(want.y2, content.y2 + layerPad.b);
          }
        }
        var next = want;
        node.x = U.snap((next.x1 + next.x2) / 2, 2);
        node.y = U.snap((next.y1 + next.y2) / 2, 2);
        node.w = Math.max(minW, Math.round(next.x2 - next.x1));
        node.h = Math.max(minH, Math.round(next.y2 - next.y1));
        if (isContainerKind(node.kind)) node.sizing = 'manual';
        renderAll();
      },
      onUp: function () {
        if (resized) {
          if (isContainerKind(node.kind)) {
            fitNodeContainer(node);
            fitNodeAncestors(node.id);
          } else if (node.containerId) {
            fitNodeAncestors(node.containerId);
          }
                renderAll();
          saveState();
        }
      }
    });
  }

  function hasEdge(fromId, toId, kind) {
    return state.edges.some(function (e) {
      return e.from === fromId && e.to === toId && e.kind === kind;
    });
  }

  function beginConnect(e, fromId) {
    var from = Render.nodeById(state, fromId);
    if (!from) return;
    var chart = Charts[type];
    var target = null;
    var start = toWorld(e);
    preview = { type: 'line', x1: from.x, y1: from.y, x2: start.x, y2: start.y };

    startDrag({
      onMove: function (w) {
        preview = { type: 'line', x1: from.x, y1: from.y, x2: w.x, y2: w.y };
        target = findNodeAt(w.x, w.y, from.id);
        hover = target ? { kind: 'node', id: target.id } : null;
        document.body.classList.add('is-connecting');
        renderAll();
      },
      onUp: function (w) {
        preview = null;
        hover = null;
        document.body.classList.remove('is-connecting');
        // 只是点了一下靶点（含双击）不算拖线，避免误连到所在容器
        if (Math.hypot(w.x - start.x, w.y - start.y) < 6) {
          renderAll();
          return;
        }
        var found = findNodeAt(w.x, w.y, from.id);
        if (!found) {
          renderAll();
          return;
        }
        var edgeKind = chart.defaultEdge ? chart.defaultEdge(from, found) : Object.keys(chart.edgeKinds)[0];
        if (hasEdge(from.id, found.id, edgeKind)) {
          renderAll();
          toast('这两个图形之间已有连线');
          return;
        }
        var id = U.uid('e');
        pushUndo();
        state.edges.push({ id: id, from: from.id, to: found.id, kind: edgeKind, text: '' });
        sel = { kind: 'edge', id: id };
        renderAll();
        saveState();
        toast('已建立连线');
      }
    });
    renderAll();
  }

  function beginEndpoint(e, edgeId, end) {
    var edge = state.edges.find(function (x) { return x.id === edgeId; });
    if (!edge) return;
    var node = Render.nodeById(state, end === 'from' ? edge.from : edge.to);
    if ((type === 'dfd' || type === 'framework' || type === 'usecase') && node) {
      var anchorKey = end + 'Anchor';
      var otherId = end === 'from' ? edge.to : edge.from;
      var originEnd = end === 'from' ? edge.from : edge.to;
      var origin = edge[anchorKey] ? { x: edge[anchorKey].x, y: edge[anchorKey].y } : null;
      var originCurve = edge.curve ? { x: edge.curve.x, y: edge.curve.y } : null;
      var liveId = null;
      var previewed = false;
      var start = null;
      var changed = false;

      // 指针留在图形内时只调整箭头落在边框的位置；拖出图形后端点跟着光标走，
      // 一旦落到别的图形上就立即按新目标渲染连线，松手才提交。
      function insideNode(w) {
        return Math.abs(w.x - node.x) <= node.w / 2 + 8 && Math.abs(w.y - node.y) <= node.h / 2 + 8;
      }
      function rewireTarget(w) {
        if (insideNode(w)) return null;
        var found = findNodeAt(w.x, w.y, node.id);
        // 不能接回连线的另一端（会变成自环），也不能接到系统边界/层这类容器上
        if (!found || found.id === otherId) return null;
        return isContainerKind(found.kind) ? null : found;
      }
      function isDuplicated(targetId) {
        var nextFrom = end === 'from' ? targetId : edge.from;
        var nextTo = end === 'to' ? targetId : edge.to;
        return state.edges.some(function (x) {
          return x.id !== edge.id && x.from === nextFrom && x.to === nextTo && x.kind === edge.kind;
        });
      }
      function setAnchor(w) {
        var dx = w.x - node.x;
        var dy = w.y - node.y;
        var ratio = Math.max(Math.abs(dx) / Math.max(1, node.w / 2), Math.abs(dy) / Math.max(1, node.h / 2));
        if (ratio > 1) {
          dx /= ratio;
          dy /= ratio;
        }
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) dy = 1;
        edge[anchorKey] = { x: Math.round(dx * 100) / 100, y: Math.round(dy * 100) / 100 };
      }
      // 拖出图形后不再改写锚点，改由 liveEdgeDrag 把这一端直接画在光标上
      function endLiveDrag() {
        liveEdgeDrag = null;
        document.body.classList.remove('is-connecting');
      }
      // 预览改接：直接换掉这一端的目标图形，锚点和弯曲点暂时让位给新图形
      function previewWire(targetId) {
        if (liveId !== targetId) {
          delete edge[anchorKey];
          delete edge.curve;
          edge[end] = targetId;
          liveId = targetId;
          previewed = true;
        }
        hover = { kind: 'node', id: targetId };
      }
      // 恢复到拖动前的连接（目标、锚点、弯曲点），用于取消改接
      function restoreOrigin() {
        edge[end] = originEnd;
        if (origin) edge[anchorKey] = origin;
        else delete edge[anchorKey];
        if (originCurve) edge.curve = originCurve;
        else delete edge.curve;
        liveId = null;
      }
      function revertWire() {
        if (!liveId) return;
        restoreOrigin();
      }
      // 取消改接时把拖动过程占用的撤销点退掉，避免撤销按钮点一下却没有任何变化
      function dropUndoPoint() {
        if (!changed) return;
        var h = histories[currentPageId];
        if (h && h.undo.length) h.undo.pop();
        updateHistoryButtons();
        changed = false;
      }

      startDrag({
        onMove: function (w) {
          if (!start) {
            start = { x: w.x, y: w.y };
            return;
          }
          if (!changed && Math.hypot(w.x - start.x, w.y - start.y) < 2) return;
          if (!changed) { changed = true; pushUndo(); }
          var target = rewireTarget(w);
          document.body.classList.toggle('is-connecting', !insideNode(w));
          if (target && !isDuplicated(target.id)) {
            liveEdgeDrag = null;
            previewWire(target.id);
          } else {
            revertWire();
            hover = null;
            if (insideNode(w)) {
              liveEdgeDrag = null;
              setAnchor(w);
            } else {
              liveEdgeDrag = { id: edge.id, end: end, point: { x: w.x, y: w.y } };
            }
          }
          renderAll();
        },
        onUp: function (w) {
          hover = null;
          endLiveDrag();
          if (!changed) {
            // 只是点了一下靶点：不改连接也不调锚点
            revertWire();
            renderAll();
            return;
          }
          var target = rewireTarget(w);
          if (target && !isDuplicated(target.id)) {
            if (liveId !== target.id) previewWire(target.id);
            // 旧锚点属于原图形、旧弯曲点也已失效，改接后统一清掉
            delete edge[anchorKey];
            delete edge.curve;
            sel = { kind: 'edge', id: edge.id };
            renderAll();
            saveState();
            toast('连线端点已改接');
            return;
          }
          if (target) {
            // 目标之间已有同类连线：同样算连接不成立，恢复原连接
            restoreOrigin();
            dropUndoPoint();
            if (previewed) persistDraft();
            renderAll();
            toast('这两个图形之间已有连线');
            return;
          }
          if (!insideNode(w)) {
            // 松手在空白处：新连接不成立，整条线恢复到拖动前的样子，也不占用撤销点
            restoreOrigin();
            dropUndoPoint();
            if (previewed) persistDraft();
            renderAll();
            return;
          }
          renderAll();
          saveState();
        }
      });
      renderAll();
      return;
    }
    var other = Render.nodeById(state, end === 'from' ? edge.to : edge.from);
    if (!other) return;
    var target = null;
    preview = { type: 'line', x1: other.x, y1: other.y, x2: other.x, y2: other.y };

    startDrag({
      onMove: function (w) {
        preview = { type: 'line', x1: other.x, y1: other.y, x2: w.x, y2: w.y };
        target = findNodeAt(w.x, w.y, other.id);
        hover = target ? { kind: 'node', id: target.id } : null;
        renderAll();
      },
      onUp: function (w) {
        preview = null;
        hover = null;
        var found = findNodeAt(w.x, w.y, other.id);
        if (!found) {
          renderAll();
          return;
        }
        pushUndo();
        edge[end] = found.id;
        renderAll();
        saveState();
        toast('连线端点已改接');
      }
    });
    renderAll();
  }

  function beginEdgeCurve(e, edgeId) {
    var edge = state.edges.find(function (x) { return x.id === edgeId; });
    if (!edge) return;
    var geom = Render.getGeom(edgeId);
    if (!geom) return;
    var p1 = geom.p1;
    var p2 = geom.p2;
    var moved = false;
    startDrag({
      onMove: function (w) {
        if (!moved && Math.hypot(w.x - geom.label.x, w.y - geom.label.y) < 2) return;
        if (!moved) { moved = true; pushUndo(); }
        edge.curve = {
          x: Math.round(2 * w.x - (p1.x + p2.x) / 2),
          y: Math.round(2 * w.y - (p1.y + p2.y) / 2)
        };
        renderAll();
      },
      onUp: function () {
        if (moved) saveState();
        renderAll();
      }
    });
  }

  function findNodeAt(x, y, excludeId) {
    var chart = Charts[type];
    for (var i = state.nodes.length - 1; i >= 0; i--) {
      var n = state.nodes[i];
      if (n.id === excludeId) continue;
      var cfg = chart.nodeKinds[n.kind] || {};
      if (cfg.shape === 'circle' || cfg.shape === 'ellipse') {
        var dx = (x - n.x) / Math.max(1, n.w / 2);
        var dy = (y - n.y) / Math.max(1, n.h / 2);
        if (dx * dx + dy * dy <= 1.08) return n;
      } else if (Math.abs(x - n.x) <= n.w / 2 + 2 && Math.abs(y - n.y) <= n.h / 2 + 2) {
        return n;
      }
    }
    return null;
  }

  /* ---------------- context menu ---------------- */

  function locate(target) {
    if (!target || !target.closest) return null;
    var el = target.closest('[data-hit]');
    if (!el) return null;
    return {
      kind: el.getAttribute('data-hit'),
      id: el.getAttribute('data-id'),
      cell: el.getAttribute('data-cell'),
      side: el.getAttribute('data-side'),
      end: el.getAttribute('data-end'),
      row: el.getAttribute('data-row'),
      dir: el.getAttribute('data-dir'),
      disabled: el.getAttribute('data-disabled')
    };
  }

  var subMenuEl = null;
  var appMenuOpen = false;
  var langMenuOpen = false;

  function closeSubMenu() {
    if (subMenuEl) {
      if (subMenuEl.parentNode) subMenuEl.parentNode.removeChild(subMenuEl);
      subMenuEl = null;
    }
  }

  function menuIconFor(label, danger) {
    var text = String(label || '');
    var I = U.menuIcons || {};
    var isCreate = /创建|新建|添加/.test(text);
    function withPlus(base) {
      if (!base) return '';
      return isCreate && base !== I.add && U.menuIconWithPlus ? U.menuIconWithPlus(base) : base;
    }
    if (danger && /删除|清空/.test(text)) return I.trash || '';
    if (/清空/.test(text)) return I.clear || '';
    if (/删除/.test(text)) return I.trash || '';
    if (/左移|左侧|左对齐/.test(text)) return I.left || '';
    if (/右移|右侧|右对齐/.test(text)) return I.right || '';
    if (/上移|上对齐|置顶|顶层/.test(text)) return I.up || I.z || '';
    if (/下移|下对齐|置底|底层/.test(text)) return I.down || I.z || '';
    if (/分割线/.test(text)) return I.divider || '';
    if (/阶段色|颜色/.test(text)) return I.color || '';
    if (/适应/.test(text)) return I.fit || '';
    if (/自动排列|排列/.test(text)) return I.layout || '';
    if (/恢复直线/.test(text)) return I.lineSolid || I.line || '';
    if (/反转/.test(text)) return I.swap || '';
    if (/切换实线|实线\/虚线/.test(text)) return I.lineDashed || '';
    if (/清除备注关联/.test(text)) return I.unlink || I.edit || '';
    if (/清除注解/.test(text)) return I.annotation || I.edit || '';
    if (/设为接口/.test(text)) return I.iface || I.edit || '';
    if (/设为抽象类/.test(text)) return I.abstract || I.edit || '';
    if (/起点多重度/.test(text)) return I.multStart || '';
    if (/终点多重度/.test(text)) return I.multEnd || '';
    if (/恰好一个/.test(text)) return I.cardOne || '';
    if (/零或一个/.test(text)) return I.cardZeroOne || '';
    if (/一个或多个/.test(text)) return I.cardOneMany || '';
    if (/零或多个/.test(text)) return I.cardZeroMany || '';
    if (/双向继承/.test(text)) return I.relBidiInherit || '';
    if (/继承/.test(text)) return I.relInherit || '';
    if (/实现/.test(text)) return I.relRealize || '';
    if (/组合/.test(text)) return I.relCompose || '';
    if (/聚合/.test(text)) return I.relAggregate || '';
    if (/双向关联/.test(text)) return I.relBidi || '';
    if (/关联/.test(text)) return I.relAssociate || '';
    if (/依赖/.test(text)) return I.relDepend || '';
    if (/虚线链接/.test(text)) return I.relDashed || '';
    if (/链接/.test(text)) return I.relLink || '';
    if (/^(无|1|0\.\.1|0\.\.\*|1\.\.\*|\*)$/.test(text)) return '';
    if (/重命名|编辑|设为|恢复/.test(text)) return I.edit || '';
    if (/复制/.test(text)) return I.duplicate || '';
    if (/类型/.test(text)) return I.type || '';
    if (/层级/.test(text)) return I.z || '';
    var base = null;
    if (/系统边界|边界/.test(text)) base = I.boundary || I.group;
    else if (/外部实体/.test(text)) base = (type === 'er' ? I.entityCard : I.entity) || I.add;
    else if (/实体/.test(text)) base = (type === 'er' ? I.entityCard : I.entity) || I.add;
    else if (/输入\/输出/.test(text)) base = I.io || I.add;
    else if (/子流程/.test(text)) base = I.subroutine || I.add;
    else if (/处理过程|处理/.test(text)) base = (type === 'flowchart' ? I.processBox : I.process) || I.add;
    else if (/判断/.test(text)) base = I.decision || I.add;
    else if (/开始\/结束/.test(text)) base = I.terminal || I.add;
    else if (/新建开始/.test(text) || /^开始$/.test(text)) base = I.start || I.add;
    else if (/新建结束/.test(text) || /^结束$/.test(text)) base = I.end || I.add;
    else if (/复合状态/.test(text)) base = I.composite || I.add;
    else if (/分叉/.test(text)) base = I.fork || I.add;
    else if (/汇合/.test(text)) base = I.join || I.add;
    else if (/新建选择/.test(text)) base = I.choice || I.add;
    else if (/状态/.test(text)) base = I.state || I.add;
    else if (/数据库/.test(text)) base = I.database || I.add;
    else if (/数据存储|存储/.test(text)) base = I.store || I.add;
    else if (/六边形/.test(text)) base = I.hexagon || I.add;
    else if (/圆形/.test(text)) base = I.circle || I.add;
    else if (/文档/.test(text)) base = I.document || I.add;
    else if (/手动操作/.test(text)) base = I.manual || I.add;
    else if (/子图/.test(text)) base = I.subgraph || I.group;
    else if (/阶段/.test(text)) base = I.stage || I.add;
    else if (/备注|便签/.test(text)) base = I.note || I.add;
    else if (/新建类/.test(text)) base = I.classIcon || I.type || I.add;
    else if (/命名空间/.test(text)) base = I.namespace || I.group;
    else if (/添加字段|字段/.test(text)) base = I.field || I.edit || I.add;
    else if (/添加属性|属性/.test(text)) base = I.attribute || I.edit || I.add;
    else if (/添加方法|方法/.test(text)) base = I.method || I.edit || I.add;
    else if (/分组/.test(text)) base = (type === 'dfd' ? I.groupDfd : type === 'er' ? I.groupEr : I.group) || I.add;
    else if (/模块/.test(text)) base = I.module || I.add;
    else if (/层/.test(text)) base = I.layer || I.add;
    else if (/参与者|角色/.test(text)) base = I.actor || I.add;
    else if (/用例/.test(text)) base = I.usecase || I.type || I.add;
    else if (/loop|alt|par|opt/.test(text)) base = I.type || I.add;
    else if (/连线|数据流|调用|迁移|关系/.test(text)) base = I.line || I.add;
    if (base) return withPlus(base);
    if (isCreate) return I.add || '';
    if (/选择|切换/.test(text)) return I.select || '';
    return I.select || '';
  }

  function menuButton(item, onPick, insideSub) {
    if (!item.icon && !item.swatch && !item.sep && !item.note) {
      item = Object.assign({}, item, { icon: menuIconFor(item.label, item.danger) });
    }
    var btn = document.createElement('button');
    btn.type = 'button';
    if (item.danger) btn.className = 'danger';
    btn.disabled = !!item.disabled;
    if (item.icon) {
      var iconEl = document.createElement('span');
      iconEl.className = 'menu-icon';
      iconEl.innerHTML = item.icon;
      btn.appendChild(iconEl);
    }
    if (item.swatch) {
      var swatch = document.createElement('span');
      swatch.className = 'menu-swatch';
      swatch.style.background = item.swatch;
      btn.appendChild(swatch);
    }
    var label = document.createElement('span');
    label.className = 'menu-label';
    label.textContent = I18n.t(item.label);
    btn.appendChild(label);
    if (item.active) {
      var tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = '✓';
      btn.appendChild(tick);
    }
    if (item.children && item.children.length) {
      var arrow = document.createElement('span');
      arrow.className = 'sub-arrow';
      arrow.textContent = '›';
      btn.appendChild(arrow);
      btn.setAttribute('aria-haspopup', 'menu');
      btn.addEventListener('mouseenter', function () {
        if (btn.disabled) return;
        openSubMenu(btn, item.children);
      });
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (btn.disabled) return;
        openSubMenu(btn, item.children);
      });
      return btn;
    }
    btn.addEventListener('mouseenter', function () {
      // 子菜单内部的项不触发关闭，否则指针一进入二级菜单它就会消失
      if (!insideSub) closeSubMenu();
    });
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      onPick(item);
    });
    return btn;
  }

  function openSubMenu(anchor, items) {
    closeSubMenu();
    var sub = document.createElement('div');
    sub.className = 'context-menu submenu';
    sub.setAttribute('role', 'menu');
    items.forEach(function (item) {
      if (item.sep) {
        var sep = document.createElement('div');
        sep.className = 'menu-sep';
        sub.appendChild(sep);
        return;
      }
      sub.appendChild(menuButton(item, function (target) {
        hideMenu();
        if (typeof target.action === 'function') target.action();
      }, true));
    });
    document.body.appendChild(sub);
    sub.style.left = '-9999px';
    sub.style.top = '-9999px';
    sub.hidden = false;
    var r = anchor.getBoundingClientRect();
    var w = sub.offsetWidth;
    var h = sub.offsetHeight;
    var left = r.right - 4;
    if (left + w > window.innerWidth - 8) left = Math.max(8, r.left - w + 4);
    var top = r.top - 4;
    if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
    sub.style.left = left + 'px';
    sub.style.top = top + 'px';
    subMenuEl = sub;
  }

  function showMenu(items, clientX, clientY) {
    closeSubMenu();
    if (appMenuOpen) {
      appMenuOpen = false;
      if (refs.btnAppMenu) refs.btnAppMenu.setAttribute('aria-expanded', 'false');
    }
    if (langMenuOpen) {
      langMenuOpen = false;
      if (refs.btnLang) refs.btnLang.setAttribute('aria-expanded', 'false');
    }
    refs.menu.innerHTML = '';
    items.forEach(function (item) {
      if (item.sep) {
        var sep = document.createElement('div');
        sep.className = 'menu-sep';
        refs.menu.appendChild(sep);
        return;
      }
      if (item.note) {
        var note = document.createElement('div');
        note.className = 'menu-note';
        note.textContent = I18n.t(item.note);
        refs.menu.appendChild(note);
        return;
      }
      refs.menu.appendChild(menuButton(item, function (target) {
        hideMenu();
        if (typeof target.action === 'function') target.action();
      }));
    });

    if (!items.length) return;
    // 菜单挂在 body 下并用 fixed 定位，相对浏览器视口，不被画布裁剪也不影响布局
    refs.menu.hidden = false;
    refs.menu.style.left = '0px';
    refs.menu.style.top = '0px';
    var mw = refs.menu.offsetWidth;
    var mh = refs.menu.offsetHeight;
    var x = Math.min(Math.max(8, clientX), Math.max(8, window.innerWidth - mw - 8));
    var y = Math.min(Math.max(8, clientY), Math.max(8, window.innerHeight - mh - 8));
    refs.menu.style.left = x + 'px';
    refs.menu.style.top = y + 'px';
  }

  function hideMenu() {
    refs.menu.hidden = true;
    closeSubMenu();
    if (appMenuOpen) {
      appMenuOpen = false;
      if (refs.btnAppMenu) refs.btnAppMenu.setAttribute('aria-expanded', 'false');
    }
    if (langMenuOpen) {
      langMenuOpen = false;
      if (refs.btnLang) refs.btnLang.setAttribute('aria-expanded', 'false');
    }
  }

  /* ---------------- app menu ---------------- */

  function toggleAppMenu() {
    if (appMenuOpen) {
      hideMenu();
      return;
    }
    var rect = refs.btnAppMenu.getBoundingClientRect();
    showMenu(appMenuItems(), rect.left, rect.bottom + 6);
    appMenuOpen = true;
    refs.btnAppMenu.setAttribute('aria-expanded', 'true');
  }


  function localeMenuItems() {
    return I18n.locales.map(function (item) {
      return {
        label: item.name,
        active: item.code === I18n.current(),
        action: function () { switchLocale(item.code); }
      };
    });
  }

  function toggleLangMenu() {
    if (langMenuOpen) {
      hideMenu();
      return;
    }
    var rect = refs.btnLang.getBoundingClientRect();
    showMenu(localeMenuItems(), rect.left, rect.bottom + 6);
    langMenuOpen = true;
    refs.btnLang.setAttribute('aria-expanded', 'true');
  }

  function switchLocale(code) {
    if (!I18n.setLocale(code)) return;
    hideMenu();
    if (!refs.modalRoot.hidden) closeModal();
    document.documentElement.lang = code === 'zh' ? 'zh-CN' : code;
    if (project) localizeAutoNames();
    applyChromeI18n();
    buildTypeSwitch();
    if (project) {
      buildCreateTools();
      buildPageTabs();
      updateUI();
      renderAll();
    } else {
      setProjectUI();
    }
    updateDirtyUI();
    toast('已切换语言');
  }


  // 仅翻译“默认生成”的工程名与页签名；用户自定义名称保持原样
  function localizeAutoNames() {
    if (!project) return;
    ['示例工程', '未命名工程'].forEach(function (key) {
      var names = I18n.translations(key);
      if (names.indexOf(project.name) >= 0) project.name = I18n.t(key);
    });
    Object.keys(project.pages || {}).forEach(function (t) {
      var names = I18n.translations(Charts[t].name);
      (project.pages[t] || []).forEach(function (page) {
        var num = null;
        names.forEach(function (base) {
          var prefix = base + ' ';
          var rest = page.name.slice(prefix.length);
          if (page.name.indexOf(prefix) === 0 && /^\d+$/.test(rest)) num = rest;
        });
        if (num) page.name = I18n.t(Charts[t].name) + ' ' + num;
      });
    });
    persistDraft();
  }

  function applyChromeI18n() {

    document.title = I18n.t('Mermaid 图表设计器');
    ['.topbar', '.toolbar', '.empty-state', '.pagebar'].forEach(function (selector) {
      var el = document.querySelector(selector);
      if (!el) return;
      I18n.translateDom(el);
      I18n.translateAttrs(el);
    });
    if (refs.langCode) refs.langCode.textContent = I18n.meta().short;
    if (refs.btnLang) {
      refs.btnLang.title = I18n.t('切换语言');
      refs.btnLang.setAttribute('aria-label', I18n.t('切换语言'));
    }
  }

  var MENU_ICONS = {
    create: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.4" y="3.4" width="13.2" height="13.2" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 6.8v6.4M6.8 10h6.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    blank: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="3" width="10" height="14" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.8 6.6h4.4M6.8 9.4h4.4M6.8 12.2h3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    template: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="3.2" width="5.8" height="5.8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="11" y="3.2" width="5.8" height="5.8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="3.2" y="11" width="5.8" height="5.8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M13.9 11.4v5.2M11.3 14h5.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    open: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6.5V4.8c0-.5.4-.8.8-.8h3.4l1.6 1.8h7.4c.5 0 .8.3.8.8v1.1M3 6.5h13.2c.6 0 1 .5.9 1l-1.3 6.6c-.1.5-.5.9-1 .9H4.2c-.5 0-.9-.4-1-.9L1.9 7.5c-.1-.5.4-1 .9-1Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    link: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.4 11.6a3.2 3.2 0 0 0 4.5 0l2.1-2.1a3.2 3.2 0 0 0-4.5-4.5L9.3 6.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M11.6 8.4a3.2 3.2 0 0 0-4.5 0l-2.1 2.1a3.2 3.2 0 0 0 4.5 4.5l1.2-1.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    save: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h9.2L16.5 6v10.2c0 .4-.4.8-.8.8H4.3c-.5 0-.8-.4-.8-.8V3.8c0-.5.5-.8.5-.8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M6.4 3.2v4h6.4v-4M6.4 16.8v-5.6h7.2v5.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    saveAs: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M7 16.8h8.2c.6 0 1.1-.5 1.1-1.1V7.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    download: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v8.6M6.8 8.8 10 12l3.2-3.2M4 13.4v2.2c0 .7.5 1.2 1.2 1.2h9.6c.7 0 1.2-.5 1.2-1.2v-2.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    clipboard: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4.2" y="4" width="11.6" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M7.6 4V2.8c0-.5.3-.8.8-.8h3.2c.5 0 .8.3.8.8V4M7.4 8.2h5.2M7.4 11h5.2M7.4 13.8h3.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    pageMd: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="2.8" width="9.6" height="12.4" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.6 6.4h4.4M6.6 9h4.4M12.6 14.2h4.2M14.7 12.1v4.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    upload: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 12.2V3.4M6.6 6.8 10 3.4l3.4 3.4M4 13.2v2.4c0 .7.5 1.2 1.2 1.2h9.6c.7 0 1.2-.5 1.2-1.2v-2.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    png: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="4" width="13.6" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="7.4" cy="7.8" r="1.3" fill="currentColor"/><path d="m4.6 14 3.9-4.2 2.7 2.7 1.9-1.7 2.4 3.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    svg: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3.5h8l4 4v9H4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M12 3.5v4h4M6.5 10h5M6.5 13h3.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M14.5 13.5v4M12.5 15.5h4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    html: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 3.5h13v13h-13z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="m8.2 7-3 3 3 3M11.8 7l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function appMenuItems() {
    var items = [
      {
        label: '新建工程',
        icon: MENU_ICONS.create,
        children: [
          { label: '空白工程', icon: MENU_ICONS.blank, action: function () { newProjectFlow(false); } },
          { label: '从模板创建', icon: MENU_ICONS.template, action: function () { newProjectFlow(true); } }
        ]
      },
      { label: '打开工程…', icon: MENU_ICONS.open, action: openProjectFlow }
    ];
    // 桌面版才能写 Windows 文件关联，浏览器版不显示该项
    if (window.mddDesktop && typeof window.mddDesktop.associateProjectFile === 'function') {
      items.push({ label: '将 .mdd 文件关联到本软件…', icon: MENU_ICONS.link, action: associateProjectFile });
    }
    if (!project) return items;
    // 无工程时隐藏与当前页/工程相关的操作，避免出现一排不可用项
    return items.concat([
      { sep: true },
      { label: '保存工程', icon: MENU_ICONS.save, action: function () { saveProject(false); } },
      { label: '另存为…', icon: MENU_ICONS.saveAs, action: function () { saveProject(true); } },
      { label: '导出工程到 .md', icon: MENU_ICONS.download, action: exportMdFlow },
      { label: '下载工程文件（.mdd）', icon: MENU_ICONS.download, action: downloadProjectFile },
      { label: '关闭工程', icon: MENU_ICONS.close, action: closeProjectFlow },
      { sep: true },
      // 页级操作：先导入后导出，导出按格式归入同一子菜单
      { label: '导入 Mermaid 到当前页…', icon: MENU_ICONS.upload, action: importMermaidPage },
      {
        label: '导出当前页',
        icon: MENU_ICONS.download,
        children: [
          { label: '导出页面到 .png', icon: MENU_ICONS.png, action: exportPNG },
          { label: '导出页面到 .svg', icon: MENU_ICONS.svg, action: exportSVG },
          { label: '导出页面到 .html', icon: MENU_ICONS.html, action: exportHTML },
          { label: '导出页面到 .md 文件', icon: MENU_ICONS.pageMd, action: downloadPageMermaidMd },
          { label: '导出页面到剪贴板（Mermaid）', icon: MENU_ICONS.clipboard, action: copyPageMermaid }
        ]
      }
    ]);
  }

  function selectForHit(hit) {
    if (!hit) return;
    if (hit.kind === 'lifeline') {
      select({ kind: 'participant', id: hit.id });
    } else if (hit.kind === 'participant' || hit.kind === 'message' || hit.kind === 'group') {
      select({ kind: hit.kind, id: hit.id });
    } else if (hit.kind === 'selfmsg') {
      select({ kind: 'message', id: hit.id });
    } else if (hit.kind === 'block') {
      select({ kind: 'group', id: hit.side || hit.id });
    } else if (hit.kind === 'divider') {
      select({ kind: 'divider', id: hit.id, groupId: hit.side });
    } else if (hit.kind === 'note') {
      select({ kind: 'note', id: hit.id });
    } else if (hit.kind === 'rect-bg') {
      select({ kind: 'rect', id: hit.id });
    }
  }

  /* ---------------- interactions ---------------- */

  function bindTooltips() {
    var tip = refs.toolTip;
    if (!tip) return;
    var timer = null;
    var current = null;

    function hideTip() {
      clearTimeout(timer);
      timer = null;
      current = null;
      tip.classList.remove('is-visible');
      tip.hidden = true;
    }

    function showTip(el) {
      var text = el.getAttribute('data-tip') || '';
      if (!text) return;
      tip.textContent = text;
      tip.hidden = false;
      tip.classList.remove('is-visible');
      var r = el.getBoundingClientRect();
      var left = r.left + r.width / 2 - tip.offsetWidth / 2;
      left = Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, left));
      var top = r.bottom + 8;
      if (top + tip.offsetHeight > window.innerHeight - 8) top = r.top - tip.offsetHeight - 8;
      tip.style.left = Math.round(left) + 'px';
      tip.style.top = Math.round(top) + 'px';
      requestAnimationFrame(function () { tip.classList.add('is-visible'); });
    }

    refs.toolbar.querySelectorAll('[title]').forEach(function (el) {
      el.setAttribute('data-tip', el.getAttribute('title'));
      el.setAttribute('aria-label', el.getAttribute('title'));
      el.removeAttribute('title');
    });

    document.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest('.toolbar [data-tip], .toolbar [title]');
      if (!el) { hideTip(); return; }
      if (el.hasAttribute('title')) {
        el.setAttribute('data-tip', el.getAttribute('title'));
        el.setAttribute('aria-label', el.getAttribute('title'));
        el.removeAttribute('title');
      }
      if (current === el) return;
      hideTip();
      current = el;
      timer = setTimeout(function () { if (current === el) showTip(el); }, 180);
    });
    document.addEventListener('pointerout', function (e) {
      var el = e.target.closest && e.target.closest('.toolbar [data-tip]');
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      hideTip();
    });
    window.addEventListener('scroll', hideTip, true);
    window.addEventListener('resize', hideTip);
    document.addEventListener('pointerdown', hideTip, true);
  }

  function bindEvents() {
    refs.svg.addEventListener('pointerdown', onPointerDown);
    refs.svg.addEventListener('contextmenu', onContextMenu);
    refs.svg.addEventListener('wheel', onWheel, { passive: false });
    refs.svg.addEventListener('pointermove', onSequenceHover);
    refs.svg.addEventListener('pointerleave', clearSequenceHover);

    refs.createTools.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-create]');
      if (!btn) return;
      var kind = btn.getAttribute('data-create');
      if (kind === 'participant') { addParticipant(); return; }
      if (kind === 'layer' && type === 'framework') {
        var layerParent = null;
        if (sel && sel.kind === 'node' && !multiSel.length) {
          var sn = nodeByIdSafe(sel.id);
          if (sn && sn.kind === 'layer') layerParent = sn;
        }
        addNode('layer', layerParent ? { x: layerParent.x + 40, y: layerParent.y + 40 } : worldCenter(), layerParent ? { containerId: layerParent.id } : {});
        return;
      }
      if (kind === 'module' && type === 'framework') {
        var moduleParent = null;
        if (sel && sel.kind === 'node' && !multiSel.length) {
          var mn = nodeByIdSafe(sel.id);
          if (mn && mn.kind === 'layer') moduleParent = mn;
        }
        addNode('module', moduleParent ? { x: moduleParent.x, y: moduleParent.y + 20 } : worldCenter(), moduleParent ? { containerId: moduleParent.id } : {});
        return;
      }
      if (kind === 'usecase') {
        var selectedBoundary = null;
        if (sel && sel.kind === 'node' && !multiSel.length) {
          var selectedNode = nodeByIdSafe(sel.id);
          if (selectedNode && selectedNode.kind === 'boundary') selectedBoundary = selectedNode;
        }
        if (!selectedBoundary) { toast('请先选中一个系统边界'); return; }
        addNode('usecase', { x: selectedBoundary.x, y: selectedBoundary.y + 20 }, { containerId: selectedBoundary.id });
        return;
      }
      if (kind.indexOf('seq-') === 0) {
        var center = worldCenter();
        if (kind === 'seq-note') S.createNoteAt(center, api);
        else if (kind === 'seq-rect') S.createRectAt(center, api);
        else S.createGroupAt(center, api, null, kind.slice(4));
        return;
      }
      addNode(kind, worldCenter());
    });

    refs.btnUndo.addEventListener('click', undo);
    refs.btnRedo.addEventListener('click', redo);
    refs.btnDelete.addEventListener('click', deleteSelection);
    refs.btnLayout.addEventListener('click', autoLayout);
    if (refs.alignTools) {
      refs.alignTools.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-align]');
        if (!btn) return;
        alignSelected(btn.getAttribute('data-align'));
      });
    }
    refs.btnTheme.addEventListener('click', switchTheme);
    refs.btnFit = $('btn-fit');
    refs.btnFit.addEventListener('click', function () { fitView(); });
    refs.btnZoomIn = $('btn-zoom-in');
    refs.btnZoomOut = $('btn-zoom-out');
    refs.btnZoomIn.addEventListener('click', function () {
      var rect = refs.wrap.getBoundingClientRect();
      applyZoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1.15);
    });
    refs.btnZoomOut.addEventListener('click', function () {
      var rect = refs.wrap.getBoundingClientRect();
      applyZoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1 / 1.15);
    });
    refs.btnZoomReset.addEventListener('click', function () {
      if (!state) return;
      var rect = refs.wrap.getBoundingClientRect();
      var center = toWorld({ clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
      state.view.k = 1;
      state.view.x = rect.width / 2 - center.x;
      state.view.y = rect.height / 2 - center.y;
      applyView();
      saveViewState();
    });

    refs.chkActivation.addEventListener('change', function () {
      showActivation = refs.chkActivation.checked;
      localStorage.setItem('mermaid-designer:activation', showActivation ? '1' : '0');
      renderAll();
    });

    refs.chkAutonumber.addEventListener('change', function () {
      if (!state) return;
      state.autonumber = refs.chkAutonumber.checked;
      renderAll();
      saveState();
    });

    refs.chkFlow.addEventListener('change', function () {
      showFlow = refs.chkFlow.checked;
      localStorage.setItem('mermaid-designer:flow', showFlow ? '1' : '0');
      renderAll();
    });

    $('btn-help').addEventListener('click', openHelpDialog);

    // 桌面外壳在双击 .mdd 或把文件拖到 EXE 上时推送过来
    if (window.mddDesktop && typeof window.mddDesktop.onExternalOpen === 'function') {
      window.mddDesktop.onExternalOpen(openProjectFromPayload);
    }

    refs.btnAppMenu.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    refs.btnAppMenu.addEventListener('click', toggleAppMenu);
    refs.btnLang.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    refs.btnLang.addEventListener('click', toggleLangMenu);
    refs.typeSwitch.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-type]');
      if (!btn) return;
      var next = btn.getAttribute('data-type');
      if (next === type) return;
      setType(next);
    });
    $('btn-empty-blank').addEventListener('click', function () { newProjectFlow(false); });
    $('btn-empty-template').addEventListener('click', function () { newProjectFlow(true); });
    $('btn-empty-open').addEventListener('click', openProjectFlow);
    refs.projectName.addEventListener('dblclick', renameProject);
    window.addEventListener('resize', hideMenu);
    bindPageTabs();

    document.addEventListener('pointerdown', function (e) {
      if (refs.menu.hidden) return;
      if (refs.menu.contains(e.target)) return;
      if (subMenuEl && subMenuEl.contains(e.target)) return;
      if (refs.btnAppMenu && refs.btnAppMenu.contains(e.target)) return;
      if (refs.btnLang && refs.btnLang.contains(e.target)) return;
      hideMenu();
    });

    // 点击自定义下拉面板或编辑器以外的区域时关闭下拉
    document.addEventListener('pointerdown', function (e) {
      if (!suggestState) return;
      if (suggestState.pop && suggestState.pop.contains(e.target)) return;
      if (editing && editing.el && editing.el.contains(e.target)) return;
      closeSuggest();
    });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', function (e) {
      if (e.code === 'Space') spaceDown = false;
    });
    window.addEventListener('blur', function () {
      spaceDown = false;
    });
    window.addEventListener('beforeunload', function (e) {
      flushSave();
      if (project && Project.anyDirty(project)) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  // 类图顶部单元格（类名 name / 注解 annotation）不参与单元格选中高亮，右键直接弹出类菜单。
  // 其中注解单元格也不响应双击编辑（由类右键菜单切换）；类名单元格仍支持双击原地重命名。
  function isClassHeaderCell(node, cellId) {
    return type === 'class' && node && node.kind === 'class' &&
      (cellId === 'name' || cellId === 'annotation');
  }
  function isClassAnnotationCell(node, cellId) {
    return type === 'class' && node && node.kind === 'class' && cellId === 'annotation';
  }

  function onPointerDown(e) {
    if (e.button === 2) return;
    if (!project || !state) return;
    if (!refs.modalRoot.hidden) return;
    hideMenu();
    if (editing) commitEditor();
    lastTap = lastTap || null;

    var chart = Charts[type];
    var hit = locate(e.target);
    var world = toWorld(e);
    if (hit && hit.kind === 'rowmove') {
      moveRowByHit(hit);
      return;
    }
    var headerCell = hit && hit.kind === 'cell' && isClassHeaderCell(Render.nodeById(state, hit.id), hit.cell);
    var annotationCell = hit && hit.kind === 'cell' && isClassAnnotationCell(Render.nodeById(state, hit.id), hit.cell);
    setActiveRow(hit && hit.kind === 'cell' && !headerCell ? { nodeId: hit.id, rowKey: Render.cellRowKey(hit.cell), cellId: hit.cell } : null);

    if (e.button === 0 && (e.ctrlKey || e.metaKey)) {
      if (!hit || hit.kind === 'bg') {
        beginMarquee(e, world, true);
        return;
      }
      var ctrlItem = selectionFromHit(hit);
      if (ctrlItem) {
        var isSelectedNode = chart.generic && ctrlItem.kind === 'node' &&
          (multiSel.some(function (i) { return i.kind === 'node' && i.id === ctrlItem.id; }) ||
           (sel && sel.kind === 'node' && sel.id === ctrlItem.id));
        if (isSelectedNode) {
          var selNode = Render.nodeById(state, ctrlItem.id);
          if (selNode) {
            beginNodeDrag(e, selNode, function () { toggleMultiSelection(ctrlItem); });
            return;
          }
        }
        toggleMultiSelection(ctrlItem);
        return;
      }
    }

    if (e.button === 1 || spaceDown) {
      e.preventDefault();
      beginPan(e);
      return;
    }

    var now = Date.now();
    var editable = false;
    if (hit && hit.id) {
      if (type === 'sequence') {
        editable = hit.kind === 'participant' || hit.kind === 'message' || hit.kind === 'selfmsg' ||
          hit.kind === 'group' || hit.kind === 'divider' || hit.kind === 'block' || hit.kind === 'note';
      } else {
        editable = hit.kind === 'node' || hit.kind === 'edge' || (hit.kind === 'cell' && !annotationCell);
      }
    }
    if (editable && lastTap && lastTap.id === hit.id && lastTap.kind === hit.kind &&
      (lastTap.cell || '') === (hit.cell || '') && lastTap.type === type && now - lastTap.time < 420) {
      lastTap = null;
      openQuickEdit(hit, e.clientX, e.clientY);
      return;
    }
    lastTap = editable ? { id: hit.id, kind: hit.kind, cell: hit.cell || '', time: now, type: type } : null;

    if (!chart.generic) {
      S.pointerDown(hit, world, e, api);
      return;
    }

    if (!hit || hit.kind === 'bg') {
      select(null);
      beginPan(e);
      return;
    }
    if (hit.kind === 'handle') {
      beginConnect(e, hit.id);
      return;
    }
    if (hit.kind === 'endpoint') {
      beginEndpoint(e, hit.id, hit.end);
      return;
    }
    if (hit.kind === 'edge-curve') {
      beginEdgeCurve(e, hit.id);
      return;
    }
    if (hit.kind === 'nresize') {
      beginNodeResize(e, hit);
      return;
    }
    if (hit.kind === 'cell') {
      var cellNode = Render.nodeById(state, hit.id);
      if (!cellNode) return;
      var inMultiCell = multiSel.some(function (i) { return i.kind === 'node' && i.id === cellNode.id; });
      if (!inMultiCell) select({ kind: 'node', id: cellNode.id });
      if (e.shiftKey) {
        beginConnect(e, cellNode.id);
        return;
      }
      beginNodeDrag(e, cellNode);
      return;
    }
    if (hit.kind === 'node') {
      var node = Render.nodeById(state, hit.id);
      if (!node) return;
      var inMulti = multiSel.some(function (i) { return i.kind === 'node' && i.id === node.id; });
      if (!inMulti) select({ kind: 'node', id: node.id });
      if (e.shiftKey) {
        beginConnect(e, node.id);
        return;
      }
      beginNodeDrag(e, node);
      return;
    }
    if (hit.kind === 'edge') {
      select({ kind: 'edge', id: hit.id });
    }
  }

  function onContextMenu(e) {
    e.preventDefault();
    if (!refs.modalRoot.hidden) return;
    if (editing) commitEditor();
    var hit = locate(e.target);
    var world = toWorld(e);
    var headerCell = hit && hit.kind === 'cell' && isClassHeaderCell(Render.nodeById(state, hit.id), hit.cell);
    setActiveRow(hit && hit.kind === 'cell' && !headerCell ? { nodeId: hit.id, rowKey: Render.cellRowKey(hit.cell), cellId: hit.cell } : null);

    if (type === 'sequence') {
      if (hit && hit.kind !== 'bg') selectForHit(hit);
      else select(null);
      showMenu(S.contextMenu(hit, world, api), e.clientX, e.clientY);
      return;
    }

    var chart = Charts[type];
    if (!hit || hit.kind === 'bg') {
      select(null);
      showMenu(chart.createMenu(state, world), e.clientX, e.clientY);
      return;
    }
    if (hit.kind === 'cell' || hit.kind === 'node') {
      var node = Render.nodeById(state, hit.id);
      if (!node) return;
      select({ kind: 'node', id: node.id });
      if (hit.kind === 'cell' && isClassHeaderCell(node, hit.cell)) {
        showMenu(chart.nodeMenu(state, node), e.clientX, e.clientY);
        return;
      }
      if (hit.kind === 'cell') {
        // 单元格均可双击原地编辑，因此右键菜单不再提供「编辑此单元格」，仅保留行级结构操作
        var cellItems = [];
        var rowOps = cellRowActions(node, hit.cell);
        if (rowOps.length) {
          cellItems.push.apply(cellItems, rowOps);
          cellItems.push({ sep: true });
        }
        cellItems.push({ label: '删除', danger: true, action: function () { deleteObject('node', node.id); } });
        showMenu(cellItems, e.clientX, e.clientY);
        return;
      }
      showMenu(chart.nodeMenu(state, node), e.clientX, e.clientY);
      return;
    }
    if (hit.kind === 'edge') {
      var edge = state.edges.find(function (x) { return x.id === hit.id; });
      if (!edge) return;
      select({ kind: 'edge', id: edge.id });
      showMenu(chart.edgeMenu(state, edge), e.clientX, e.clientY);
      return;
    }
  }

  function onWheel(e) {
    e.preventDefault();
    if (!refs.modalRoot.hidden) return;
    if (editing) commitEditor();
    hideMenu();
    var factor = Math.exp(-e.deltaY * 0.0015);
    applyZoomAt(e.clientX, e.clientY, factor);
  }

  function onKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (refs.modalRoot.hidden) saveProject(e.shiftKey);
      return;
    }
    var tag = document.activeElement ? document.activeElement.tagName : '';
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || (document.activeElement && document.activeElement.isContentEditable);
    if (typing) return;

    if (e.code === 'Space') {
      if (tag === 'BUTTON' || tag === 'A' || tag === 'SELECT') return;
      spaceDown = true;
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      if (!refs.modalRoot.hidden) {
        closeModal();
        return;
      }
      if (!refs.menu.hidden) {
        hideMenu();
        return;
      }
      if (editing) {
        cancelEditorSilently();
        renderAll();
        return;
      }
      select(null);
      return;
    }
    if (!refs.modalRoot.hidden) return;
    if (!project) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      selectAllElements();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (handleAlignShortcut(e)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (sel || multiSel.length) {
        e.preventDefault();
        deleteSelection();
      }
      return;
    }
    if (e.key === 'Enter' && sel) {
      e.preventDefault();
      editSelected();
    }
  }

  /* ---------------- layout ---------------- */

  function autoLayout() {
    var chart = Charts[type];
    if (!chart.autoLayout || !state) return;
    var body = document.createElement('p');
    body.className = 'empty-note';
    body.textContent = '自动排列会重新计算当前页所有要素的位置，可能覆盖手动调整；数据流曲线和端点锚点也会被重置。确认继续？';
    openModal({
      title: '自动排列',
      small: true,
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '继续排列',
          danger: true,
          onClick: function (close) {
            close();
            runAutoLayout();
          }
        }
      ]
    });
  }

  function runAutoLayout() {
    var chart = Charts[type];
    if (!chart.autoLayout) return;
    pushUndo();
    chart.autoLayout(state);
    if (type === 'sequence') {
      state.participants.forEach(function (p) {
        if (!isFinite(p.x)) p.x = 176;
      });
    }
    renderAll();
    saveState();
    toast('已自动排列');
  }

  /* ---------------- toast / modal ---------------- */

  function toast(message) {
    if (!message) return;
    refs.tip.textContent = I18n.t(message);
    refs.tip.hidden = false;
    if (tipTimer) clearTimeout(tipTimer);
    tipTimer = setTimeout(function () {
      refs.tip.hidden = true;
    }, 2000);
  }

  function closeModal() {
    refs.modalRoot.hidden = true;
    refs.modalRoot.innerHTML = '';
  }

  function openModal(options) {
    refs.modalRoot.innerHTML = '';
    refs.modalRoot.hidden = false;

    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    var modal = document.createElement('div');
    modal.className = 'modal' + (options.small ? ' small' : '');

    var head = document.createElement('div');
    head.className = 'modal-head';
    var title = document.createElement('h2');
    title.textContent = I18n.t(options.title);
    head.appendChild(title);
    if (options.subtitle) {
      var sub = document.createElement('span');
      sub.className = 'modal-sub';
      sub.textContent = I18n.t(options.subtitle);
      head.appendChild(sub);
    }
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', closeModal);
    head.appendChild(closeBtn);

    var body = document.createElement('div');
    body.className = 'modal-body';
    if (options.body) {
      body.appendChild(options.body);
      I18n.translateDom(body);
      I18n.translateAttrs(body);
    }

    var foot = document.createElement('div');
    foot.className = 'modal-foot';

    var actions = options.actions || [];
    actions.forEach(function (action) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn' + (action.primary ? ' primary' : '') + (action.danger ? ' danger' : '');
      btn.textContent = I18n.t(action.label);
      btn.addEventListener('click', function () {
        if (typeof action.onClick === 'function') action.onClick(closeModal);
        else closeModal();
      });
      foot.appendChild(btn);
    });

    modal.appendChild(head);
    modal.appendChild(body);
    if (actions.length) modal.appendChild(foot);
    refs.modalRoot.appendChild(backdrop);
    refs.modalRoot.appendChild(modal);

    backdrop.addEventListener('click', closeModal);
    modal.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    return { modal: modal, body: body, foot: foot };
  }

  /* ---------------- mermaid ---------------- */

  function pageMermaidText() {
    return Codec.wrap(Codec.toText(type, state));
  }

  function copyPageMermaid() {
    if (!project || !state) return;
    if (editing) commitEditor();
    var text;
    try {
      text = pageMermaidText();
    } catch (err) {
      toast('当前页暂不支持导出 Mermaid');
      return;
    }
    copyText(text, '已复制当前页 Mermaid 代码到剪贴板');
  }

  function downloadPageMermaidMd() {
    if (!project || !state) return;
    if (editing) commitEditor();
    var page = currentPage();
    var name = Project.sanitize((page && page.name) || Project.typeName(type)) + '.md';
    var text;
    try {
      text = pageMermaidText();
    } catch (err) {
      toast('当前页暂不支持导出 Mermaid');
      return;
    }
    saveExportText(name, text, 'text/markdown;charset=utf-8', EXPORT_FILTERS.md, '已导出当前页到 %s');
  }

  // 导入弹窗：优先自动读取剪贴板填入，也可手动粘贴后导入
  function importMermaidPage() {
    if (!project || !state) return;
    if (editing) commitEditor();
    var wrapper = document.createElement('div');
    var textarea = document.createElement('textarea');
    textarea.className = 'code-area';
    textarea.spellcheck = false;
    textarea.placeholder = '在此粘贴 Mermaid 代码块…';
    wrapper.appendChild(textarea);

    var errBox = document.createElement('div');
    errBox.className = 'form-error';
    errBox.hidden = true;

    var hint = document.createElement('p');
    hint.className = 'empty-note';
    hint.style.margin = '0 0 10px';
    hint.textContent = I18n.t('导入后将替换当前「%s」页面的内容。若代码的图表类型与当前页不一致，会提供一键切换到对应类型并导入。', I18n.t(Charts[type].name));

    var tools = document.createElement('div');
    tools.className = 'import-tools';
    var fillBtn = document.createElement('button');
    fillBtn.type = 'button';
    fillBtn.className = 'clip-btn';
    fillBtn.textContent = '从剪贴板填入';
    var pasteHint = document.createElement('span');
    pasteHint.className = 'empty-note';
    pasteHint.textContent = '或直接在输入框按 Ctrl+V 粘贴';
    tools.appendChild(fillBtn);
    tools.appendChild(pasteHint);

    var body = document.createElement('div');
    body.appendChild(hint);
    body.appendChild(tools);
    body.appendChild(wrapper);
    body.appendChild(errBox);

    function isBlankState(st) {
      if (!st) return true;
      if (Array.isArray(st.nodes) && st.nodes.length) return false;
      if (Array.isArray(st.edges) && st.edges.length) return false;
      if (Array.isArray(st.participants) && st.participants.length) return false;
      if (Array.isArray(st.messages) && st.messages.length) return false;
      if (Array.isArray(st.groups) && st.groups.length) return false;
      if (Array.isArray(st.notes) && st.notes.length) return false;
      if (Array.isArray(st.rects) && st.rects.length) return false;
      return true;
    }

    function showImportError(err) {
      errBox.innerHTML = '<strong>导入失败</strong>' + U.escapeHtml(err.message).replace(/\n/g, '<br>');
      var detected = err && err.detectedType;
      if (detected && detected !== type && Charts[detected]) {
        var wrapBtn = document.createElement('div');
        wrapBtn.style.marginTop = '10px';
        var switchBtn = document.createElement('button');
        switchBtn.type = 'button';
        switchBtn.className = 'btn primary';
        switchBtn.textContent = I18n.t('切换到「%s」并导入', I18n.t(Charts[detected].name));
        switchBtn.addEventListener('click', function () {
          runImport(detected, textarea.value, true);
        });
        wrapBtn.appendChild(switchBtn);
        errBox.appendChild(wrapBtn);
      }
      errBox.hidden = false;
    }

    function runImport(targetType, value, switching) {
      errBox.hidden = true;
      try {
        var next = Codec.fromText(targetType, value);
        var switched = false;
        if (targetType !== type) {
          setType(targetType);
          switched = true;
          if (!isBlankState(state)) {
            var pages = project.pages[targetType] || (project.pages[targetType] = []);
            var name = Project.uniquePageName(pages, Project.typeName(targetType) + ' ' + (pages.length + 1));
            var newPage = Project.makePage(targetType, name, false);
            pages.push(newPage);
            touchStructure();
            project.lastActive[targetType] = newPage.id;
            setType(targetType, { pageId: newPage.id });
          }
        }
        pushUndo();
        replaceState(next);
        sel = null;
        preview = null;
        hover = null;
        closeModal();
        renderAll();
        saveState();
        requestAnimationFrame(function () { fitView(); });
        if (switched || switching) toast(I18n.t('已切换到「%s」并导入', I18n.t(Charts[targetType].name)));
        else toast('已导入 Mermaid 代码');
      } catch (err) {
        showImportError(err);
      }
    }

    openModal({
      title: '导入 Mermaid 到当前页',
      subtitle: Charts[type].name,
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '导入并替换',
          primary: true,
          onClick: function () {
            runImport(type, textarea.value, false);
          }
        }
      ]
    });

    setTimeout(function () { textarea.focus(); }, 30);

    // 只在已获得剪贴板读取权限时静默填入；否则不主动申请，避免一打开弹窗就弹权限框
    function readClipboard(manual) {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        if (manual) pasteHint.textContent = '当前浏览器不支持读取剪贴板，请直接按 Ctrl+V 粘贴。';
        return;
      }
      navigator.clipboard.readText().then(function (text) {
        if (!text || !document.body.contains(textarea)) {
          if (manual) pasteHint.textContent = '剪贴板为空，请直接粘贴代码。';
          return;
        }
        if (!textarea.value.trim()) textarea.value = text;
        pasteHint.textContent = manual ? '已从剪贴板填入。' : '已从剪贴板填入，可直接导入。';
      }).catch(function () {
        if (manual) pasteHint.textContent = '未获得剪贴板权限，请在输入框中按 Ctrl+V 粘贴。';
      });
    }

    fillBtn.addEventListener('click', function () { readClipboard(true); });

    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'clipboard-read' }).then(function (status) {
        if (status.state === 'granted') readClipboard(false);
      }).catch(function () {
        /* 浏览器不支持该权限查询时保持静默，由用户手动粘贴 */
      });
    }
  }

  function copyText(text, successMessage) {
    var success = successMessage || '已复制到剪贴板';
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      ta.remove();
      toast(ok ? success : '复制失败，请手动选择文本复制');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast(success);
      }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------------- png ---------------- */

  // 页面导出的文件类型过滤器，只在桌面外壳的原生保存对话框里生效
  var EXPORT_FILTERS = {
    png: [{ name: 'PNG 图片', extensions: ['png'] }],
    svg: [{ name: 'SVG 图片', extensions: ['svg'] }],
    html: [{ name: 'HTML 页面', extensions: ['html'] }],
    md: [{ name: 'Markdown 文件', extensions: ['md'] }],
    mdd: [{ name: 'Mermaid 工程', extensions: ['mdd'] }]
  };

  // 页面导出统一收口：桌面版弹原生保存对话框，浏览器版走下载；成功后提示，取消时不提示
  function saveExportText(name, content, mime, filters, successLabel) {
    U.saveText(name, content, mime, filters).then(function (res) {
      if (!res || res.canceled) return;
      // 桌面版用户可在对话框里改名，提示按实际保存的文件名显示
      toast(I18n.t(successLabel, res.fileName || name));
    }, function (err) {
      toast(I18n.t('导出失败：%s', err && err.message ? err.message : err));
    });
  }

  function buildExportSvg() {
    if (!state) return null;
    var prevSel = sel;
    var prevHover = hover;
    var prevPreview = preview;
    sel = null;
    hover = null;
    preview = null;
    renderAll();

    var restore = function () {
      sel = prevSel;
      hover = prevHover;
      preview = prevPreview;
      renderAll();
    };

    var bb = null;
    try { bb = refs.viewport.getBBox(); } catch (e) { bb = null; }
    if (!bb || !bb.width || !bb.height) {
      restore();
      toast('当前画布为空，暂无可导出的内容');
      return null;
    }

    var pad = 42;
    var width = Math.ceil(bb.width + pad * 2);
    var height = Math.ceil(bb.height + pad * 2);
    var clone = refs.viewport.cloneNode(true);
    clone.removeAttribute('transform');
    Array.prototype.forEach.call(clone.querySelectorAll('.c-port, [data-hit="lifeline-resize"]'), function (port) {
      if (port.parentNode) port.parentNode.removeChild(port);
    });

    var out = U.svg('svg', {
      xmlns: U.NS,
      width: width,
      height: height,
      viewBox: (bb.x - pad) + ' ' + (bb.y - pad) + ' ' + width + ' ' + height
    });
    out.appendChild(refs.defs.cloneNode(true));
    out.appendChild(U.svg('rect', {
      x: bb.x - pad, y: bb.y - pad, width: width, height: height,
      fill: U.palette().exportBg || '#ffffff'
    }));
    out.appendChild(clone);
    return {
      xml: new XMLSerializer().serializeToString(out),
      width: width,
      height: height,
      restore: restore
    };
  }

  function exportSVG() {
    if (editing) commitEditor();
    var data = buildExportSvg();
    if (!data) return;
    var name = Project.sanitize((currentPage() && currentPage().name) || Project.typeName(type)) + '.svg';
    saveExportText(name, '<?xml version="1.0" encoding="UTF-8"?>\n' + data.xml, 'image/svg+xml;charset=utf-8', EXPORT_FILTERS.svg, '已导出 SVG');
    data.restore();
  }

  function exportHTML() {
    if (editing) commitEditor();
    var data = buildExportSvg();
    if (!data) return;
    var title = (currentPage() && currentPage().name) || Project.typeName(type);
    var bg = U.palette().exportBg || '#ffffff';
    var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + U.escapeHtml(title) + '</title><style>html,body{margin:0;min-height:100%;background:' + bg + ';}body{display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;}svg{max-width:100%;height:auto;display:block;}</style></head><body>' + data.xml + '</body></html>';
    saveExportText(Project.sanitize(title) + '.html', html, 'text/html;charset=utf-8', EXPORT_FILTERS.html, '已导出 HTML');
    data.restore();
  }

  function exportPNG() {
    if (editing) commitEditor();
    var data = buildExportSvg();
    if (!data) return;
    var name = Project.sanitize((currentPage() && currentPage().name) || Project.typeName(type)) + '.png';
    var width = data.width;
    var height = data.height;
    var exportBg = U.palette().exportBg || '#ffffff';
    var xml = data.xml;

    var img = new Image();
    img.onload = function () {
      var scale = 2;
      var canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = exportBg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          data.restore();
          if (!blob) {
            toast('PNG 导出失败');
            return;
          }
          U.saveBlob(name, blob, EXPORT_FILTERS.png).then(function (res) {
            if (!res || res.canceled) return;
            toast('已导出 PNG');
          }, function (err) {
            toast(I18n.t('导出失败：%s', err && err.message ? err.message : err));
          });
        }, 'image/png');
      } else {
        toast('当前浏览器不支持 PNG 导出');
        data.restore();
      }
    };
    img.onerror = function () {
      toast('PNG 导出失败');
      data.restore();
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }

  /* ---------------- help / clear ---------------- */

  function openHelpDialog() {
    var body = document.createElement('div');
    body.innerHTML = [
      '<div class="help-grid">',
      '<div class="help-card wide"><h4>工程 <span class="help-badge">.mdd</span></h4><p>左上角菜单可新建、打开、保存、另存为、导出和关闭工程。首次保存需选择目录，工具会在其中创建「工程名」文件夹与「工程名.mdd」文件。</p></div>',
      '<div class="help-card wide"><h4>画布页 <span class="help-badge">多页</span></h4><p>底部页签切换画布页；双击重命名，右键可新建、删除、左右移动。有未保存更改时，工程名与页签显示红色 *。</p></div>',
      '<div class="help-card"><h4>层次图 <span class="help-badge">树形</span></h4><p>右键新建节点或添加子节点，拖动边缘圆点建立层级。</p></div>',
      '<div class="help-card"><h4>用例图 <span class="help-badge">参与者 / 用例</span></h4><p>右键创建参与者、用例和系统边界，拖动圆点建立关联。</p></div>',
      '<div class="help-card wide"><h4>时序图 <span class="help-badge">生命线 / 消息</span></h4><p>从一条生命线拖到另一条创建消息，拖回自身创建自调用；右键空白处可在该时间位置创建分组，下方内容会自动后移。分组支持 loop / alt / par 类型与分割线。</p></div>',
      '<div class="help-card"><h4>数据流图 <span class="help-badge">实体 / 过程 / 存储</span></h4><p>右键创建外部实体、处理过程和存储，拖动圆点建立数据流。</p></div>',
      '<div class="help-card"><h4>框架图 <span class="help-badge">层 / 模块</span></h4><p>右键创建层；在层内右键添加模块，拖动圆点建立调用或数据流。</p></div>',
      '</div>',
      '<div class="help-section"><h3>AI Agent Skill 包</h3>',
      '<p class="help-skill-note">为 AI 助手提供本工具可导入的 Mermaid 格式规范与校验脚本，并支持生成、读取、校验与修复 .mdd 工程文件（多图表类型、多画布页与自动布局），可保存为插件目录供 Agent 直接加载。</p>',
      '<div class="help-skill-actions"><button type="button" class="btn primary" id="btn-save-skill">保存 Skill 包到目录</button></div>',
      '</div>',
      '<div class="help-section"><h3>通用操作</h3><ul>',
      '<li>双击图形或连线编辑文字；Delete 键删除选中项</li>',
      '<li>选中数据流图 / 框架图 / 用例图的连线后，两端圆点可在图形边缘微调落点；拖到其他图形上松手即改接起点或终点，松手处不是可连接的图形则保持原连接</li>',
      '<li>滚轮缩放；按住空格或鼠标中键平移画布；Ctrl+Z 撤销，Ctrl+Y 重做</li>',
      '<li>Ctrl+S 保存，Ctrl+Shift+S 另存为；刷新后自动恢复本地草稿</li>',
      '<li>浏览器会在选择文件、写盘、读取剪贴板时请求一次授权，这是浏览器限制；导入 Mermaid 也可用 Ctrl+V 粘贴</li>',
      '</ul></div>'
    ].join('');
    openModal({ title: '使用帮助', body: body, actions: [{ label: '知道了', primary: true }] });
    var saveSkillBtn = body.querySelector('#btn-save-skill');
    if (saveSkillBtn) {
      saveSkillBtn.addEventListener('click', function () {
        closeModal();
        saveSkillPack();
      });
    }
  }

  function clearChart() {
    var body = document.createElement('p');
    body.className = 'empty-note';
    body.textContent = I18n.t('将清空当前「%s」的所有内容，此操作可以撤销。', I18n.t(Charts[type].name));
    openModal({
      title: '清空画布',
      small: true,
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '清空',
          danger: true,
          onClick: function (close) {
            pushUndo();
            replaceState(Charts[type].createEmpty());
            sel = null;
            preview = null;
            close();
            renderAll();
            saveState();
            toast('已清空画布');
          }
        }
      ]
    });
  }

  /* ---------------- api for sequence ---------------- */

  var api = {
    state: function () { return state; },
    select: select,
    pushUndo: pushUndo,
    render: renderAll,
    persist: saveState,
    startDrag: startDrag,
    beginPan: beginPan,
    setPreview: function (value) { preview = value; },
    setHover: function (value) { hover = value; },
    openEditor: openEditor,
    mutate: mutate,
    edit: editObject,
    deleteObject: deleteObject,
    addParticipant: addParticipant,
    autoLayout: autoLayout,
    fitView: fitView,
    clearChart: clearChart,
    toast: toast
  };

  global.App = {
    mutate: mutate,
    addNode: addNode,
    showDropHintBox: showDropHintBox,
    clearDropHint: clearDropHint,
    addParticipant: addParticipant,
    deleteObject: deleteObject,
    editObject: editObject,
    autoLayout: autoLayout,
    fitView: fitView,
    clearChart: clearChart,
    toast: toast,
    select: select,
    findFreeSpot: findFreeSpot,
    getState: function () { return state; },
    getType: function () { return type; },
    getProject: function () { return project; },
    getLocation: function () { return location; },
    getCurrentPage: currentPage,
    newProject: newProjectFlow,
    openProject: openProjectFlow,
    closeProject: closeProjectFlow,
    saveProject: saveProject,
    exportMarkdown: exportMdFlow,
    addPage: addPage,
    renamePage: renamePage,
    deletePage: deletePage,
    movePage: movePage,
    reorderPage: reorderPage,
    switchPage: switchPage,
    setType: setType
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
