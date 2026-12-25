/* 本文件由 agent-skill/gen-pack.mjs 从 js/render.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;
  var I18n = global.I18n || { t: function (s) { return s; } };
  var labelCache = new Map();
  var geomCache = new Map();

  var ACCENT = '#2f6fed';
  var LINE = '#5b78a8';
  var TEXT = '#25324a';
  var LABEL = '#43546c';

  function accentColor() {
    return U.palette().accent || ACCENT;
  }

  function ensureDefs(svgRoot) {
    var defs = svgRoot.querySelector('#canvas-defs');
    if (!defs || defs.getAttribute('data-ready') === '1') return;
    defs.setAttribute('data-ready', '1');

    var mk = function (id, fill, stroke, sw, path, size) {
      var marker = U.svg('marker', {
        id: id,
        viewBox: '0 0 10 10',
        refX: '9',
        refY: '5',
        markerWidth: String(size || 14),
        markerHeight: String(size || 14),
        markerUnits: 'userSpaceOnUse',
        orient: 'auto'
      });
      marker.appendChild(U.svg('path', {
        d: path,
        fill: fill,
        stroke: stroke || 'none',
        'stroke-width': sw || 0,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
      defs.appendChild(marker);
    };

    mk('mk-arrow', LINE, null, 0, 'M0,2 L9,5 L0,8 Z', 16);
    mk('mk-open', 'none', LINE, 1.4, 'M1,2 L9,5 L1,8', 14);
    mk('mk-hollow', '#ffffff', LINE, 1.2, 'M0,2 L9,5 L0,8 Z', 14);

    var mks = function (id, inner, size) {
      var marker = U.svg('marker', {
        id: id,
        viewBox: '0 0 14 14',
        refX: '12',
        refY: '7',
        markerWidth: String(size || 16),
        markerHeight: String(size || 16),
        markerUnits: 'userSpaceOnUse',
        orient: 'auto-start-reverse'
      });
      inner.forEach(function (attrs) {
        marker.appendChild(typeof attrs === 'string' ? parsePath(attrs) : U.svg(attrs.tag || 'path', attrs));
      });
      defs.appendChild(marker);
    };
    function parsePath(d) {
      return U.svg('path', { d: d, fill: 'none', stroke: LINE, 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }
    mks('mk-tri', [
      { d: 'M1,1 L12,7 L1,13 Z', fill: '#ffffff', stroke: LINE, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }
    ], 16);
    mks('mk-diamond', [
      { d: 'M1,7 L6,2 L12,7 L6,12 Z', fill: LINE, stroke: LINE, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }
    ], 15);
    mks('mk-diamond-hollow', [
      { d: 'M1,7 L6,2 L12,7 L6,12 Z', fill: '#ffffff', stroke: LINE, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }
    ], 15);
    mks('mk-arrow-open', [
      { d: 'M1,1 L12,7 L1,13', fill: 'none', stroke: LINE, 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ], 15);
    mks('mk-circle', [
      { tag: 'circle', cx: '6', cy: '7', r: '4', fill: '#ffffff', stroke: LINE, 'stroke-width': 1.4 }
    ], 15);
    mks('mk-cross', [
      { d: 'M2,2 L12,12 M12,2 L2,12', fill: 'none', stroke: LINE, 'stroke-width': 1.6, 'stroke-linecap': 'round' }
    ], 14);
    mks('mk-bar', [
      { d: 'M10,2 V12', fill: 'none', stroke: LINE, 'stroke-width': 1.5, 'stroke-linecap': 'round' }
    ], 14);
    mks('mk-bar2', [
      { d: 'M7,2 V12 M11,2 V12', fill: 'none', stroke: LINE, 'stroke-width': 1.5, 'stroke-linecap': 'round' }
    ], 14);
    mks('mk-er-one', [
      { d: 'M7,2 V12 M11,2 V12', fill: 'none', stroke: LINE, 'stroke-width': 1.5, 'stroke-linecap': 'round' }
    ], 15);
    mks('mk-er-zero-one', [
      { tag: 'circle', cx: '4', cy: '7', r: '3', fill: '#ffffff', stroke: LINE, 'stroke-width': 1.3 },
      { d: 'M10,2 V12', fill: 'none', stroke: LINE, 'stroke-width': 1.5, 'stroke-linecap': 'round' }
    ], 16);
    mks('mk-er-one-many', [
      { d: 'M0,7 L11,2 M0,7 L11,7 M0,7 L11,12 M4,2 V12', fill: 'none', stroke: LINE, 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
    ], 16);
    mks('mk-er-zero-many', [
      { d: 'M0,7 L10,2 M0,7 L10,7 M0,7 L10,12', fill: 'none', stroke: LINE, 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      { tag: 'circle', cx: '4', cy: '7', r: '2.8', fill: '#ffffff', stroke: LINE, 'stroke-width': 1.3 }
    ], 16);

    var bigArrow = U.svg('marker', {
      id: 'mk-arrow-seq',
      viewBox: '0 0 10 10',
      refX: '9',
      refY: '5',
      markerWidth: '18',
      markerHeight: '18',
      markerUnits: 'userSpaceOnUse',
      orient: 'auto'
    });
    bigArrow.appendChild(U.svg('path', {
      d: 'M0,2 L9,5 L0,8 Z',
      fill: LINE,
      stroke: 'none',
      'stroke-linejoin': 'round'
    }));
    defs.appendChild(bigArrow);

    syncMarkers();
  }

  function markerPaint(id, fill, stroke) {
    var defs = document.getElementById('canvas-defs');
    var marker = defs && defs.querySelector('#' + id);
    var path = marker && marker.querySelector('path');
    if (!path) return;
    path.setAttribute('fill', fill);
    path.setAttribute('stroke', stroke || 'none');
  }

  function paintMarkerAll(id, fill, stroke) {
    var defs = document.getElementById('canvas-defs');
    var marker = defs && defs.querySelector('#' + id);
    if (!marker) return;
    Array.prototype.forEach.call(marker.children, function (child) {
      if (child.tagName.toLowerCase() === 'circle') {
        child.setAttribute('fill', fill);
        child.setAttribute('stroke', stroke);
      } else {
        if (child.getAttribute('fill') !== 'none') child.setAttribute('fill', fill);
        child.setAttribute('stroke', stroke);
      }
    });
  }

  function syncMarkers() {
    var pal = U.palette();
    markerPaint('mk-arrow', pal.marker, null);
    markerPaint('mk-open', 'none', pal.marker);
    markerPaint('mk-hollow', pal.gripFill, pal.marker);
    markerPaint('mk-arrow-seq', pal.seqMsg, null);
    paintMarkerAll('mk-tri', pal.gripFill, pal.marker);
    paintMarkerAll('mk-diamond', pal.marker, pal.marker);
    paintMarkerAll('mk-diamond-hollow', pal.gripFill, pal.marker);
    paintMarkerAll('mk-arrow-open', 'none', pal.marker);
    paintMarkerAll('mk-circle', pal.gripFill, pal.marker);
    paintMarkerAll('mk-cross', 'none', pal.marker);
    paintMarkerAll('mk-bar', 'none', pal.marker);
    paintMarkerAll('mk-bar2', 'none', pal.marker);
    paintMarkerAll('mk-er-one', 'none', pal.marker);
    paintMarkerAll('mk-er-zero-one', pal.gripFill, pal.marker);
    paintMarkerAll('mk-er-one-many', 'none', pal.marker);
    paintMarkerAll('mk-er-zero-many', pal.gripFill, pal.marker);
  }

  function clear(layers) {
    ['groups', 'activation', 'edges', 'nodes', 'overlay'].forEach(function (name) {
      var root = layers[name];
      if (!root) return;
      while (root.firstChild) root.removeChild(root.firstChild);
    });
    labelCache.clear();
    geomCache.clear();
  }

  function bboxOf(node) {
    return {
      x: node.x - node.w / 2,
      y: node.y - node.h / 2,
      w: node.w,
      h: node.h
    };
  }

  function shapeOf(chart, node) {
    if (node && node.shape) return node.shape;
    var cfg = chart.nodeKinds[node.kind];
    return cfg && cfg.shape ? cfg.shape : 'rect';
  }

  function keyTextOf(field) {
    if (Array.isArray(field.keys)) return field.keys.join(', ');
    return field.keys ? String(field.keys) : '';
  }

  function entityLayout(node) {
    var fields = node.fields || [];
    var pad = 10;
    var headerH = 34;
    var rowH = 24;
    var size = 12.5;
  var typeW = 44, nameW = 58, keyW = 34, commentW = 0;
  fields.forEach(function (f) {
    var t = (f.type || '') + (f.optional ? '?' : '');
    typeW = Math.max(typeW, U.measure(t, size));
    nameW = Math.max(nameW, U.measure(f.name || '', size));
    keyW = Math.max(keyW, U.measure(keyTextOf(f), size, 600));
    if (f.comment) commentW = Math.max(commentW, U.measure(f.comment, size));
  });
  if (fields.length) {
    // 空注释单元格会显示“注释”占位提示，占位宽度也要计入列宽，否则占位文字会溢出实体框
    commentW = Math.max(commentW, U.measure(I18n.t('注释'), size) + 8);
  }
    var headerTextW = U.measure(node.text || '', 13.5, 600);
    var contentW = Math.max(headerTextW + pad * 2, typeW + nameW + keyW + (commentW ? commentW + 12 : 0) + pad * 2 + (commentW ? 26 : 18));
    var w = Math.max(170, Math.ceil(contentW));
    var rows = fields.length;
    var h = headerH + (rows ? rows * rowH + 8 : 8);
    var x = node.x - w / 2;
    var y = node.y - h / 2;
    var cells = [];
    cells.push({ id: 'name', x: x + 6, y: y + 4, w: w - 12, h: headerH - 8, text: node.text || '', kind: 'title' });
    var colType = x + pad;
    var colName = colType + typeW + 10;
    var colKey = colName + nameW + 10;
    var colComment = colKey + keyW + 12;
    var rowsOut = [];
    fields.forEach(function (f, i) {
      var ry = y + headerH + i * rowH;
      var t = (f.type || '') + (f.optional ? '?' : '');
      var k = keyTextOf(f);
      cells.push({ id: 'field:' + i + ':type', x: colType, y: ry, w: typeW + 8, h: rowH, text: t });
      cells.push({ id: 'field:' + i + ':name', x: colName, y: ry, w: nameW + 8, h: rowH, text: f.name || '' });
      cells.push({ id: 'field:' + i + ':keys', x: colKey, y: ry, w: keyW + 8, h: rowH, text: k });
      cells.push({ id: 'field:' + i + ':comment', x: colComment, y: ry, w: Math.max(30, x + w - pad - colComment), h: rowH, text: f.comment || '' });
      rowsOut.push({ y: ry, field: f, i: i });
    });
    return {
      w: Math.ceil(w), h: h, headerH: headerH, rowH: rowH,
      x: x, y: y, cells: cells, rows: rowsOut,
      cols: { type: colType, name: colName, keys: colKey, comment: colComment },
      colW: { type: typeW, name: nameW, keys: keyW, comment: Math.max(30, x + w - pad - colComment) }
    };
  }

  // 单元格所属“行”的键：ER 字段 field:0:type/name/keys/comment 归为 field:0，
  // 类图属性/方法 attr:0 / method:0 各自成行。标题等非行单元格原样返回。
  function cellRowKey(cellId) {
    var m = cellId.match(/^field:\d+/);
    if (m) return m[0];
    m = cellId.match(/^(?:attr|method):\d+/);
    if (m) return m[0];
    return cellId;
  }

  // 行级上下移动按钮数据：根据行键解析出列表名与索引，供 ▲▼ 按钮与点击处理共用
  function rowMoveInfo(node, rowKey) {
    var m = /^(field|attr|method):(\d+)$/.exec(rowKey);
    if (!m) return null;
    var kind = m[1];
    var idx = parseInt(m[2], 10);
    var listName = kind === 'field' ? 'fields' : kind === 'attr' ? 'attributes' : 'methods';
    var list = node[listName];
    if (!Array.isArray(list)) return null;
    return { kind: kind, idx: idx, total: list.length };
  }

  // 在活动行右侧绘制 ▲▼ 上下移动按钮：始终成对绘制保持对称，
  // 顶部/底部越界方向使用灰色并标记禁用（不可点击）。
  function drawRowMoveButtons(g, node, layout, cell, rk, info) {
    var bx = layout.x + layout.w + 12;   // 按钮中心 x：节点右边缘外侧
    var cy = cell.y + cell.h / 2;         // 行中心 y
    var canUp = info.idx > 0;
    var canDown = info.idx < info.total - 1;
    var pal = U.palette();
    var muted = pal.edge || '#aab4c4';    // 禁用按钮的灰色（随明暗主题自适应）
    function btn(centerY, dir, enabled) {
      var grp = U.svg('g', {
        'data-hit': 'rowmove',
        'data-id': node.id,
        'data-row': rk,
        'data-dir': String(dir),
        'data-disabled': enabled ? '0' : '1',
        opacity: enabled ? '1' : '0.55'
      });
      grp.appendChild(U.svg('rect', {
        x: bx - 7, y: centerY - 7, width: 14, height: 14, rx: 4,
        fill: pal.gripFill,
        stroke: enabled ? accentColor() : muted,
        'stroke-width': 1.3,
        'pointer-events': 'all'
      }));
      var tipY = centerY + (dir < 0 ? -3.6 : 3.6);
      var baseY = centerY + (dir < 0 ? 3.2 : -3.2);
      grp.appendChild(U.svg('path', {
        d: 'M' + bx + ' ' + tipY + ' L' + (bx - 3.8) + ' ' + baseY + ' L' + (bx + 3.8) + ' ' + baseY + ' Z',
        fill: enabled ? accentColor() : muted,
        'pointer-events': 'none'
      }));
      g.appendChild(grp);
    }
    btn(cy - 9, -1, canUp);
    btn(cy + 9, 1, canDown);
  }

  // 高亮当前活动行：让用户在单击/右键某一行时明确知道正在操作哪一行
  function drawActiveRowHighlight(g, layout, node, opts) {
    if (!opts || !opts.activeRow || opts.activeRow.nodeId !== node.id) return;
    var rk = opts.activeRow.rowKey;
    for (var i = 0; i < layout.cells.length; i++) {
      var cell = layout.cells[i];
      if (cellRowKey(cell.id) === rk) {
        g.appendChild(U.svg('rect', {
          x: layout.x + 6,
          y: cell.y,
          width: Math.max(4, layout.w - 12),
          height: cell.h,
          rx: 3,
          fill: accentColor(),
          'fill-opacity': 0.12,
          stroke: 'none',
          'pointer-events': 'none'
        }));
        var info = rowMoveInfo(node, rk);
        if (info) drawRowMoveButtons(g, node, layout, cell, rk, info);
        return;
      }
    }
  }

  // —— 类图成员（属性/方法）分列解析与序列化 ——
  var CLASS_SCOPES = [
    { value: '+', label: '+ 公有' },
    { value: '-', label: '- 私有' },
    { value: '#', label: '# 受保护' },
    { value: '~', label: '~ 包内' },
    { value: '$', label: '$ 静态' },
    { value: '*', label: '* 抽象' }
  ];

  var TYPE_SUGGESTIONS = ['string', 'int', 'number', 'float', 'double', 'boolean', 'bool', 'void', 'date', 'datetime', 'object', 'array', 'list', 'map', 'char', 'long', 'decimal', 'any'];
  // void 仅作为返回类型合法，不能作为属性类型或形参类型，故属性/形参建议剔除 void
  var VALUE_TYPES = TYPE_SUGGESTIONS.filter(function (t) { return t !== 'void'; });

  // 从单个形参里提取类型：`Order order` / `order: Order` / `Order` 均得到 `Order`
  function classParamType(p) {
    p = String(p == null ? '' : p).trim();
    if (!p) return '';
    var ci = p.indexOf(':');
    if (ci >= 0) return p.slice(ci + 1).trim();
    var sp = p.indexOf(' ');
    if (sp >= 0) return p.slice(0, sp).trim();
    return p;
  }

  // 解析一条属性/方法字符串为分列结构：属性 {method:false, scope, name, type}，
  // 方法 {method:true, scope, name, params[], returnType}。
  // 尽量按行内特定符号（+/-/#/~/$/* 作用域、冒号分隔类型、括号分隔形参、逗号分隔形参）拆解；
  // 无法拆分的部分整体落到“名称”单元格，保证不会丢内容。
  function classParseMember(line) {
    var s = String(line == null ? '' : line).trim();
    if (!s) return { method: false, scope: '', name: '', type: '', params: [], returnType: '' };
    var scope = '';
    var rest = s;
    var sm = s.match(/^([+\-#~$*])\s*(.*)$/);
    if (sm) { scope = sm[1]; rest = sm[2].trim(); }
    var open = rest.indexOf('(');
    if (open >= 0) {
      var name = rest.slice(0, open).trim();
      var close = rest.indexOf(')', open);
      if (close < 0) {
        // 括号不闭合：整体当作方法名
        return { method: true, scope: scope, name: rest || s, params: [], returnType: '', type: '' };
      }
      var paramsStr = rest.slice(open + 1, close);
      var after = rest.slice(close + 1);
      var returnType = after.replace(/^:\s*/, '').trim();
      var params = paramsStr ? paramsStr.split(',').map(classParamType).filter(function (p) { return !!p; }) : [];
      return { method: true, scope: scope, name: name || rest, params: params, returnType: returnType, type: '' };
    }
    var ci = rest.indexOf(':');
    var name, type;
    if (ci >= 0) { name = rest.slice(0, ci).trim(); type = rest.slice(ci + 1).trim(); }
    else { name = rest.trim(); type = ''; }
    return { method: false, scope: scope, name: name || rest, type: type, params: [], returnType: '' };
  }

  // 把分列结构序列化回属性/方法字符串
  function classSerializeMember(m) {
    var s = (m.scope ? m.scope + ' ' : '') + (m.name || '');
    if (m.method) {
      s += '(' + (m.params || []).join(', ') + ')';
      if (m.returnType) s += ': ' + m.returnType;
    } else {
      if (m.type) s += ': ' + m.type;
    }
    return s;
  }

  function classLayout(node) {
    var attrs = node.attributes || [];
    var methods = node.methods || [];
    var pad = 12;
    var rowH = 22;
    var size = 12.5;
    var nameW = U.measure(node.text || '', 14, 600);
    var annW = node.annotation ? U.measure('<<' + node.annotation + '>>', 12, 400) : 0;
    var headerW = Math.max(nameW, annW);

    var attrMems = attrs.map(classParseMember);
    var methMems = methods.map(classParseMember);
    var allMems = attrMems.concat(methMems);

    // 分列宽度：scope / name / 第3列(属性type或方法params) / 第4列(方法returnType)
    var scopeW = 0, memNameW = 0, col3W = 0, col4W = 0;
    allMems.forEach(function (m) {
      if (m.scope) scopeW = Math.max(scopeW, U.measure(m.scope, size, 600));
      memNameW = Math.max(memNameW, U.measure(m.name || '', size));
      if (m.method) {
        col3W = Math.max(col3W, U.measure('(' + (m.params || []).join(', ') + ')', size));
        col4W = Math.max(col4W, U.measure(m.returnType || '', size));
      } else {
        col3W = Math.max(col3W, U.measure(m.type || '', size));
      }
    });
    // 空类型/形参/返回类型的占位提示也计入列宽，避免占位文字溢出
    if (allMems.length) {
      var placeW3 = U.measure(I18n.t('类型'), size) + 6;
      col3W = Math.max(col3W, placeW3);
      if (methMems.length) {
        var placeW4 = U.measure(I18n.t('返回'), size) + 6;
        col4W = Math.max(col4W, placeW4);
      }
    }

    var gap = 8;
    var colScope = 0;                       // 相对内容区起点
    var scopeColW = scopeW ? scopeW + 10 : 0;
    var colName = scopeColW ? scopeColW + gap : 0;
    var col3 = colName + (memNameW ? memNameW + gap : 0);
    var col4 = col3 + (col3W ? col3W + gap : 0);
    var contentW = col4 + col4W;

    var w = Math.max(170, Math.ceil(Math.max(headerW, contentW) + pad * 2 + 4));
    var headerH = node.annotation ? 48 : 36;
    var attrH = attrs.length ? attrs.length * rowH + 10 : 18;
    var methH = methods.length ? methods.length * rowH + 10 : 18;
    var h = headerH + attrH + methH;
    var x = node.x - w / 2;
    var y = node.y - h / 2;
    var cx = x + pad;                        // 内容区起点
    var cells = [];
    cells.push({ id: 'name', x: x + 6, y: y + (node.annotation ? 22 : 4), w: w - 12, h: 24, text: node.text || '', kind: 'title' });
    if (node.annotation) {
      cells.push({ id: 'annotation', x: x + 6, y: y + 2, w: w - 12, h: 20, text: '<<' + node.annotation + '>>', kind: 'annotation' });
    }
    var attrTop = y + headerH;
    attrMems.forEach(function (m, i) {
      var ry = attrTop + 4 + i * rowH;
      cells.push({ id: 'attr:' + i + ':scope', x: cx + colScope, y: ry, w: scopeColW, h: rowH, text: m.scope || '', kind: 'scope' });
      cells.push({ id: 'attr:' + i + ':name', x: cx + colName, y: ry, w: memNameW, h: rowH, text: m.name || '', kind: 'name' });
      cells.push({ id: 'attr:' + i + ':type', x: cx + col3, y: ry, w: col3W, h: rowH, text: m.type || '', kind: 'type' });
    });
    var methodTop = attrTop + attrH;
    methMems.forEach(function (m, i) {
      var ry = methodTop + 4 + i * rowH;
      cells.push({ id: 'method:' + i + ':scope', x: cx + colScope, y: ry, w: scopeColW, h: rowH, text: m.scope || '', kind: 'scope' });
      cells.push({ id: 'method:' + i + ':name', x: cx + colName, y: ry, w: memNameW, h: rowH, text: m.name || '', kind: 'name' });
      cells.push({ id: 'method:' + i + ':params', x: cx + col3, y: ry, w: col3W, h: rowH, text: '(' + (m.params || []).join(', ') + ')', kind: 'params' });
      cells.push({ id: 'method:' + i + ':returnType', x: cx + col4, y: ry, w: col4W, h: rowH, text: m.returnType || '', kind: 'returnType' });
    });
    return {
      w: Math.ceil(w), h: h, headerH: headerH, attrTop: attrTop, methodTop: methodTop,
      attrH: attrH, methH: methH, x: x, y: y, cells: cells, attrs: attrs, methods: methods
    };
  }

  function fitNode(node, cfg) {
    if (!cfg || cfg.shape === 'boundary' || cfg.shape === 'layer') return;
    var shape = node.shape || cfg.shape || 'rect';
    if (shape === 'start' || shape === 'end' || shape === 'forkbar' || shape === 'state-fork' || shape === 'noop') {
      return;
    }
    if (shape === 'entityCard') {
      var el = entityLayout(node);
      node.w = el.w;
      node.h = el.h;
      return;
    }
    if (shape === 'umlClass') {
      var cl = classLayout(node);
      node.w = cl.w;
      node.h = cl.h;
      return;
    }
    if (shape === 'choice') {
      var cw = Math.max(cfg.w || 44, 44);
      node.w = cw;
      node.h = cw;
      return;
    }
    var size = cfg.textSize || 14;
    var pad = cfg.pad || 28;
    var maxW = cfg.maxTextW || 320;
    var text = String(node.text == null ? '' : node.text);
    var lh = Math.round(size * 1.45);
    var natural = 0;
    text.split('\n').forEach(function (p) {
      natural = Math.max(natural, U.measure(p, size));
    });
    var baseW = cfg.w || 140;
    var width = Math.min(maxW, Math.max(baseW, natural + pad));

    if (cfg.shape === 'circle') {
      var linesC = U.wrapText(text, Math.max(30, width - 40), size);
      var needC = 0;
      linesC.forEach(function (l) { needC = Math.max(needC, U.measure(l, size)); });
      var d = Math.max(cfg.w || 100, needC + 44, linesC.length * lh + 46);
      d = Math.min(d, maxW + 70);
      node.w = d;
      node.h = d;
    } else if (cfg.shape === 'actor') {
      node.w = Math.max(cfg.w || 64, Math.min(156, natural + 14));
      var linesA = U.wrapText(text, node.w - 8, size);
      node.h = Math.max(cfg.h || 96, 78 + linesA.length * lh + 8);
    } else if (cfg.shape === 'ellipse') {
      var linesE = U.wrapText(text, Math.max(50, width - 48), size);
      var needE = 0;
      linesE.forEach(function (l) { needE = Math.max(needE, U.measure(l, size)); });
      node.w = Math.min(maxW, Math.max(cfg.w || 160, needE + 58));
      node.h = Math.max(cfg.h || 72, linesE.length * lh + 34);
    } else {
      node.w = width;
      var linesR = U.wrapText(text, node.w - pad, size);
      node.h = Math.max(cfg.h || 52, linesR.length * lh + Math.round(pad * 0.9));
    }
  }

  function anchoredBorderPoint(node, shape, anchor, tx, ty) {
    if (!anchor || !isFinite(anchor.x) || !isFinite(anchor.y) || (!anchor.x && !anchor.y)) {
      return borderPoint(node, shape, tx, ty);
    }
    return borderPoint(node, shape, node.x + anchor.x, node.y + anchor.y);
  }

  // 射线与凸多边形（顶点相对节点中心）边界的最近正参数 t；无交点返回 Infinity。
  function rayPolygonT(verts, dx, dy) {
    var best = Infinity;
    for (var i = 0; i < verts.length; i++) {
      var a = verts[i];
      var b = verts[(i + 1) % verts.length];
      var ex = b[0] - a[0], ey = b[1] - a[1];
      var det = ex * dy - dx * ey;
      if (Math.abs(det) < 1e-9) continue;
      var tt = (ex * a[1] - a[0] * ey) / det;
      var uu = (dx * a[1] - dy * a[0]) / det;
      if (tt >= 0 && uu >= 0 && uu <= 1 && tt < best) best = tt;
    }
    return best;
  }

  function borderPoint(node, shape, tx, ty) {
    var dx = tx - node.x;
    var dy = ty - node.y;
    if (!dx && !dy) return { x: node.x, y: node.y };
    var t;
    if (shape === 'ellipse') {
      var rx = Math.max(1, node.w / 2);
      var ry = Math.max(1, node.h / 2);
      t = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
    } else if (shape === 'circle' || shape === 'start' || shape === 'end' || shape === 'doublecircle') {
      var rr = Math.max(1, Math.min(node.w, node.h) / 2);
      t = rr / Math.hypot(dx, dy);
    } else if (shape === 'diamond' || shape === 'choice') {
      // 菱形（判断）四边都是斜边，用 L1 范数求射线与菱形边的交点，
      // 否则按矩形边界计算会让连线端点落在斜边外侧，出现“空悬”。
      var hwD = Math.max(1, node.w / 2);
      var hhD = Math.max(1, node.h / 2);
      t = 1 / (Math.abs(dx) / hwD + Math.abs(dy) / hhD);
    } else if (shape === 'parallelogram' || shape === 'io' || shape === 'parallelogram-alt') {
      // 平行四边形（输入/输出）上下为斜边，按矩形边界算会让端点落在斜边外侧而“空悬”。
      var pw = Math.min(22, node.h * 0.4);
      var pAlt = shape === 'parallelogram-alt';
      t = rayPolygonT(pAlt
        ? [[-node.w / 2, -node.h / 2], [node.w / 2 - pw, -node.h / 2], [node.w / 2, node.h / 2], [-node.w / 2 + pw, node.h / 2]]
        : [[-node.w / 2 + pw, -node.h / 2], [node.w / 2, -node.h / 2], [node.w / 2 - pw, node.h / 2], [-node.w / 2, node.h / 2]], dx, dy);
    } else if (shape === 'hex' || shape === 'hexagon') {
      // 六边形左右为斜边，同样避免端点空悬。
      var hx6 = Math.min(24, node.h * 0.35);
      t = rayPolygonT([[-node.w / 2 + hx6, -node.h / 2], [node.w / 2 - hx6, -node.h / 2], [node.w / 2, 0], [node.w / 2 - hx6, node.h / 2], [-node.w / 2 + hx6, node.h / 2], [-node.w / 2, 0]], dx, dy);
    } else if (shape === 'trapezoid' || shape === 'manual' || shape === 'trapezoid-alt') {
      // 梯形上下为斜边。
      var trW = Math.min(24, node.h * 0.4);
      var trAlt = shape === 'trapezoid-alt';
      t = rayPolygonT(trAlt
        ? [[-node.w / 2, -node.h / 2], [node.w / 2, -node.h / 2], [node.w / 2 - trW, node.h / 2], [-node.w / 2 + trW, node.h / 2]]
        : [[-node.w / 2 + trW, -node.h / 2], [node.w / 2 - trW, -node.h / 2], [node.w / 2, node.h / 2], [-node.w / 2, node.h / 2]], dx, dy);
    } else if (shape === 'asymmetric') {
      // 非对称多边形右侧内收为斜边。
      var asW = Math.min(22, node.h * 0.35);
      t = rayPolygonT([[-node.w / 2, -node.h / 2], [node.w / 2 - asW, -node.h / 2], [node.w / 2, 0], [node.w / 2 - asW, node.h / 2], [-node.w / 2, node.h / 2]], dx, dy);
    } else {
      var hw = node.w / 2;
      var hh = node.h / 2;
      var tx1 = dx ? hw / Math.abs(dx) : Infinity;
      var ty1 = dy ? hh / Math.abs(dy) : Infinity;
      t = Math.min(tx1, ty1);
    }
    if (!isFinite(t)) {
      var hwF = node.w / 2;
      var hhF = node.h / 2;
      t = Math.min(dx ? hwF / Math.abs(dx) : Infinity, dy ? hhF / Math.abs(dy) : Infinity);
    }
    return { x: node.x + dx * t, y: node.y + dy * t };
  }

  function nodeById(st, id) {
    var list = st.nodes || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function edgeGeom(chart, st, edge, live) {
    var a = nodeById(st, edge.from);
    var b = nodeById(st, edge.to);
    if (!a || !b) return null;
    var cfg = chart.edgeKinds[edge.kind] || {};
    var aShape = shapeOf(chart, a);
    var bShape = shapeOf(chart, b);
    var dashed = edge.dashed != null ? !!edge.dashed : !!cfg.dashed;
    var p1;
    var p2;
    var d;
    var label;

    if (a.id === b.id) {
      var lx = a.x + a.w / 2;
      var ly1 = a.y - 16;
      var ly2 = a.y + 16;
      p1 = { x: lx, y: ly1 };
      p2 = { x: lx, y: ly2 };
      d = 'M' + lx + ',' + ly1 +
        ' C' + (lx + 74) + ',' + (ly1 - 44) + ' ' + (lx + 74) + ',' + (ly2 + 44) +
        ' ' + lx + ',' + ly2;
      label = { x: lx + 66, y: a.y };
      return { d: d, p1: p1, p2: p2, label: label, dashed: dashed, cfg: cfg, a: a, b: b };
    }

    if (cfg.route === 'tree') {
      p1 = { x: a.x, y: a.y + a.h / 2 };
      p2 = { x: b.x, y: b.y - b.h / 2 };
      var midY = (p1.y + p2.y) / 2;
      if (Math.abs(p1.x - p2.x) < 1.5) {
        d = 'M' + p1.x + ',' + p1.y + ' L' + p2.x + ',' + p2.y;
      } else {
        d = 'M' + p1.x + ',' + p1.y +
          ' C' + p1.x + ',' + midY + ' ' + p2.x + ',' + midY +
          ' ' + p2.x + ',' + p2.y;
      }
      label = { x: (p1.x + p2.x) / 2, y: midY };
      return { d: d, p1: p1, p2: p2, label: label, dashed: dashed, cfg: cfg, a: a, b: b };
    }

    var supportsAnchor = chart.id === 'dfd' || chart.id === 'framework' || chart.id === 'usecase' ||
      chart.id === 'flowchart' || chart.id === 'state' || chart.id === 'er' || chart.id === 'class';
    p1 = anchoredBorderPoint(a, aShape, supportsAnchor ? edge.fromAnchor : null, b.x, b.y);
    p2 = anchoredBorderPoint(b, bShape, supportsAnchor ? edge.toAnchor : null, a.x, a.y);
    // 拖动端点时这一端直接停在光标处，另一端仍贴在图形边框上
    if (live) {
      if (live.end === 'from') p1 = { x: live.point.x, y: live.point.y };
      else p2 = { x: live.point.x, y: live.point.y };
    }

    var reverse = null;
    if (cfg.route !== 'curve' && cfg.route !== 'tree') {
      for (var ri = 0; ri < (st.edges || []).length; ri++) {
        var cand = st.edges[ri];
        if (cand.id !== edge.id && cand.from === edge.to && cand.to === edge.from) {
          reverse = cand;
          break;
        }
      }
    }
    if (reverse && !live) {
      // 双向连线：线条与箭头各自沿法线偏移 6px，避免两个方向完全重叠
      var rvx = p2.x - p1.x;
      var rvy = p2.y - p1.y;
      var rlen = Math.hypot(rvx, rvy) || 1;
      var nx = -rvy / rlen * 6;
      var ny = rvx / rlen * 6;
      p1 = { x: p1.x + nx, y: p1.y + ny };
      p2 = { x: p2.x + nx, y: p2.y + ny };
    }

    if (cfg.route === 'curve') {
      var mx = (p1.x + p2.x) / 2;
      var my = (p1.y + p2.y) / 2;
      var dx = p2.x - p1.x;
      var dy = p2.y - p1.y;
      var len = Math.hypot(dx, dy) || 1;
      var off = cfg.curveOffset != null ? cfg.curveOffset : 24;
      var cx = mx - (dy / len) * off;
      var cy = my + (dx / len) * off;
      d = 'M' + p1.x + ',' + p1.y + ' Q' + cx + ',' + cy + ' ' + p2.x + ',' + p2.y;
      label = {
        x: 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x,
        y: 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y
      };
    } else if (!live && supportsAnchor && edge.curve && isFinite(edge.curve.x) && isFinite(edge.curve.y)) {
      var ccx = edge.curve.x;
      var ccy = edge.curve.y;
      d = 'M' + p1.x + ',' + p1.y + ' Q' + ccx + ',' + ccy + ' ' + p2.x + ',' + p2.y;
      label = {
        x: 0.25 * p1.x + 0.5 * ccx + 0.25 * p2.x,
        y: 0.25 * p1.y + 0.5 * ccy + 0.25 * p2.y
      };
    } else {
      d = 'M' + p1.x + ',' + p1.y + ' L' + p2.x + ',' + p2.y;
      label = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    }

    return { d: d, p1: p1, p2: p2, label: label, dashed: dashed, cfg: cfg, a: a, b: b };
  }

  function markerUrl(marker) {
    if (!marker || marker === 'none') return null;
    if (/^url\(/.test(marker)) return marker;
    if (marker === 'arrow') return 'url(#mk-arrow)';
    if (marker === 'open') return 'url(#mk-open)';
    if (marker === 'hollow') return 'url(#mk-hollow)';
    if (marker === 'triangle') return 'url(#mk-tri)';
    if (marker === 'diamond') return 'url(#mk-diamond)';
    if (marker === 'diamond-hollow') return 'url(#mk-diamond-hollow)';
    if (marker === 'arrow-open') return 'url(#mk-arrow-open)';
    if (marker === 'circle') return 'url(#mk-circle)';
    if (marker === 'cross') return 'url(#mk-cross)';
    if (marker === 'bar') return 'url(#mk-bar)';
    if (marker === 'bar2') return 'url(#mk-bar2)';
    if (marker === 'er-one') return 'url(#mk-er-one)';
    if (marker === 'er-zero-one') return 'url(#mk-er-zero-one)';
    if (marker === 'er-one-many') return 'url(#mk-er-one-many)';
    if (marker === 'er-zero-many') return 'url(#mk-er-zero-many)';
    return null;
  }

  function addText(parent, x, y, text, size, weight, fill, anchor) {
    var t = U.svg('text', {
      x: x,
      y: y,
      'font-size': size || 14,
      'font-weight': weight || 400,
      'font-family': U.FONT,
      fill: fill || TEXT,
      'text-anchor': anchor || 'middle'
    });
    t.textContent = text;
    parent.appendChild(t);
    return t;
  }

  function isSelected(sel, opts, kind, id) {
    if (sel && sel.kind === kind && sel.id === id) return true;
    var multi = opts && opts.multi;
    if (multi) {
      for (var i = 0; i < multi.length; i++) {
        if (multi[i].kind === kind && multi[i].id === id) return true;
      }
    }
    return false;
  }

  function applyCssStyle(target, css) {
    if (!css || typeof css !== 'object') return target;
    var keys = Object.keys(css);
    keys.forEach(function (k) {
      var v = String(css[k] == null ? '' : css[k]).trim();
      if (!v) return;
      var lk = k.toLowerCase();
      if (lk === 'fill') target.fill = v;
      else if (lk === 'stroke') target.stroke = v;
      else if (lk === 'color') target.textFill = v;
      else if (lk === 'stroke-width') {
        var n = parseFloat(v);
        if (isFinite(n)) target.strokeWidth = n;
      } else if (lk === 'stroke-dasharray') {
        if (v === 'none' || v === '0') target.dash = '';
        else target.dash = v.replace(/,/g, ' ');
      } else if (lk === 'font-size') {
        var fs = parseFloat(v);
        if (isFinite(fs)) target.textSize = fs;
      } else if (lk === 'font-weight') {
        target.textWeight = v === 'bold' ? 600 : (parseInt(v, 10) || target.textWeight);
      } else if (lk === 'opacity') {
        var op = parseFloat(v);
        if (isFinite(op)) target.opacity = op;
      } else if (lk === 'font-style') {
        target.fontStyle = v;
      }
    });
    return target;
  }

  function shapeStrokeAttrs(style, strokeColor, strokeW, extra) {
    var attrs = {
      fill: style.fill,
      stroke: strokeColor,
      'stroke-width': strokeW
    };
    if (style.dash) attrs['stroke-dasharray'] = style.dash;
    if (extra) Object.keys(extra).forEach(function (k) { attrs[k] = extra[k]; });
    return attrs;
  }

  function drawCellGroup(parent, node, cell, style, opts, kind) {
    var cg = U.svg('g', {
      'data-hit': 'cell',
      'data-id': node.id,
      'data-cell': cell.id,
      'class': 'node-cell' + (kind ? ' node-cell-' + kind : '')
    });
    cg.appendChild(U.svg('rect', {
      x: cell.x, y: cell.y, width: Math.max(4, cell.w), height: Math.max(4, cell.h),
      fill: 'rgba(0,0,0,0)', stroke: 'none', 'pointer-events': 'all'
    }));
    var size = style.textSize, weight = style.textWeight || 400, anchor = 'start';
    var tx = cell.x + 4;
    var ty = cell.y + cell.h / 2 + size * 0.35;
    var fill = style.textFill;
    if (kind === 'title') {
      size = (style.textSize || 14) + 0.5;
      weight = 600;
      anchor = 'middle';
      tx = cell.x + cell.w / 2;
      ty = cell.y + cell.h / 2 + size * 0.35;
    } else if (kind === 'annotation') {
      size = Math.max(11, (style.textSize || 14) - 1.5);
      weight = 400;
      anchor = 'middle';
      tx = cell.x + cell.w / 2;
      ty = cell.y + cell.h / 2 + size * 0.35;
      fill = U.palette().label;
    } else if (kind === 'scope') {
      anchor = 'middle';
      tx = cell.x + cell.w / 2;
      weight = 600;
      fill = accentColor();
    } else if (kind === 'keys') {
      weight = 600;
    } else if (kind === 'type' || kind === 'params' || kind === 'returnType') {
      fill = U.palette().label;
    }
    var text = U.svg('text', {
      x: tx, y: ty,
      'font-size': size,
      'font-weight': weight,
      'font-family': U.FONT,
      fill: fill,
      'text-anchor': anchor,
      'pointer-events': 'none'
    });
    if (style.fontStyle === 'italic' || kind === 'annotation') text.setAttribute('font-style', 'italic');
    var shown = cell.text || '';
    // 空单元格显示占位提示，让用户知道这里可双击编辑
    var placeholder = '';
    if (!shown && kind !== 'title' && kind !== 'annotation' && kind !== 'scope') {
      if (kind === 'name') placeholder = I18n.t('名称');
      else if (kind === 'type') placeholder = I18n.t('类型');
      else if (kind === 'returnType') placeholder = I18n.t('返回');
      else {
        var pm = /^field:\d+:(type|name|keys|comment)$/.exec(cell.id);
        if (pm) placeholder = I18n.t({ type: '类型', name: '字段名', keys: '键', comment: '注释' }[pm[1]]);
      }
      if (placeholder) {
        shown = placeholder;
        text.setAttribute('fill', U.palette().label);
        text.setAttribute('opacity', '0.42');
        text.setAttribute('font-style', 'italic');
        text.setAttribute('font-weight', '400');
      }
    }
    // 活动单元格：在整行高亮的基础上，文本本身也用强调色，明确当前操作的是哪一个单元格
    if (opts && opts.activeRow && opts.activeRow.nodeId === node.id && opts.activeRow.cellId === cell.id) {
      text.setAttribute('fill', accentColor());
      text.setAttribute('opacity', '1');
    }
    text.textContent = shown;
    cg.appendChild(text);
    parent.appendChild(cg);
  }

  function drawNode(chart, st, node, sel, layer, opts) {
    var cfg = chart.nodeKinds[node.kind] || {};
    var style = {
      fill: cfg.fill || '#ffffff',
      stroke: cfg.stroke || '#9db4d6',
      textFill: cfg.textFill || TEXT,
      textSize: cfg.textSize || 14
    };
    if (typeof chart.styleNode === 'function') {
      var extra = chart.styleNode(node, st) || {};
      Object.keys(extra).forEach(function (k) { style[k] = extra[k]; });
    }
    applyCssStyle(style, node.style);

    var isContainer = !!(chart.containerKinds && chart.containerKinds[node.kind] && st.nodes.some(function (c) { return c.containerId === node.id; }));
    var selected = isSelected(sel, opts, 'node', node.id);
    var hovered = !!(opts && opts.hover && opts.hover.kind === 'node' && opts.hover.id === node.id);

    var g = U.svg('g', {
      'data-hit': 'node',
      'data-id': node.id,
      'class': 'node' + (selected ? ' is-selected' : '') + (hovered ? ' is-hovered' : '')
    });
    if (node.link && (node.link.url || node.link.tooltip)) {
      var ttl = node.link.tooltip || node.link.url;
      if (ttl) g.appendChild(U.svg('title', { text: ttl }));
    }
    if (style.opacity != null) g.setAttribute('opacity', style.opacity);

    var x = node.x - node.w / 2;
    var y = node.y - node.h / 2;
    var w = node.w;
    var h = node.h;
    var shape = node.shape || cfg.shape || 'rect';
    var hideLabel = !!(opts && opts.editId === node.id && !opts.editCell);
    if (U.theme() === 'dark') {
      style.fill = U.darkFill(style.fill);
      style.stroke = U.darkStroke(style.stroke);
      style.textFill = U.darkText(style.textFill);
      if (!style.strokeWidth) style.strokeWidth = 1.4;
    }
    var sw = style.strokeWidth || 1.6;
    // 选中时高亮图形自身的轮廓（描边变强调色并加粗），不再在外面套一个框
    var strokeColor = selected ? accentColor() : style.stroke;
    var strokeW = selected ? Math.max(sw + 0.8, 2.4) : sw;

    if (shape === 'rect') {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, strokeW, { x: x, y: y, width: w, height: h, rx: 4 })));
    } else if (shape === 'roundrect' || shape === 'state') {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, strokeW, { x: x, y: y, width: w, height: h, rx: shape === 'state' ? 14 : 10 })));
    } else if (shape === 'boundary') {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, selected ? strokeW : 1.4, { x: x, y: y, width: w, height: h, rx: 12, 'stroke-dasharray': '8 6' })));
    } else if (shape === 'layer') {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, selected ? strokeW : 1.4, { x: x, y: y, width: w, height: h, rx: 14 })));
    } else if (shape === 'ellipse') {
      g.appendChild(U.svg('ellipse', shapeStrokeAttrs(style, strokeColor, strokeW, { cx: node.x, cy: node.y, rx: w / 2, ry: h / 2 })));
    } else if (shape === 'circle' || shape === 'start') {
      g.appendChild(U.svg('circle', shapeStrokeAttrs(style, strokeColor, strokeW, { cx: node.x, cy: node.y, r: Math.min(w, h) / 2 })));
    } else if (shape === 'end' || shape === 'doublecircle') {
      var rr = Math.min(w, h) / 2;
      g.appendChild(U.svg('circle', shapeStrokeAttrs(style, strokeColor, strokeW, { cx: node.x, cy: node.y, r: rr })));
      g.appendChild(U.svg('circle', {
        cx: node.x, cy: node.y, r: Math.max(3, rr - 5),
        fill: shape === 'end' ? strokeColor : 'none', stroke: strokeColor, 'stroke-width': Math.max(1.4, sw * 0.8)
      }));
      if (shape === 'end') g.appendChild(U.svg('circle', {
        cx: node.x, cy: node.y, r: Math.max(2, rr * 0.52),
        fill: strokeColor, stroke: strokeColor, 'stroke-width': 1.2
      }));
    } else if (shape === 'store') {
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h, rx: 2,
        fill: style.fill, stroke: 'none'
      }));
      g.appendChild(U.svg('path', {
        d: 'M' + (x + 0.8) + ',' + y + ' H' + (x + w) + ' M' + (x + 0.8) + ',' + (y + h) + ' H' + (x + w),
        fill: 'none', stroke: strokeColor, 'stroke-width': selected ? strokeW : 1.6
      }));
      g.appendChild(U.svg('path', {
        d: 'M' + (x + 0.8) + ',' + y + ' V' + (y + h),
        fill: 'none', stroke: strokeColor, 'stroke-width': selected ? strokeW + 1.6 : 3.2
      }));
    } else if (shape === 'cylinder') {
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h, rx: 2,
        fill: style.fill, stroke: 'none'
      }));
      g.appendChild(U.svg('path', {
        d: 'M' + x + ',' + (y + 10) + ' V' + (y + h - 6) +
          ' C' + x + ',' + (y + h + 4) + ' ' + (x + w) + ',' + (y + h + 4) + ' ' + (x + w) + ',' + (y + h - 6) +
          ' V' + (y + 10),
        fill: 'none', stroke: strokeColor, 'stroke-width': selected ? strokeW : 1.6
      }));
      g.appendChild(U.svg('ellipse', {
        cx: node.x, cy: y + 10, rx: w / 2, ry: 10,
        fill: style.fill, stroke: strokeColor, 'stroke-width': selected ? strokeW : 1.6
      }));
    } else if (shape === 'stadium') {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, strokeW, { x: x, y: y, width: w, height: h, rx: h / 2 })));
    } else if (shape === 'subroutine') {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, strokeW, { x: x, y: y, width: w, height: h, rx: 4 })));
      var ix = Math.min(12, w * 0.12);
      g.appendChild(U.svg('path', { d: 'M' + (x + ix) + ',' + y + ' V' + (y + h) + ' M' + (x + w - ix) + ',' + y + ' V' + (y + h), fill: 'none', stroke: strokeColor, 'stroke-width': Math.max(1.2, strokeW * 0.75) }));
    } else if (shape === 'diamond' || shape === 'choice') {
      g.appendChild(U.svg('polygon', shapeStrokeAttrs(style, strokeColor, strokeW, {
        points: node.x + ',' + y + ' ' + (x + w) + ',' + node.y + ' ' + node.x + ',' + (y + h) + ' ' + x + ',' + node.y
      })));
    } else if (shape === 'hex' || shape === 'hexagon') {
      var hx = Math.min(24, h * 0.35);
      g.appendChild(U.svg('polygon', shapeStrokeAttrs(style, strokeColor, strokeW, {
        points: (x + hx) + ',' + y + ' ' + (x + w - hx) + ',' + y + ' ' + (x + w) + ',' + node.y + ' ' + (x + w - hx) + ',' + (y + h) + ' ' + (x + hx) + ',' + (y + h) + ' ' + x + ',' + node.y
      })));
    } else if (shape === 'parallelogram' || shape === 'io' || shape === 'parallelogram-alt') {
      var px = Math.min(22, h * 0.4);
      var pts = shape === 'parallelogram-alt'
        ? [x, y, x + w - px, y, x + w, y + h, x + px, y + h]
        : [x + px, y, x + w, y, x + w - px, y + h, x, y + h];
      g.appendChild(U.svg('polygon', shapeStrokeAttrs(style, strokeColor, strokeW, { points: pts.join(',') })));
    } else if (shape === 'trapezoid' || shape === 'manual' || shape === 'trapezoid-alt') {
      var tx2 = Math.min(24, h * 0.4);
      var tpts = shape === 'trapezoid-alt'
        ? [x, y, x + w, y, x + w - tx2, y + h, x + tx2, y + h]
        : [x + tx2, y, x + w - tx2, y, x + w, y + h, x, y + h];
      g.appendChild(U.svg('polygon', shapeStrokeAttrs(style, strokeColor, strokeW, { points: tpts.join(',') })));
    } else if (shape === 'asymmetric') {
      var ax = Math.min(22, h * 0.35);
      g.appendChild(U.svg('polygon', shapeStrokeAttrs(style, strokeColor, strokeW, {
        points: x + ',' + y + ' ' + (x + w - ax) + ',' + y + ' ' + (x + w) + ',' + node.y + ' ' + (x + w - ax) + ',' + (y + h) + ' ' + x + ',' + (y + h)
      })));
    } else if (shape === 'doc' || shape === 'document') {
      g.appendChild(U.svg('path', shapeStrokeAttrs(style, strokeColor, strokeW, {
        d: 'M' + x + ',' + y + ' H' + (x + w) + ' V' + (y + h - 12) +
          ' C' + (x + w * 0.7) + ',' + (y + h + 4) + ' ' + (x + w * 0.3) + ',' + (y + h - 28) + ' ' + x + ',' + (y + h - 10) + ' Z'
      })));
    } else if (shape === 'folder') {
      g.appendChild(U.svg('path', shapeStrokeAttrs(style, strokeColor, strokeW, {
        d: 'M' + x + ',' + y + ' H' + (x + w * 0.42) + ' L' + (x + w * 0.5) + ',' + (y + 9) + ' H' + (x + w) + ' V' + (y + h) + ' H' + x + ' Z'
      })));
    } else if (shape === 'cloud') {
      g.appendChild(U.svg('path', shapeStrokeAttrs(style, strokeColor, strokeW, {
        d: 'M' + (x + w * 0.22) + ',' + (y + h * 0.78) +
          ' C' + (x - 4) + ',' + (y + h * 0.78) + ' ' + (x - 2) + ',' + (y + h * 0.42) + ' ' + (x + w * 0.2) + ',' + (y + h * 0.4) +
          ' C' + (x + w * 0.16) + ',' + (y + 2) + ' ' + (x + w * 0.48) + ',' + (y - 4) + ' ' + (x + w * 0.56) + ',' + (y + h * 0.24) +
          ' C' + (x + w * 0.78) + ',' + (y + 2) + ' ' + (x + w + 6) + ',' + (y + h * 0.38) + ' ' + (x + w * 0.82) + ',' + (y + h * 0.54) +
          ' C' + (x + w + 6) + ',' + (y + h * 0.84) + ' ' + (x + w * 0.7) + ',' + (y + h + 2) + ' ' + (x + w * 0.6) + ',' + (y + h * 0.84) +
          ' C' + (x + w * 0.46) + ',' + (y + h + 8) + ' ' + (x + w * 0.28) + ',' + (y + h + 2) + ' ' + (x + w * 0.22) + ',' + (y + h * 0.78) + ' Z'
      })));
    } else if (shape === 'card') {
      var cn = Math.min(16, w * 0.25);
      g.appendChild(U.svg('path', shapeStrokeAttrs(style, strokeColor, strokeW, {
        d: 'M' + (x + cn) + ',' + y + ' H' + (x + w) + ' V' + (y + h) + ' H' + x + ' V' + (y + cn) + ' Z'
      })));
    } else if (shape === 'note') {
      var fold = Math.min(14, Math.min(w, h) * 0.24);
      g.appendChild(U.svg('path', shapeStrokeAttrs(style, strokeColor, strokeW, {
        d: 'M' + x + ',' + y + ' H' + (x + w - fold) + ' L' + (x + w) + ',' + (y + fold) + ' V' + (y + h) + ' H' + x + ' Z'
      })));
      g.appendChild(U.svg('path', {
        d: 'M' + (x + w - fold) + ',' + y + ' V' + (y + fold) + ' H' + (x + w),
        fill: 'none', stroke: strokeColor, 'stroke-width': Math.max(1.2, strokeW * 0.75)
      }));
    } else if (shape === 'forkbar') {
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h, rx: Math.min(3, h / 2),
        fill: selected ? accentColor() : style.stroke, stroke: strokeColor, 'stroke-width': 1
      }));
    } else if (shape === 'actor') {
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h,
        fill: 'rgba(0,0,0,0)',
        'pointer-events': 'all'
      }));
      var top = y + 8;
      var figStroke = strokeColor;
      var figW = selected ? strokeW : 1.7;
      g.appendChild(U.svg('circle', {
        cx: node.x, cy: top + 11, r: 9,
        fill: style.fill, stroke: figStroke, 'stroke-width': figW
      }));
      g.appendChild(U.svg('path', {
        d: 'M' + node.x + ',' + (top + 20) + ' V' + (top + 46) +
          ' M' + (node.x - 16) + ',' + (top + 28) + ' H' + (node.x + 16) +
          ' M' + node.x + ',' + (top + 46) + ' L' + (node.x - 13) + ',' + (top + 66) +
          ' M' + node.x + ',' + (top + 46) + ' L' + (node.x + 13) + ',' + (top + 66),
        fill: 'none', stroke: figStroke, 'stroke-width': figW,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }));
    } else if (shape === 'entityCard' || shape === 'umlClass') {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, selected ? strokeW : 1.5, { x: x, y: y, width: w, height: h, rx: shape === 'entityCard' ? 6 : 3 })));
      if (shape === 'entityCard') {
        var el = entityLayout(node);
        g.appendChild(U.svg('path', {
          d: 'M' + x + ',' + (y + el.headerH) + ' H' + (x + w),
          fill: 'none', stroke: strokeColor, 'stroke-width': Math.max(1, sw * 0.85)
        }));
      } else {
        var cl = classLayout(node);
        g.appendChild(U.svg('path', {
          d: 'M' + x + ',' + cl.attrTop + ' H' + (x + w) + ' M' + x + ',' + cl.methodTop + ' H' + (x + w),
          fill: 'none', stroke: strokeColor, 'stroke-width': Math.max(1, sw * 0.85)
        }));
      }
    } else if (node.kind === 'module' && isContainer) {
      var clines = U.wrapText(node.text || '', Math.max(40, w - 32), style.textSize);
      U.drawTextLines(g, clines, x + 16, y + 20, {
        size: style.textSize,
        fill: style.textFill,
        weight: 600,
        anchor: 'start'
      });
    } else {
      g.appendChild(U.svg('rect', shapeStrokeAttrs(style, strokeColor, strokeW, { x: x, y: y, width: w, height: h, rx: 4 })));
    }
    if (shape === 'forkbar' || shape === 'start' || shape === 'end') {
      // fork/join 与起止节点不显示文字
    } else if (shape === 'entityCard') {
      if (!hideLabel) {
        var el2 = entityLayout(node);
        drawActiveRowHighlight(g, el2, node, opts);
        el2.cells.forEach(function (cell) {
          if (opts && opts.editId === node.id && opts.editCell === cell.id) return;
          var kind = cell.id === 'name' ? 'title' : (/keys$/.test(cell.id) ? 'keys' : '');
          drawCellGroup(g, node, cell, style, opts, kind);
        });
      }
    } else if (shape === 'umlClass') {
      if (!hideLabel) {
        var cl2 = classLayout(node);
        drawActiveRowHighlight(g, cl2, node, opts);
        cl2.cells.forEach(function (cell) {
          if (opts && opts.editId === node.id && opts.editCell === cell.id) return;
          drawCellGroup(g, node, cell, style, opts, cell.kind || '');
        });
      }
    }

    if (hideLabel) {
      /* 正在编辑该图形：隐藏原文字，避免与透明输入框中的文字重叠 */
    } else if (shape === 'entityCard' || shape === 'umlClass' || shape === 'forkbar' || shape === 'start' || shape === 'end') {
      /* 已在上方按分区/图形绘制 */
    } else if (shape === 'boundary' || shape === 'layer') {
      var blines = U.wrapText(node.text || '', Math.max(40, w - 40), shape === 'layer' ? 15 : 13, 600);
      var bt = U.svg('text', {
        x: x + 18,
        y: y + (shape === 'layer' ? 30 : 26),
        'font-size': shape === 'layer' ? 15 : 13,
        'font-weight': 600,
        'font-family': U.FONT,
        fill: style.textFill,
        'text-anchor': 'start'
      });
      blines.forEach(function (line, i) {
        var span = U.svg('tspan', { x: x + 18, dy: i === 0 ? 0 : 19 });
        span.textContent = line;
        bt.appendChild(span);
      });
      g.appendChild(bt);
    } else if (shape === 'actor') {
      var alines = U.wrapText(node.text || '', Math.max(40, w - 8), style.textSize);
      U.drawTextLines(g, alines, node.x, y + 84 + (alines.length - 1) * 0, {
        size: style.textSize,
        fill: style.textFill
      });
    } else {
      var pad = shape === 'store' || shape === 'cylinder' ? 42 : shape === 'circle' ? 40 : shape === 'ellipse' ? 48 :
        (shape === 'doc' || shape === 'document' || shape === 'note') ? 32 : 26;
      var lines = U.wrapText(node.text || '', Math.max(30, w - pad), style.textSize);
      U.drawTextLines(g, lines, node.x, node.y, {
        size: style.textSize,
        fill: style.textFill,
        weight: style.textWeight || cfg.textWeight || 400
      });
    }

    // 系统边界是容器，不作为连线端点，不提供四个方向的连线锚点
    if (shape !== 'boundary') {
      var ports = [
        { side: 'top', cx: node.x, cy: y },
        { side: 'right', cx: x + w, cy: node.y },
        { side: 'bottom', cx: node.x, cy: y + h },
        { side: 'left', cx: x, cy: node.y }
      ];
      ports.forEach(function (p) {
        g.appendChild(U.svg('circle', {
          class: 'c-port',
          'data-hit': 'handle',
          'data-id': node.id,
          'data-side': p.side,
          cx: p.cx,
          cy: p.cy,
          r: 5,
          fill: U.palette().gripFill,
          stroke: accentColor(),
          'stroke-width': 1.8
        }));
      });
    }

    if (selected && (shape === 'layer' || shape === 'boundary' || (chart.containerKinds && chart.containerKinds[node.kind]))) {
      [['nw', x, y], ['ne', x + w, y], ['sw', x, y + h], ['se', x + w, y + h]].forEach(function (hd) {
        g.appendChild(U.svg('rect', {
          class: 'n-resize',
          'data-hit': 'nresize',
          'data-id': node.id,
          'data-side': hd[0],
          x: hd[1] - 7,
          y: hd[2] - 7,
          width: 14,
          height: 14,
          rx: 2,
          fill: U.palette().gripFill,
          stroke: accentColor(),
          'stroke-width': 1.6
        }));
      });
    }

    layer.appendChild(g);
  }

  function lineLabel(g, x, y, text, fill, pal, size) {
    if (!text) return;
    var s = size || 11.5;
    var tw = U.measure(String(text), s) + 8;
    g.appendChild(U.svg('rect', {
      x: x - tw / 2, y: y - 9, width: tw, height: 18, rx: 3,
      fill: pal.edgeLabelBg, opacity: 0.88, 'pointer-events': 'none'
    }));
    addText(g, x, y + s * 0.34, String(text), s, 500, fill, 'middle');
  }

  function drawEdge(chart, st, edge, sel, layer, opts) {
    if (edge.invisible) return;
    var live = opts && opts.live && opts.live.id === edge.id ? opts.live : null;
    var geom = edgeGeom(chart, st, edge, live);
    if (!geom) return;

    var cfg = geom.cfg || {};
    var eStyle = edge.style || {};
    var selected = isSelected(sel, opts, 'edge', edge.id);
    var pal = U.palette();
    var accent = pal.accent || ACCENT;
    var customStroke = eStyle.stroke || '';
    if (U.theme() === 'dark' && customStroke) customStroke = U.darkStroke(customStroke);
    var color = selected ? accent : (customStroke || pal.edge);
    var width = selected ? 2.4 : 1.7;
    var sw = parseFloat(eStyle['stroke-width']);
    if (isFinite(sw) && sw > 0) width = selected ? Math.max(2.4, sw) : sw;
    if (edge.strokeWidth && isFinite(edge.strokeWidth)) width = selected ? Math.max(2.4, edge.strokeWidth) : edge.strokeWidth;
    var dashed = edge.dashed != null ? !!edge.dashed : !!cfg.dashed;
    if (edge.lineStyle === 'dotted' || edge.lineStyle === 'dashed') dashed = true;
    if (eStyle['stroke-dasharray'] && eStyle['stroke-dasharray'] !== 'none') dashed = true;
    var markerStart = edge.markerStart != null ? edge.markerStart : cfg.markerStart;
    var markerEnd = edge.markerEnd != null ? edge.markerEnd : (cfg.marker != null ? cfg.marker : 'none');
    var msUrl = markerUrl(markerStart);
    var meUrl = markerUrl(markerEnd);

    var g = U.svg('g', { 'data-hit': 'edge', 'data-id': edge.id, 'class': 'edge' });
    if (eStyle.opacity != null && isFinite(parseFloat(eStyle.opacity))) g.setAttribute('opacity', parseFloat(eStyle.opacity));

    g.appendChild(U.svg('path', {
      d: geom.d,
      fill: 'none',
      stroke: 'rgba(0,0,0,0)',
      'stroke-width': 18,
      'stroke-linecap': 'round'
    }));

    var pathAttrs = {
      d: geom.d,
      fill: 'none',
      stroke: color,
      'stroke-width': width,
      'stroke-linecap': 'round',
      'pointer-events': 'none'
    };
    if (dashed) pathAttrs['stroke-dasharray'] = (eStyle['stroke-dasharray'] && eStyle['stroke-dasharray'] !== 'none') ? eStyle['stroke-dasharray'] : '7 5';
    if (msUrl) pathAttrs['marker-start'] = msUrl;
    if (meUrl) pathAttrs['marker-end'] = meUrl;
    if (selected) {
      // 选中态只在线条上加一层柔光，不再画包围框
      g.appendChild(U.svg('path', {
        d: geom.d,
        fill: 'none',
        stroke: accent,
        'stroke-width': 7,
        'stroke-linecap': 'round',
        opacity: 0.16,
        'pointer-events': 'none'
      }));
    }
    g.appendChild(U.svg('path', pathAttrs));

    // 数据流图「流程运行」：主线之上叠一条同宽的流动短划，只靠颜色和节奏区分
    // 颜色交给 CSS（.edge-flow），亮暗主题各取一个更醒目的色值
    if (opts && opts.flow) {
      g.appendChild(U.svg('path', {
        d: geom.d,
        fill: 'none',
        stroke: accent,
        'stroke-width': width,
        'stroke-linecap': 'round',
        'stroke-dasharray': '10 12',
        'pointer-events': 'none',
        class: 'edge-flow'
      }));
    }

    if (edge.text && !(opts && opts.editId === edge.id)) {
      var text = String(edge.text);
      var tw = U.measure(text, 12.5) + 12;
      var lp = geom.label;
      var labelFill = selected ? accent : pal.label;
      if (eStyle.color) labelFill = U.theme() === 'dark' ? U.darkText(eStyle.color) : eStyle.color;
      g.appendChild(U.svg('rect', {
        x: lp.x - tw / 2,
        y: lp.y - 10,
        width: tw,
        height: 20,
        rx: 4,
        fill: pal.edgeLabelBg,
        opacity: 0.94,
        'pointer-events': 'none'
      }));
      addText(g, lp.x, lp.y + 4.5, text, 12.5, 400, labelFill, 'middle');
      labelCache.set(edge.id, lp);
    } else {
      labelCache.set(edge.id, geom.label);
    }

    // 类图/ER 关系的两端多重度文字
    if (edge.multStart || edge.multEnd) {
      var mdx = geom.p2.x - geom.p1.x;
      var mdy = geom.p2.y - geom.p1.y;
      var mlen = Math.hypot(mdx, mdy) || 1;
      var ux = mdx / mlen, uy = mdy / mlen;
      var multFill = selected ? accent : pal.label;
      if (eStyle.color) multFill = U.theme() === 'dark' ? U.darkText(eStyle.color) : eStyle.color;
      if (edge.multStart) lineLabel(g, geom.p1.x + ux * 18 - uy * 10, geom.p1.y + uy * 18 + ux * 10 - 6, edge.multStart, multFill, pal, 11.5);
      if (edge.multEnd) lineLabel(g, geom.p2.x - ux * 18 - uy * 10, geom.p2.y - uy * 18 + ux * 10 - 6, edge.multEnd, multFill, pal, 11.5);
    }

    // 连线中点的「曲直」拖拽手柄：框架图/数据流图之外，用例图的四种连线（关联/包含/扩展/泛化）
    // 也允许拖此点把直线拉成曲线（再右键「恢复直线」还原）
    var curveCharts = ['framework', 'usecase', 'flowchart', 'state', 'er', 'class'];
    if (selected && ((chart.id === 'dfd' && edge.kind === 'flow') || curveCharts.indexOf(chart.id) >= 0)) {
      var hp = geom.label;
      var hg = U.svg('g', { 'data-hit': 'edge-curve', 'data-id': edge.id, class: 'edge-curve-handle' });
      hg.appendChild(U.svg('circle', {
        cx: hp.x, cy: hp.y, r: 5.5,
        fill: pal.gripFill || '#ffffff', stroke: accent, 'stroke-width': 2
      }));
      g.appendChild(hg);
    }

    layer.appendChild(g);
    geomCache.set(edge.id, geom);
  }

  function drawEndpoints(chart, st, edgeId, layer) {
    var geom = geomCache.get(edgeId);
    if (!geom) return;
    ['from', 'to'].forEach(function (end) {
      var p = end === 'from' ? geom.p1 : geom.p2;
      layer.appendChild(U.svg('circle', {
        class: 'endpoint',
        'data-hit': 'endpoint',
        'data-id': edgeId,
        'data-end': end,
        cx: p.x,
        cy: p.y,
        r: 5.5,
        fill: U.palette().gripFill,
        stroke: accentColor(),
        'stroke-width': 2
      }));
    });
  }

  function drawHover(node, layer) {
    var b = bboxOf(node);
    layer.appendChild(U.svg('rect', {
      x: b.x - 4,
      y: b.y - 4,
      width: b.w + 8,
      height: b.h + 8,
      rx: 12,
      fill: accentColor(),
      'fill-opacity': 0.06,
      stroke: accentColor(),
      'stroke-width': 1.6,
      'stroke-dasharray': '5 4',
      'pointer-events': 'none'
    }));
  }

  function generic(chart, st, sel, layers, opts) {
    opts = opts || {};
    clear(layers);

    var nodes = st.nodes || [];
    var edges = st.edges || [];
    var i;

    // ER 实体卡片 / UML 类卡片：尺寸由字段内容派生，渲染前先按内容重算 w/h，
    // 避免模板/草稿里过期的 w/h 导致外框与文字布局不一致（字段溢出、连线端点贴边）。
    // 必须在 drawEdge 之前执行，否则连线端点仍用旧尺寸。
    nodes.forEach(function (n) {
      var sh = shapeOf(chart, n);
      if (sh === 'entityCard' || sh === 'umlClass') fitNode(n, chart.nodeKinds[n.kind]);
    });

    var containers = nodes.filter(function (n) {
      var sh = shapeOf(chart, n);
      if (sh === 'boundary' || sh === 'layer') return true;
      return !!(chart.containerKinds && chart.containerKinds[n.kind] && nodes.some(function (c) { return c.containerId === n.id; }));
    });
    var containerIds = new Set(containers.map(function (n) { return n.id; }));
    var depthOf = function (n) {
      var d = 0, cur = n, guard = 0;
      while (cur && cur.containerId && guard++ < 50) {
        var parent = null;
        for (var k = 0; k < nodes.length; k++) { if (nodes[k].id === cur.containerId) { parent = nodes[k]; break; } }
        if (!parent) break;
        d++;
        cur = parent;
      }
      return d;
    };
    containers.sort(function (a, b) { return depthOf(a) - depthOf(b); });
    for (i = 0; i < containers.length; i++) {
      drawNode(chart, st, containers[i], sel, layers.groups, opts);
    }

    // 未选中的连线画在连线层；选中的连线稍后置顶（画到 overlay，盖在图形之上）
    for (i = 0; i < edges.length; i++) {
      if (!isSelected(sel, opts, 'edge', edges[i].id)) {
        drawEdge(chart, st, edges[i], sel, layers.edges, opts);
      }
    }

    // 未选中的图形画在图形层；选中的图形稍后置顶
    for (i = 0; i < nodes.length; i++) {
      if (!containerIds.has(nodes[i].id) && !isSelected(sel, opts, 'node', nodes[i].id)) {
        drawNode(chart, st, nodes[i], sel, layers.nodes, opts);
      }
    }

    // 选中的连线置顶：画在图形层之上，避免被重叠图形遮挡
    for (i = 0; i < edges.length; i++) {
      if (isSelected(sel, opts, 'edge', edges[i].id)) {
        drawEdge(chart, st, edges[i], sel, layers.overlay, opts);
      }
    }

    // 选中的图形置顶：画在所有图形之上（容器除外，容器保持在下层以免遮挡内部子元素）
    for (i = 0; i < nodes.length; i++) {
      if (!containerIds.has(nodes[i].id) && isSelected(sel, opts, 'node', nodes[i].id)) {
        drawNode(chart, st, nodes[i], sel, layers.overlay, opts);
      }
    }

    // 容器标题拖拽带：始终置于子元素之上，避免容器被内容覆盖后拖不动
    containers.forEach(function (c) {
      var hh = Math.min(26, Math.max(14, c.h * 0.2));
      layers.overlay.appendChild(U.svg('rect', {
        x: c.x - c.w / 2 + 14,
        y: c.y - c.h / 2,
        width: Math.max(10, c.w - 28),
        height: hh,
        fill: 'rgba(0,0,0,0)',
        'data-hit': 'node',
        'data-id': c.id,
        class: 'container-drag-strip'
      }));
    });

    if (sel && sel.kind === 'edge') {
      drawEndpoints(chart, st, sel.id, layers.overlay);
    }

    if (opts.hover && opts.hover.kind === 'node') {
      var hoverNode = nodeById(st, opts.hover.id);
      if (hoverNode) drawHover(hoverNode, layers.overlay);
    }
  }

  global.Render = {
    ensureDefs: ensureDefs,
    syncMarkers: syncMarkers,
    clear: clear,
    generic: generic,
    fitNode: fitNode,
    bboxOf: bboxOf,
    borderPoint: borderPoint,
    shapeOf: shapeOf,
    nodeById: nodeById,
    edgeGeom: edgeGeom,
    entityLayout: entityLayout,
    classLayout: classLayout,
    cellRowKey: cellRowKey,
    classMember: {
      parse: classParseMember,
      serialize: classSerializeMember,
      scopes: CLASS_SCOPES,
      types: TYPE_SUGGESTIONS,
      valueTypes: VALUE_TYPES
    },
    getLabelPos: function (id) { return labelCache.get(id) || null; },
    getGeom: function (id) { return geomCache.get(id) || null; },
    drawTextLines: U.drawTextLines,
    addText: addText
  };
})(window);
