(function (global) {
  'use strict';

  var U = global.U;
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

  function syncMarkers() {
    var pal = U.palette();
    markerPaint('mk-arrow', pal.marker, null);
    markerPaint('mk-open', 'none', pal.marker);
    markerPaint('mk-hollow', pal.gripFill, pal.marker);
    markerPaint('mk-arrow-seq', pal.seqMsg, null);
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
    var cfg = chart.nodeKinds[node.kind];
    return cfg && cfg.shape ? cfg.shape : 'rect';
  }

  function fitNode(node, cfg) {
    if (!cfg || cfg.shape === 'boundary' || cfg.shape === 'layer') return;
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

  function borderPoint(node, shape, tx, ty) {
    var dx = tx - node.x;
    var dy = ty - node.y;
    if (!dx && !dy) return { x: node.x, y: node.y };
    var t;
    if (shape === 'ellipse' || shape === 'circle') {
      var rx = Math.max(1, node.w / 2);
      var ry = Math.max(1, node.h / 2);
      t = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
    } else {
      var hw = node.w / 2;
      var hh = node.h / 2;
      var tx1 = dx ? hw / Math.abs(dx) : Infinity;
      var ty1 = dy ? hh / Math.abs(dy) : Infinity;
      t = Math.min(tx1, ty1);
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

    var supportsAnchor = chart.id === 'dfd' || chart.id === 'framework' || chart.id === 'usecase';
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
    if (marker === 'arrow') return 'url(#mk-arrow)';
    if (marker === 'open') return 'url(#mk-open)';
    if (marker === 'hollow') return 'url(#mk-hollow)';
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

    var isContainer = !!(chart.containerKinds && chart.containerKinds[node.kind] && st.nodes.some(function (c) { return c.containerId === node.id; }));
    var selected = isSelected(sel, opts, 'node', node.id);
    var hovered = !!(opts && opts.hover && opts.hover.kind === 'node' && opts.hover.id === node.id);

    var g = U.svg('g', {
      'data-hit': 'node',
      'data-id': node.id,
      'class': 'node' + (selected ? ' is-selected' : '') + (hovered ? ' is-hovered' : '')
    });

    var x = node.x - node.w / 2;
    var y = node.y - node.h / 2;
    var w = node.w;
    var h = node.h;
    var shape = cfg.shape || 'rect';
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
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h, rx: 4,
        fill: style.fill, stroke: strokeColor, 'stroke-width': strokeW
      }));
    } else if (shape === 'roundrect') {
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h, rx: 10,
        fill: style.fill, stroke: strokeColor, 'stroke-width': strokeW
      }));
    } else if (shape === 'boundary') {
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h, rx: 12,
        fill: style.fill, stroke: strokeColor, 'stroke-width': selected ? strokeW : 1.4,
        'stroke-dasharray': '8 6'
      }));
    } else if (shape === 'layer') {
      g.appendChild(U.svg('rect', {
        x: x, y: y, width: w, height: h, rx: 14,
        fill: style.fill, stroke: strokeColor, 'stroke-width': selected ? strokeW : 1.4
      }));
    } else if (shape === 'ellipse') {
      g.appendChild(U.svg('ellipse', {
        cx: node.x, cy: node.y, rx: w / 2, ry: h / 2,
        fill: style.fill, stroke: strokeColor, 'stroke-width': strokeW
      }));
    } else if (shape === 'circle') {
      g.appendChild(U.svg('circle', {
        cx: node.x, cy: node.y, r: Math.min(w, h) / 2,
        fill: style.fill, stroke: strokeColor, 'stroke-width': strokeW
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
    } else if (node.kind === 'module' && isContainer) {
      var clines = U.wrapText(node.text || '', Math.max(40, w - 32), style.textSize);
      U.drawTextLines(g, clines, x + 16, y + 20, {
        size: style.textSize,
        fill: style.textFill,
        weight: 600,
        anchor: 'start'
      });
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
    }

    var hideLabel = !!(opts && opts.editId === node.id);

    if (hideLabel) {
      /* 正在编辑该图形：隐藏原文字，避免与透明输入框中的文字重叠 */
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
      var pad = shape === 'store' ? 42 : shape === 'circle' ? 40 : shape === 'ellipse' ? 48 : 26;
      var lines = U.wrapText(node.text || '', Math.max(30, w - pad), style.textSize);
      U.drawTextLines(g, lines, node.x, node.y, {
        size: style.textSize,
        fill: style.textFill,
        weight: cfg.textWeight || 400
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

  function drawEdge(chart, st, edge, sel, layer, opts) {
    var live = opts && opts.live && opts.live.id === edge.id ? opts.live : null;
    var geom = edgeGeom(chart, st, edge, live);
    if (!geom) return;

    var selected = isSelected(sel, opts, 'edge', edge.id);
    var pal = U.palette();
    var accent = pal.accent || ACCENT;
    var color = selected ? accent : pal.edge;
    var width = selected ? 2.4 : 1.7;
    var marker = markerUrl(geom.cfg.marker);

    var g = U.svg('g', { 'data-hit': 'edge', 'data-id': edge.id, 'class': 'edge' });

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
    if (geom.dashed) pathAttrs['stroke-dasharray'] = '7 5';
    if (marker) pathAttrs['marker-end'] = marker;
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
      addText(g, lp.x, lp.y + 4.5, text, 12.5, 400, selected ? accent : pal.label, 'middle');
      labelCache.set(edge.id, lp);
    } else {
      labelCache.set(edge.id, geom.label);
    }

    // 连线中点的「曲直」拖拽手柄：框架图/数据流图之外，用例图的四种连线（关联/包含/扩展/泛化）
    // 也允许拖此点把直线拉成曲线（再右键「恢复直线」还原）
    if (selected && ((chart.id === 'dfd' && edge.kind === 'flow') || chart.id === 'framework' || chart.id === 'usecase')) {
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
    getLabelPos: function (id) { return labelCache.get(id) || null; },
    getGeom: function (id) { return geomCache.get(id) || null; },
    drawTextLines: U.drawTextLines,
    addText: addText
  };
})(window);
