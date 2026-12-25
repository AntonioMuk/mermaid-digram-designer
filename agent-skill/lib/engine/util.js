/* 本文件由 agent-skill/gen-pack.mjs 从 js/util.js 自动复制生成，请勿在此文件修改。 */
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
        'rgba(72,161,190,0.14)',
        'rgba(135,108,205,0.13)',
        'rgba(205,94,143,0.12)',
        'rgba(74,158,146,0.13)',
        'rgba(112,126,150,0.13)'
      ],
      seqActivation: '#dbe7fb',
      seqActivationStroke: '#7f9fd6',
      groupFill: 'rgba(47,111,237,0.035)',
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

  function menuIconWithPlus(svg, color) {
    if (!svg) return svg;
    var c = color || 'currentColor';
    var plus = '<circle cx="16" cy="16" r="4.4" fill="var(--panel,#fff)" stroke="' + c + '" stroke-width="1.1"/>' +
      '<path d="M16 13.6v4.8M13.6 16h4.8" fill="none" stroke="' + c + '" stroke-width="1.2" stroke-linecap="round"/>';
    return svg.replace('</svg>', plus + '</svg>');
  }

  var menuIcons = {
    add: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="3.2" width="13.6" height="13.6" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10 6.2v7.6M6.2 10h7.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    edit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 13.8-.7 3 3-.7L15 7.4l-2.4-2.4L4 13.8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="m11.8 5.8 2.4 2.4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    trash: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.8 5.6h12.4M7.8 5.6V3.4h4.4v2.2M5.2 5.6l.8 10.4h8l.8-10.4M8.2 8.4v5M11.8 8.4v5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    layer: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 2.8 7 3.6-7 3.6-7-3.6 7-3.6Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="m3 10 7 3.6 7-3.6M3 13.4l7 3.6 7-3.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    module: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.4 8h7.2M6.4 11h5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    group: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 2.5"/><path d="M6 8h8M6 12h5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    note: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3.5h9l3 3v10H4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M13 3.5v3h3M6.6 9h5.8M6.6 12h4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    stage: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.8" y="4" width="14.4" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2"/></svg>',
    type: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5.2h12M10 5.2v10M7 15.2h6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    z: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="9" y="9" width="8" height="8" rx="1.2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.3"/></svg>',
    divider: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 2"/><path d="M5 6h10M5 14h10" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity="0.55"/></svg>',
    left: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4v12M7 10h9M7 10l3-3M7 10l3 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 4v12M4 10h9M13 10l-3-3M13 10l-3 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    up: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4h12M10 7v9M10 7l-3 3M10 7l3 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16h12M10 4v9M10 13l-3-3M10 13l3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    line: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14M13 6l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lineSolid: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h12M13 7l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lineDashed: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h2M8 10h2M13 10h2M15 7l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    swap: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h11M12 3l3 3-3 3M16 14H5M8 11l-3 3 3 3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 8V3.5H8M12 3.5h4.5V8M16.5 12v4.5H12M8 16.5H3.5V12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    layout: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="2.8" width="6" height="4.4" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2.8" y="13" width="6" height="4.2" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="11.2" y="13" width="6" height="4.2" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 7.2v3M10 10.2H5.8v2.8M10 10.2h4.2v2.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    clear: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5h12M6.2 5l.7 10h6.2l.7-10M8 8v4.6M12 8v4.6M7.4 3.4h5.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    color: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 3 8 8-4 4-8-8 4-4Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M4 14c1.4 1.4 1.4 3 0 4h5c1.4-1 1.4-2.6 0-4" fill="currentColor" opacity="0.4"/></svg>',
    select: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 3 10 7-4.3 1 2.4 4.2-2 1.1-2.4-4.2L5 15V3Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    duplicate: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="3.2" width="9.4" height="9.4" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="7.4" y="7.4" width="9.4" height="9.4" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    actor: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="5.2" r="2.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10 8v6M10 10 6.8 12M10 10l3.2 2M10 14l-2.6 3M10 14l2.6 3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    boundary: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.8" y="4" width="14.4" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M6 8h8M6 11.5h5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    usecase: '<svg viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="10" rx="7" ry="4.6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    entity: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 8h8M6 11h5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    process: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.4" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.8 10h6.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/></svg>',
    store: '<svg viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="5.2" rx="6.2" ry="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.8 5.2v9.6c0 1.2 2.8 2.2 6.2 2.2s6.2-1 6.2-2.2V5.2M3.8 10c0 1.2 2.8 2.2 6.2 2.2s6.2-1 6.2-2.2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    // ---- 流程图 / 状态机 / ER / 类图 ----
    subgraph: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.4" y="4" width="15.2" height="12.4" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2.4 7.6h15.2" fill="none" stroke="currentColor" stroke-width="1.1"/><rect x="5.4" y="9.8" width="4" height="3.4" rx="0.8" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M11 11.5h3.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>',
    groupDfd: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.4" y="4.2" width="15.2" height="11.6" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3.2 2.2"/><rect x="4.8" y="7.2" width="3.8" height="3" rx="0.7" fill="none" stroke="currentColor" stroke-width="1.1"/><rect x="11.4" y="9.8" width="3.8" height="3" rx="0.7" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M8.6 8.7h1.6l1.2 1.4" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg>',
    groupEr: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.4" y="4" width="15.2" height="12.4" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="5.4" y="6.8" width="9.2" height="7.4" rx="1" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M5.4 9.2h9.2M7.4 11.2h5M7.4 12.8h3.2" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg>',
    entityCard: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="4" width="13.6" height="12" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.2 7.6h13.6" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M5.8 10.2h2.4M10.6 10.2h3.6M5.8 12.8h4.6" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity="0.75"/></svg>',
    processBox: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="5.2" width="14" height="9.6" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6 8.4h8M6 11.8h5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" opacity="0.55"/></svg>',
    decision: '<svg viewBox="0 0 20 20" aria-hidden="true"><polygon points="10,3.6 16.6,10 10,16.4 3.4,10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    choice: '<svg viewBox="0 0 20 20" aria-hidden="true"><polygon points="10,4 16,10 10,16 4,10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    terminal: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.6" y="6" width="14.8" height="8" rx="4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    io: '<svg viewBox="0 0 20 20" aria-hidden="true"><polygon points="5.2,5.6 17,5.6 14.8,14.4 3,14.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    database: '<svg viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="5" rx="5.6" ry="1.9" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M4.4 5v9.6c0 1.05 2.5 1.9 5.6 1.9s5.6-.85 5.6-1.9V5M4.4 9.8c0 1.05 2.5 1.9 5.6 1.9s5.6-.85 5.6-1.9" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    document: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3.8h12v11.2c-2.6-1.4-4.6 1.3-7 0-1.9-1.1-3.3.3-5 0V3.8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    subroutine: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.8" y="5" width="14.4" height="10" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.8 5v10M14.2 5v10" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
    circle: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    hexagon: '<svg viewBox="0 0 20 20" aria-hidden="true"><polygon points="5.4,4.6 14.6,4.6 17.2,10 14.6,15.4 5.4,15.4 2.8,10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    manual: '<svg viewBox="0 0 20 20" aria-hidden="true"><polygon points="6,5.6 14,5.6 17.2,14.4 2.8,14.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    composite: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.4" y="4.2" width="15.2" height="11.6" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="5.4" y="7.4" width="5.2" height="5.2" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.1"/><circle cx="13.6" cy="10" r="1.5" fill="currentColor"/></svg>',
    start: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4.6" fill="currentColor"/></svg>',
    end: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="5.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="10" cy="10" r="3" fill="currentColor"/></svg>',
    state: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.8" y="5.2" width="14.4" height="9.6" rx="3.4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    fork: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.4v4.2M7 8.2v8M13 8.2v8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M3.4 8.2h13.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    join: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3.4v8.4M13 3.4v8.4M10 11.8v4.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M3.4 11.8h13.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    namespace: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.6 6.2V4.7a1 1 0 0 1 1-1h4.1l1.5 1.7h6.2a1 1 0 0 1 1 1v9.4a1 1 0 0 1-1 1H3.6a1 1 0 0 1-1-1V6.2Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><rect x="6.2" y="8.6" width="7.6" height="5.6" rx="0.9" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M6.2 10.8h7.6M8.4 12.6h3.4" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg>',
    classIcon: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="4" width="13.6" height="12" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.2 8h13.6M3.2 12.4h13.6" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M5.4 6.2h4.2M5.4 10.2h5.4M5.4 14.2h4" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity="0.65"/></svg>',
    field: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.4" width="14" height="11.2" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 8h14M9.4 8v7.6M5.2 10.4h2.2M5.2 12.8h2.2M11.2 10.4h3.6M11.2 12.8h2.8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg>',
    attribute: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="5.6" width="14" height="8.8" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="6.2" cy="10" r="1.2" fill="currentColor"/><path d="M8.6 10h5.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/></svg>',
    method: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="5.6" width="14" height="8.8" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8.2 8.2c-1 1-1 2.6 0 3.6M11.8 8.2c1 1 1 2.6 0 3.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    iface: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="6.8" r="3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10 9.8v6.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    abstract: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.2" y="4" width="13.6" height="12" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2.8 1.8"/><path d="M3.2 8h13.6M3.2 12.4h13.6" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
    annotation: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.4 7.2 4 10l2.4 2.8M9.2 7.2 6.8 10l2.4 2.8M10.8 7.2 13.2 10l-2.4 2.8M13.6 7.2 16 10l-2.4 2.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    unlink: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.6 6.4 10 5a3 3 0 0 1 4.2 4.2l-1.4 1.4M11.4 13.6 10 15a3 3 0 0 1-4.2-4.2l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M4 4l12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    multStart: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M4.6 6.6v6.8M7 6.6v6.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    multEnd: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M13 6.6v6.8M15.4 6.6v6.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    cardOne: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M12.8 5.8v8.4M15.8 5.8v8.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    cardZeroOne: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h8.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M12.4 5.8v8.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="16" cy="10" r="2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    cardOneMany: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h11.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M12 5.8v8.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M14.6 10 17.4 5.8M14.6 10h2.8M14.6 10l2.8 4.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    cardZeroMany: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h8.1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="11.8" cy="10" r="1.7" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M14.6 10 17.6 6.2M14.6 10h3M14.6 10l3 3.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    relInherit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h9.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M12.4 6.4 16.8 10l-4.4 3.6Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    relRealize: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h9.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2.2 1.7"/><path d="M12.4 6.4 16.8 10l-4.4 3.6Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    relCompose: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h9.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M12.4 10 14.8 7.2 17.2 10l-2.4 2.8Z" fill="currentColor" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
    relAggregate: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h9.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M12.4 10 14.8 7.2 17.2 10l-2.4 2.8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    relAssociate: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M13.8 7.4 16.8 10l-3 2.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    relBidi: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.8 10h8.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M5.8 7.4 2.8 10l3 2.6M14.2 7.4 17.2 10l-3 2.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    relLink: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    relDepend: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2.2 1.7"/><path d="M13.8 7.4 16.8 10l-3 2.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    relDashed: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2.2 1.7"/></svg>',
    relBidiInherit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.6 10h6.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M6.8 6.4 2.4 10l4.4 3.6Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M13.2 6.4 17.6 10l-4.4 3.6Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'
  };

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

  // 桌面外壳（Electron）不弹浏览器的下载确认，主进程会把下载静默写进系统下载目录。
  // preload 暴露 saveFile 后，导出一律改走主进程的原生保存对话框；浏览器版仍走下载。
  function hasDesktopSaver() {
    return !!(global.mddDesktop && typeof global.mddDesktop.saveFile === 'function');
  }

  function saveText(filename, text, mime, filters) {
    if (!hasDesktopSaver()) {
      downloadText(filename, text, mime);
      return Promise.resolve({ canceled: false, downloaded: true });
    }
    return global.mddDesktop.saveFile({
      name: filename,
      text: String(text == null ? '' : text),
      filters: filters || []
    });
  }

  // 二进制（如 PNG 截图）转 base64 交给主进程写盘，避免 blob 下载绕过保存对话框
  function saveBlob(filename, blob, filters) {
    if (!hasDesktopSaver()) {
      downloadBlob(filename, blob);
      return Promise.resolve({ canceled: false, downloaded: true });
    }
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var dataUrl = String(reader.result || '');
        var comma = dataUrl.indexOf(',');
        global.mddDesktop.saveFile({
          name: filename,
          base64: comma >= 0 ? dataUrl.slice(comma + 1) : '',
          filters: filters || []
        }).then(resolve, reject);
      };
      reader.onerror = function () {
        reject(reader.error || new Error('读取导出数据失败'));
      };
      reader.readAsDataURL(blob);
    });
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
    menuIcons: menuIcons,
    menuIconWithPlus: menuIconWithPlus,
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
    saveText: saveText,
    saveBlob: saveBlob,
    escapeHtml: escapeHtml
  };
})(window);
