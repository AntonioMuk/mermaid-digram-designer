(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var FONT = '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "Segoe UI", Arial, sans-serif';

  var THEMES = {
    light: {
      name: '明亮',
      accent: '#2f6fed',
      line: '#5b78a8',
      text: '#25324a',
      label: '#43546c',
      edge: '#7e93b6',
      marker: '#5b78a8',
      nodeFill: '#ffffff',
      nodeStroke: '#9db4d6',
      boundaryFill: 'rgba(47,111,237,0.035)',
      boundaryStroke: '#93aed9',
      layerFill: 'rgba(47,111,237,0.032)',
      layerStroke: '#a9bede',
      actorFill: '#ffffff',
      actorStroke: '#4a678f',
      seqHeaderFill: '#ffffff',
      seqHeaderStroke: '#9fb4d8',
      seqHeaderText: '#253a5c',
      seqLifeline: '#aebed4',
      seqBadgeFill: '#2f4a6f',
      seqBadgeStroke: '#8ea9d8',
      seqBadgeText: '#ffffff',
      seqMsg: '#3f5578',
      seqLabelBg: '#f8fafd',
      seqLabelBorder: 'none',
      seqNoteFill: 'rgba(255,193,7,0.44)',
      seqNoteStroke: 'rgba(204,145,0,0.6)',
      seqNoteFold: 'rgba(255,193,7,0.36)',
      seqNoteText: '#5a4300',
      seqRectFill: 'rgba(72,161,190,0.22)',
      seqRectStroke: '#c9d6ea',
      seqRectColors: [
        'rgba(72,161,190,0.22)',
        'rgba(135,108,205,0.20)',
        'rgba(205,94,143,0.19)',
        'rgba(74,158,146,0.20)',
        'rgba(112,126,150,0.20)'
      ],
      seqActivation: '#dbe7fb',
      seqActivationStroke: '#7f9fd6',
      groupFill: 'rgba(47,111,237,0.035)',
      groupFillOpaque: '#ffffff',
      groupFillActive: 'rgba(47,111,237,0.075)',
      groupStroke: '#8ea9d8',
      groupText: '#41608f',
      seqGroup: {
        loop: { fill: 'rgba(46,150,101,0.04)', fillActive: 'rgba(46,150,101,0.085)', stroke: '#7fc7a3', text: '#2f7f5b', tag: '#2f8a60' },
        alt: { fill: 'rgba(47,111,237,0.04)', fillActive: 'rgba(47,111,237,0.08)', stroke: '#8ea9d8', text: '#41608f', tag: '#2f6fed' },
        par: { fill: 'rgba(214,140,45,0.045)', fillActive: 'rgba(214,140,45,0.1)', stroke: '#dcb57a', text: '#8a5f22', tag: '#b07524' },
        opt: { fill: 'rgba(123,91,214,0.045)', fillActive: 'rgba(123,91,214,0.1)', stroke: '#b5a4df', text: '#5c4690', tag: '#7557c8' }
      },
      gripFill: '#ffffff',
      edgeLabelBg: '#fbfcfe',
      exportBg: '#ffffff'
    },
    dark: {
      name: '黑暗',
      accent: '#6b9bff',
      line: '#9db1cf',
      text: '#e6edf7',
      label: '#c6d4e8',
      edge: '#8ea6c9',
      marker: '#9db1cf',
      nodeFill: '#1b2534',
      nodeStroke: '#45658f',
      boundaryFill: 'rgba(107,155,255,0.08)',
      boundaryStroke: '#456a9c',
      layerFill: 'rgba(107,155,255,0.06)',
      layerStroke: '#3f597e',
      actorFill: '#1b2534',
      actorStroke: '#7d9ac2',
      seqHeaderFill: '#1b2534',
      seqHeaderStroke: '#3f577b',
      seqHeaderText: '#e2ecfb',
      seqLifeline: '#33445c',
      seqBadgeFill: '#6b9bff',
      seqBadgeStroke: '#dbe7fb',
      seqBadgeText: '#ffffff',
      seqMsg: '#cfdcef',
      seqLabelBg: '#203044',
      seqLabelBorder: 'rgba(125,155,200,0.28)',
      seqNoteFill: 'rgba(255,193,7,0.18)',
      seqNoteStroke: 'rgba(255,210,80,0.55)',
      seqNoteFold: 'rgba(255,193,7,0.28)',
      seqNoteText: '#ffe7a3',
      seqRectFill: 'rgba(32,92,112,0.18)',
      seqRectStroke: '#3f597e',
      seqRectColors: [
        'rgba(32,92,112,0.18)',
        'rgba(70,52,110,0.17)',
        'rgba(105,48,76,0.16)',
        'rgba(30,88,82,0.17)',
        'rgba(58,70,92,0.15)'
      ],
      seqActivation: '#243654',
      seqActivationStroke: '#5c7fb2',
      groupFill: 'rgba(107,155,255,0.07)',
      groupFillOpaque: '#141e2c',
      groupFillActive: 'rgba(107,155,255,0.14)',
      groupStroke: '#4a6a9c',
      groupText: '#b9ccea',
      seqGroup: {
        loop: { fill: 'rgba(74,205,146,0.05)', fillActive: 'rgba(74,205,146,0.12)', stroke: '#3f9e78', text: '#7fd7b0', tag: '#57c99a' },
        alt: { fill: 'rgba(107,155,255,0.065)', fillActive: 'rgba(107,155,255,0.13)', stroke: '#4f74a8', text: '#a9c1e6', tag: '#6b9bff' },
        par: { fill: 'rgba(232,168,79,0.06)', fillActive: 'rgba(232,168,79,0.13)', stroke: '#9c7642', text: '#e0b77a', tag: '#d9a45f' },
        opt: { fill: 'rgba(160,128,235,0.06)', fillActive: 'rgba(160,128,235,0.13)', stroke: '#7263a8', text: '#c9bbf0', tag: '#a58cf0' }
      },
      gripFill: '#1b2534',
      edgeLabelBg: '#203044',
      exportBg: '#0f1621'
    }
  };

  var themeName = 'light';

  function themeAlias(name) {
    if (name === 'default' || name === 'mermaid') return 'light';
    return THEMES[name] ? name : 'light';
  }

  function setTheme(name) {
    themeName = themeAlias(name);
  }

  function theme() {
    return themeName;
  }

  function palette() {
    return THEMES[themeName];
  }

  /* ---------------- 深色适配：把浅色图形颜色映射到深色主题 ---------------- */

  function parseColor(value) {
    if (value == null) return null;
    var s = String(value).trim();
    var m = /^#([0-9a-f]{3})$/i.exec(s);
    if (m) {
      var h3 = m[1];
      return { r: parseInt(h3[0] + h3[0], 16), g: parseInt(h3[1] + h3[1], 16), b: parseInt(h3[2] + h3[2], 16), a: 1 };
    }
    m = /^#([0-9a-f]{6})$/i.exec(s);
    if (m) {
      var h6 = m[1];
      return { r: parseInt(h6.slice(0, 2), 16), g: parseInt(h6.slice(2, 4), 16), b: parseInt(h6.slice(4, 6), 16), a: 1 };
    }
    m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
    if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] };
    return null;
  }

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var h = 0;
    var s = 0;
    var l = (max + min) / 2;
    var d = max - min;
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, l];
  }

  function hueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    if (!s) {
      var v = Math.round(l * 255);
      return [v, v, v];
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [
      Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
      Math.round(hueToRgb(p, q, h) * 255),
      Math.round(hueToRgb(p, q, h - 1 / 3) * 255)
    ];
  }

  function darkTone(value, mode) {
    var c = parseColor(value);
    if (!c) return value;
    var hsl = rgbToHsl(c.r, c.g, c.b);
    var h = hsl[0];
    var s = hsl[1];
    var rgb;
    if (mode === 'fill') {
      if (c.a < 1) {
        rgb = hslToRgb(h, Math.max(0.45, s), 0.6);
        var fa = Math.min(0.22, Math.max(0.07, c.a * 3)).toFixed(3);
        return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + fa + ')';
      }
      if (s < 0.06) {
        h = 216 / 360;
        s = 0.14;
      }
      rgb = hslToRgb(h, Math.min(0.4, Math.max(0.1, s)), 0.18);
      return 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
    }
    if (mode === 'stroke') {
      if (s < 0.08) h = 216 / 360;
      rgb = hslToRgb(h, Math.min(0.55, Math.max(0.22, s)), 0.62);
      if (c.a < 1) return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + Math.max(0.4, c.a).toFixed(3) + ')';
      return 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
    }
    if (s < 0.05) h = 216 / 360;
    rgb = hslToRgb(h, Math.min(0.35, Math.max(0.12, s)), 0.88);
    if (c.a < 1) return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + Math.max(0.6, c.a).toFixed(3) + ')';
    return 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
  }

  function darkFill(value) {
    return darkTone(value, 'fill');
  }

  function darkStroke(value) {
    return darkTone(value, 'stroke');
  }

  function darkText(value) {
    return darkTone(value, 'text');
  }

  var meter = document.createElement('canvas').getContext('2d');
  var widthCache = new Map();

  function svg(tag, attrs) {
    var el = document.createElementNS(NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var val = attrs[key];
        if (val === undefined || val === null) return;
        if (key === 'text') {
          el.textContent = val;
        } else {
          el.setAttribute(key, val);
        }
      });
    }
    return el;
  }

  function measure(text, size, weight) {
    size = size || 14;
    weight = weight || 400;
    var key = weight + '|' + size + '|' + text;
    var width = widthCache.get(key);
    if (width === undefined) {
      meter.font = weight + ' ' + size + 'px ' + FONT;
      width = meter.measureText(String(text)).width;
      if (widthCache.size > 6000) widthCache.clear();
      widthCache.set(key, width);
    }
    return width;
  }

  function wrapText(text, maxWidth, size, weight) {
    size = size || 14;
    weight = weight || 400;
    var out = [];
    var paras = String(text == null ? '' : text).split('\n');
    maxWidth = Math.max(24, maxWidth);

    for (var p = 0; p < paras.length; p++) {
      var para = paras[p];
      if (!para) {
        out.push('');
        continue;
      }
      var line = '';
      for (var i = 0; i < para.length; i++) {
        var ch = para[i];
        var test = line + ch;
        if (line && measure(test, size, weight) > maxWidth) {
          var spaceAt = line.lastIndexOf(' ');
          if (spaceAt > 0 && spaceAt > line.length - 14 && ch !== ' ') {
            out.push(line.slice(0, spaceAt));
            line = line.slice(spaceAt + 1) + ch;
          } else {
            out.push(line);
            line = ch;
          }
        } else {
          line = test;
        }
      }
      out.push(line);
    }
    return out.length ? out : [''];
  }

  function drawTextLines(parent, lines, cx, centerY, opts) {
    opts = opts || {};
    var size = opts.size || 14;
    var lh = opts.lineHeight || Math.round(size * 1.45);
    var weight = opts.weight || 400;
    var fill = opts.fill || '#25324a';
    var anchor = opts.anchor || 'middle';
    var total = lines.length;

    var t = svg('text', {
      x: cx,
      y: centerY - ((total - 1) * lh) / 2 + size * 0.35,
      'font-size': size,
      'font-weight': weight,
      'font-family': FONT,
      fill: fill,
      'text-anchor': anchor
    });

    for (var i = 0; i < total; i++) {
      var span = svg('tspan', { x: cx, dy: i === 0 ? 0 : lh });
      span.textContent = lines[i];
      t.appendChild(span);
    }
    parent.appendChild(t);
    return t;
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9);
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function snap(v, step) {
    if (!step) return v;
    return Math.round(v / step) * step;
  }

  function roundRectPath(x, y, w, h, r) {
    r = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
    return 'M' + (x + r) + ',' + y +
      ' H' + (x + w - r) +
      ' A' + r + ',' + r + ' 0 0 1 ' + (x + w) + ',' + (y + r) +
      ' V' + (y + h - r) +
      ' A' + r + ',' + r + ' 0 0 1 ' + (x + w - r) + ',' + (y + h) +
      ' H' + (x + r) +
      ' A' + r + ',' + r + ' 0 0 1 ' + x + ',' + (y + h - r) +
      ' V' + (y + r) +
      ' A' + r + ',' + r + ' 0 0 1 ' + (x + r) + ',' + y + ' Z';
  }

  function boxesOverlap(a, b) {
    return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }

  function pointInBox(px, py, box) {
    return px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h;
  }

  function mermaidText(value) {
    return String(value == null ? '' : value)
      .replace(/\r?\n/g, ' ')
      .replace(/"/g, "'")
      .replace(/\|/g, '/')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    downloadBlob(filename, blob);
  }

  function downloadBlob(filename, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 120);
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  global.U = {
    NS: NS,
    FONT: FONT,
    setTheme: setTheme,
    theme: theme,
    palette: palette,
    darkFill: darkFill,
    darkStroke: darkStroke,
    darkText: darkText,
    svg: svg,
    measure: measure,
    wrapText: wrapText,
    drawTextLines: drawTextLines,
    uid: uid,
    clamp: clamp,
    snap: snap,
    roundRectPath: roundRectPath,
    boxesOverlap: boxesOverlap,
    pointInBox: pointInBox,
    mermaidText: mermaidText,
    downloadText: downloadText,
    downloadBlob: downloadBlob,
    escapeHtml: escapeHtml
  };
})(window);
