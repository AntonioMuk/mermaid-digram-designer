/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-flowchart.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h) {
    return { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
  }

  function edge(id, from, to, kind, text) {
    return { id: id, from: from, to: to, kind: kind || 'flow', text: text || '' };
  }

  function cssText(style) {
    if (!style || typeof style !== 'object') return '';
    return Object.keys(style).filter(function (k) { return style[k] != null && style[k] !== ''; })
      .map(function (k) { return k + ':' + style[k]; }).join(',');
  }

  var chart = {
    id: 'flowchart',
    name: '流程图',
    generic: true,
    containerKinds: { subgraph: true },
    containerPadding: { l: 28, r: 28, t: 44, b: 24 },
    containerMin: { w: 240, h: 130 },

    nodeKinds: {
      subgraph: {
        label: '子图', defaultText: '子图', shape: 'layer',
        w: 420, h: 220, fill: 'rgba(47,111,237,0.032)', stroke: '#a9bede', textSize: 14
      },
      process: {
        label: '处理', defaultText: '处理', shape: 'rect',
        w: 150, h: 58, fill: '#ffffff', stroke: '#9fb8dc', textSize: 13.5, maxTextW: 280, pad: 28
      },
      decision: {
        label: '判断', defaultText: '判断', shape: 'diamond',
        w: 154, h: 88, fill: '#fff8e8', stroke: '#c9a24a', textSize: 13.5, maxTextW: 220, pad: 46
      },
      terminal: {
        label: '开始/结束', defaultText: '开始', shape: 'stadium',
        w: 134, h: 48, fill: '#eaf3ff', stroke: '#5b86d6', textSize: 13.5, maxTextW: 240, pad: 36
      },
      io: {
        label: '输入/输出', defaultText: '输入/输出', shape: 'parallelogram',
        w: 164, h: 58, fill: '#f2fbf5', stroke: '#62a884', textSize: 13.5, maxTextW: 260, pad: 44
      },
      database: {
        label: '数据库', defaultText: '数据库', shape: 'cylinder',
        w: 150, h: 76, fill: '#f6f2ff', stroke: '#8b74c9', textSize: 13.5, maxTextW: 240, pad: 36
      },
      document: {
        label: '文档', defaultText: '文档', shape: 'doc',
        w: 152, h: 64, fill: '#ffffff', stroke: '#8ea9d6', textSize: 13.5, maxTextW: 240, pad: 32
      },
      subroutine: {
        label: '子流程', defaultText: '子流程', shape: 'subroutine',
        w: 158, h: 58, fill: '#f7faff', stroke: '#7a94c2', textSize: 13.5, maxTextW: 240, pad: 42
      },
      circle: {
        label: '圆形', defaultText: '圆形', shape: 'circle',
        w: 92, h: 92, fill: '#ffffff', stroke: '#9fb8dc', textSize: 13, maxTextW: 180
      },
      hexagon: {
        label: '六边形', defaultText: '六边形', shape: 'hex',
        w: 154, h: 64, fill: '#f5f9ff', stroke: '#7a9cd4', textSize: 13.5, maxTextW: 240, pad: 46
      },
      manual: {
        label: '手动操作', defaultText: '手动操作', shape: 'trapezoid',
        w: 154, h: 58, fill: '#fffaf2', stroke: '#c7a76d', textSize: 13.5, maxTextW: 240, pad: 42
      }
    },

    edgeKinds: {
      flow: { label: '流程线', route: 'straight', marker: 'arrow', stroke: '#6b84b0' },
      line: { label: '连线', route: 'straight', marker: 'none', stroke: '#8aa0c2' },
      dotted: { label: '虚线', route: 'straight', marker: 'arrow', dashed: true, stroke: '#8aa0c2' },
      thick: { label: '粗线', route: 'straight', marker: 'arrow', strokeWidth: 2.8, stroke: '#5b78a8' },
      invisible: { label: '隐形连线', route: 'straight', marker: 'none', stroke: '#8aa0c2' }
    },

    createDefault: function () {
      return {
        direction: 'TD',
        nodes: [
          node('fc-start', 'terminal', 700, 90, '开始', 134, 48),
          node('fc-input', 'io', 700, 190, '输入订单信息', 164, 58),
          node('fc-check', 'decision', 700, 318, '库存充足？', 154, 88),
          node('fc-ok', 'process', 460, 456, '生成订单', 150, 58),
          node('fc-fail', 'process', 940, 456, '提示缺货', 150, 58),
          node('fc-end', 'terminal', 700, 590, '结束', 134, 48)
        ],
        edges: [
          edge('fce-1', 'fc-start', 'fc-input', 'flow', ''),
          edge('fce-2', 'fc-input', 'fc-check', 'flow', ''),
          edge('fce-3', 'fc-check', 'fc-ok', 'flow', '是'),
          edge('fce-4', 'fc-check', 'fc-fail', 'flow', '否'),
          edge('fce-5', 'fc-ok', 'fc-end', 'flow', ''),
          edge('fce-6', 'fc-fail', 'fc-end', 'flow', '')
        ],
        view: { x: 0, y: 0, k: 1 }
      };
    },

    createEmpty: function () {
      return { direction: 'TD', nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    },

    defaultEdge: function () { return 'flow'; },

    createMenu: function (st, world) {
      return [
        { label: '新建处理', action: function () { App.addNode('process', world); } },
        { label: '新建判断', action: function () { App.addNode('decision', world); } },
        { label: '新建开始/结束', action: function () { App.addNode('terminal', world); } },
        { label: '新建输入/输出', action: function () { App.addNode('io', world); } },
        { label: '新建数据库', action: function () { App.addNode('database', world); } },
        { label: '新建文档', action: function () { App.addNode('document', world); } },
        { label: '新建子图', action: function () { App.addNode('subgraph', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'subgraph') {
        items.push({ label: '在子图内新建处理', action: function () { App.addNode('process', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ label: '在子图内新建判断', action: function () { App.addNode('decision', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ sep: true });
      }
      items.push({ label: '删除图形', danger: true, action: function () { App.deleteObject('node', item.id); } });
      return items;
    },

    edgeMenu: function (st, item) {
      var kinds = { flow: '流程线', line: '连线', dotted: '虚线', thick: '粗线', invisible: '隐形连线' };
      var items = Object.keys(kinds).map(function (kind) {
        return {
          label: kinds[kind],
          active: item.kind === kind,
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (!e) return;
              e.kind = kind;
              delete e.dashed;
              delete e.markerStart;
              delete e.markerEnd;
              delete e.strokeWidth;
              e.invisible = kind === 'invisible';
            });
          }
        };
      });
      items.push({ sep: true });
      items.push({
        label: '反转连线方向',
        action: function () {
          App.mutate(function (s) {
            var e = s.edges.find(function (x) { return x.id === item.id; });
            if (!e) return;
            var from = e.from; e.from = e.to; e.to = from;
            var ms = e.markerStart; e.markerStart = e.markerEnd; e.markerEnd = ms;
          });
        }
      });
      items.push({
        label: '恢复直线',
        disabled: !item.curve && !item.fromAnchor && !item.toAnchor,
        action: function () {
          App.mutate(function (s) {
            var e = s.edges.find(function (x) { return x.id === item.id; });
            if (!e) return;
            e.curve = null; e.fromAnchor = null; e.toAnchor = null;
          });
        }
      });
      items.push({ sep: true });
      items.push({ label: '删除连线', danger: true, action: function () { App.deleteObject('edge', item.id); } });
      return items;
    },

    autoLayout: function (st) {
      var nodes = st.nodes || [];
      var edges = st.edges || [];
      if (!nodes.length) return;
      nodes.forEach(function (n) { global.Render.fitNode(n, chart.nodeKinds[n.kind]); });
      var dir = String(st.direction || 'TD').toUpperCase();
      if (dir === 'TB') dir = 'TD';
      var horizontal = dir === 'LR' || dir === 'RL';
      var reverse = dir === 'BT' || dir === 'RL';

      var containers = nodes.filter(function (n) { return n.kind === 'subgraph'; });
      var normal = nodes.filter(function (n) { return n.kind !== 'subgraph'; });
      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });

      function kidsOf(containerId) {
        return normal.filter(function (n) { return (n.containerId || null) === containerId; });
      }
      function shiftNode(n, dx, dy) {
        n.x += dx; n.y += dy;
      }

      var rootContainers = containers.filter(function (c) { return !c.containerId; });
      var loose = normal.filter(function (n) { return !n.containerId || !byId.has(n.containerId) || byId.get(n.containerId).kind !== 'subgraph'; });

      function layoutContainer(container, x, y) {
        var kids = kidsOf(container.id).filter(function (n) { return n.containerId === container.id; });
        var childContainers = containers.filter(function (c) { return c.containerId === container.id; });
        var cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(Math.max(1, kids.length)))));
        var gapX = 44, gapY = 40;
        var colW = [], rowH = [];
        kids.forEach(function (k, i) {
          var c = i % cols, r = Math.floor(i / cols);
          colW[c] = Math.max(colW[c] || 0, k.w);
          rowH[r] = Math.max(rowH[r] || 0, k.h);
        });
        var pad = chart.containerPadding;
        var contentW = 0, contentH = 0;
        colW.forEach(function (w, i) { contentW += w + (i ? gapX : 0); });
        rowH.forEach(function (h, i) { contentH += h + (i ? gapY : 0); });
        var childW = 0, childrenH = 0;
        var childGap = 36;
        if (childContainers.length) {
          childContainers.forEach(function (cc, ci) {
            var size = layoutContainer(cc, 0, 0);
            childW = Math.max(childW, cc.w);
            childrenH += size.h + (ci ? childGap : 0);
          });
        }
        var kidsH = contentH;
        var kidsGap = (kids.length && childContainers.length) ? childGap : 0;
        var totalContentH = kidsH + kidsGap + childrenH;
        var cw = Math.max(chart.containerMin.w, Math.ceil(Math.max(contentW, childW) + pad.l + pad.r));
        var ch = Math.max(chart.containerMin.h, Math.ceil(totalContentH + pad.t + pad.b));
        container.w = cw;
        container.h = ch;
        container.x = U.snap(x + cw / 2, 2);
        container.y = U.snap(y + ch / 2, 2);
        var startX = x + pad.l + (cw - pad.l - pad.r - contentW) / 2;
        var startY = y + pad.t + (ch - pad.t - pad.b - totalContentH) / 2;
        kids.forEach(function (k, i) {
          var c = i % cols, r = Math.floor(i / cols);
          var rowIndexY = startY + rowH.slice(0, r).reduce(function (s, h) { return s + h + gapY; }, 0);
          k.x = U.snap(startX + colW.slice(0, c).reduce(function (s, w) { return s + w + gapX; }, 0) + colW[c] / 2, 2);
          k.y = U.snap(rowIndexY + rowH[r] / 2, 2);
        });
        var curY = startY + kidsH + kidsGap;
        childContainers.forEach(function (cc) {
          layoutContainer(cc, x + pad.l + (cw - pad.l - pad.r - cc.w) / 2, curY);
          curY += cc.h + childGap;
        });
        return { w: cw, h: ch };
      }

      var cursorX = 120, top = 120, rowH = 0;
      rootContainers.forEach(function (c) {
        var size = layoutContainer(c, cursorX, top);
        cursorX += size.w + 60;
        rowH = Math.max(rowH, size.h);
      });
      var looseTop = (rootContainers.length ? top + rowH + 70 : top);

      if (loose.length) {
        // 分层布局：按连线方向分列/分行，避免与子图重叠
        var index = new Map();
        loose.forEach(function (n, i) { index.set(n.id, i); });
        var level = new Map();
        loose.forEach(function (n) { level.set(n.id, 0); });
        var incoming = new Map();
        loose.forEach(function (n) { incoming.set(n.id, []); });
        edges.forEach(function (e) {
          if (index.has(e.from) && index.has(e.to) && !e.invisible) {
            var inc = incoming.get(e.to);
            if (inc) inc.push(e.from);
          }
        });
        for (var pass = 0; pass < loose.length; pass++) {
          var changed = false;
          edges.forEach(function (e) {
            if (!index.has(e.from) || !index.has(e.to) || e.from === e.to) return;
            var lv = (level.get(e.from) || 0) + 1;
            if (lv > loose.length) return;
            if (lv > (level.get(e.to) || 0)) { level.set(e.to, lv); changed = true; }
          });
          if (!changed) break;
        }
        var groups = {};
        loose.forEach(function (n) {
          var l = level.get(n.id) || 0;
          (groups[l] = groups[l] || []).push(n);
        });
        var levels = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; });
        if (reverse) levels.reverse();
        var cellW = 0, cellH = 0;
        loose.forEach(function (n) { cellW = Math.max(cellW, n.w); cellH = Math.max(cellH, n.h); });
        var gapMain = horizontal ? 76 : 72;
        var gapCross = horizontal ? 72 : 64;
        var maxCross = 0;
        levels.forEach(function (l) {
          var list = groups[l];
          list.sort(function (a, b) { return a.x - b.x || a.y - b.y; });
          maxCross = Math.max(maxCross, list.length);
        });
        if (horizontal) {
          var x = cursorX + 40;
          levels.forEach(function (l) {
            var list = groups[l];
            var totalH = list.length * cellH + (list.length - 1) * gapCross;
            list.forEach(function (n, i) {
              n.x = U.snap(x + cellW / 2, 2);
              n.y = U.snap(looseTop + totalH / 2 - (list.length - 1) * (cellH + gapCross) / 2 + i * (cellH + gapCross), 2);
            });
            x += cellW + gapMain;
          });
        } else {
          var y = looseTop;
          levels.forEach(function (l) {
            var list = groups[l];
            var totalW = list.length * cellW + (list.length - 1) * gapCross;
            list.forEach(function (n, i) {
              n.x = U.snap(700 - totalW / 2 + cellW / 2 + i * (cellW + gapCross), 2);
              n.y = U.snap(y + cellH / 2, 2);
            });
            y += cellH + gapMain;
          });
        }
      }
    },

    mermaid: function (st) {
      var nodes = st.nodes || [];
      var ids = new Map();
      nodes.forEach(function (n, i) { ids.set(n.id, 'n' + (i + 1)); });
      var lines = ['flowchart ' + (st.direction || 'TD')];

      var shapeToSyntax = function (n) {
        if (n.atShape) return function (id, text) { return id + '@{ shape: ' + n.atShape + ', label: "' + text + '" }'; };
        var cfgShape = chart.nodeKinds[n.kind] && chart.nodeKinds[n.kind].shape;
        var key = n.mermaidShape || n.shape || cfgShape || 'rect';
        var map = {
          rect: ['[', ']'], round: ['(', ')'], roundrect: ['(', ')'],
          stadium: ['([', '])'], terminal: ['([', '])'],
          subroutine: ['[[', ']]'], cylinder: ['[(', ')]'], store: ['[(', ')]'],
          circle: ['((', '))'], doublecircle: ['(((', ')))'],
          asymmetric: ['>', ']'], diamond: ['{', '}'], decision: ['{', '}'],
          hex: ['{{', '}}'], hexagon: ['{{', '}}'],
          parallelogram: ['[/', '/]'], 'parallelogram-alt': ['[\\', '\\]'],
          trapezoid: ['[/', '\\]'], 'trapezoid-alt': ['[\\', '/]'],
          doc: ['[', ']'], document: ['[', ']'], state: ['([', '])']
        };
        if (map[key]) return map[key];
        var aliasMap = {
          folder: 'folder', cloud: 'cloud', card: 'card', note: 'note',
          'parallelogram-alt': 'lean-l', 'trapezoid-alt': 'trapezoid-alt'
        };
        var alias = aliasMap[key] || key;
        return function (id, text) { return id + '@{ shape: ' + alias + ', label: "' + text + '" }'; };
      };

      var children = {};
      nodes.forEach(function (n) {
        var pid = n.containerId || '';
        (children[pid] = children[pid] || []).push(n);
      });
      function nodeLine(n, indent) {
        var pad = '  '.repeat(indent);
        var id = ids.get(n.id);
        var text = U.mermaidText(n.atLabel != null ? n.atLabel : n.text);
        var pair = shapeToSyntax(n);
        if (typeof pair === 'function') return pad + pair(id, text);
        return pad + id + pair[0] + '"' + text + '"' + pair[1];
      }
      function emitSub(g, indent, seen) {
        var pad = '  '.repeat(indent);
        var gid = ids.get(g.id);
        lines.push(pad + 'subgraph ' + gid + '["' + U.mermaidText(g.text) + '"]');
        var next = seen.concat(g.id);
        (children[g.id] || []).forEach(function (child) {
          if (child.kind === 'subgraph') {
            if (next.indexOf(child.id) < 0) emitSub(child, indent + 1, next);
          } else lines.push(nodeLine(child, indent + 1));
        });
        lines.push(pad + 'end');
      }
      (children[''] || []).forEach(function (n) {
        if (n.kind === 'subgraph') emitSub(n, 1, []);
      });
      (children[''] || []).forEach(function (n) {
        if (n.kind !== 'subgraph') lines.push(nodeLine(n, 1));
      });

      (st.edges || []).forEach(function (e) {
        var from = ids.get(e.from);
        var to = ids.get(e.to);
        if (!from || !to) return;
        var text = e.text ? U.mermaidText(e.text) : '';
        var label = text ? '|' + text + '|' : '';
        if (e.invisible || e.kind === 'invisible') {
          lines.push('  ' + from + ' ~~~ ' + to);
          return;
        }
        var startM = e.markerStart || '';
        var endM = e.markerEnd != null ? e.markerEnd : (e.kind === 'line' ? 'none' : 'arrow');
        var thick = e.kind === 'thick' || (e.strokeWidth && e.strokeWidth >= 2.4);
        var dotted = e.kind === 'dotted' || !!e.dashed || e.lineStyle === 'dotted' ||
          !!(e.style && e.style['stroke-dasharray'] && e.style['stroke-dasharray'] !== 'none');
        var left = (startM === 'arrow' || startM === 'open' || startM === '<') ? '<'
          : (startM === 'circle' || startM === 'o') ? 'o'
            : (startM === 'cross' || startM === 'x') ? 'x' : '';
        var right = (endM === 'arrow' || endM === 'open' || endM === '>') ? '>'
          : endM === 'circle' ? 'o' : endM === 'cross' ? 'x' : '';
        var core;
        if (dotted) {
          if (left && right) core = '<-.->';
          else if (right) core = '-.->';
          else if (left) core = '<-.-';
          else core = '-.-';
        } else if (thick) {
          if (left && right) core = '<==>';
          else if (right) core = '==>';
          else if (left) core = '<==';
          else core = '===';
        } else {
          if (left && right) core = '<-->';
          else if (right) core = '-->';
          else if (left) core = '<--';
          else core = '---';
        }
        lines.push('  ' + from + ' ' + core + label + ' ' + to);
      });

      (st.nodes || []).forEach(function (n) {
        var id = ids.get(n.id);
        var css = cssText(n.style);
        if (css) lines.push('  style ' + id + ' ' + css);
        if (n.link && n.link.url) lines.push('  click ' + id + ' href "' + n.link.url + '"' + (n.link.tooltip ? ' "' + n.link.tooltip + '"' : ''));
      });
      (st.edges || []).forEach(function (e, i) {
        var css = cssText(e.style);
        if (css) lines.push('  linkStyle ' + i + ' ' + css);
      });
      return lines.join('\n');
    }
  };

  global.Charts = global.Charts || {};
  global.Charts.flowchart = chart;
})(window);
