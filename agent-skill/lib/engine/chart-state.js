/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-state.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h) {
    return { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
  }

  function edge(id, from, to, text) {
    return { id: id, from: from, to: to, kind: 'transition', text: text || '' };
  }

  function cssText(style) {
    if (!style || typeof style !== 'object') return '';
    return Object.keys(style).filter(function (k) { return style[k] != null && style[k] !== ''; })
      .map(function (k) { return k + ':' + style[k]; }).join(',');
  }

  var chart = {
    id: 'state',
    name: '状态机',
    generic: true,
    containerKinds: { composite: true },
    containerPadding: { l: 34, r: 34, t: 54, b: 28 },
    containerMin: { w: 240, h: 150 },

    nodeKinds: {
      composite: {
        label: '复合状态', defaultText: '复合状态', shape: 'layer',
        w: 360, h: 220, fill: 'rgba(47,111,237,0.032)', stroke: '#a9bede', textSize: 14, maxTextW: 260
      },
      start: {
        label: '开始', defaultText: '', shape: 'start',
        w: 28, h: 28, fill: '#4a678f', stroke: '#4a678f', textSize: 12
      },
      end: {
        label: '结束', defaultText: '', shape: 'end',
        w: 36, h: 36, fill: '#ffffff', stroke: '#4a678f', textSize: 12
      },
      state: {
        label: '状态', defaultText: '状态', shape: 'state',
        w: 150, h: 58, fill: '#f7faff', stroke: '#7a9cd4', textSize: 13.5, maxTextW: 260, pad: 30
      },
      choice: {
        label: '选择', defaultText: '', shape: 'choice',
        w: 48, h: 48, fill: '#fff8e8', stroke: '#c9a24a', textSize: 12, maxTextW: 120
      },
      fork: {
        label: '分叉', defaultText: '', shape: 'forkbar',
        w: 74, h: 10, fill: '#4a678f', stroke: '#4a678f', textSize: 12
      },
      join: {
        label: '汇合', defaultText: '', shape: 'forkbar',
        w: 74, h: 10, fill: '#4a678f', stroke: '#4a678f', textSize: 12
      },
      note: {
        label: '备注', defaultText: '备注', shape: 'note',
        w: 170, h: 62, fill: '#fff9df', stroke: '#d4b352', textSize: 12.5, maxTextW: 260, pad: 24
      }
    },

    edgeKinds: {
      transition: { label: '状态迁移', route: 'straight', marker: 'arrow', stroke: '#6b84b0' }
    },

    createDefault: function () {
      return {
        direction: 'TD',
        nodes: [
          node('st-start', 'start', 700, 80, '', 28, 28),
          node('st-pending', 'state', 700, 175, '待支付', 150, 58),
          node('st-paid', 'state', 700, 290, '已支付', 150, 58),
          node('st-processing', 'composite', 700, 455, '处理中', 380, 220),
          Object.assign(node('st-pack', 'state', 620, 455, '打包', 130, 52), { containerId: 'st-processing' }),
          Object.assign(node('st-ship', 'state', 780, 455, '发货', 130, 52), { containerId: 'st-processing' }),
          node('st-done', 'state', 700, 635, '已完成', 150, 58),
          node('st-cancel', 'state', 990, 175, '已取消', 150, 58),
          node('st-end', 'end', 700, 745, '', 36, 36)
        ],
        edges: [
          Object.assign(edge('ste-1', 'st-start', 'st-pending', ''), {}),
          edge('ste-2', 'st-pending', 'st-paid', '支付成功'),
          edge('ste-3', 'st-pending', 'st-cancel', '取消订单'),
          edge('ste-4', 'st-paid', 'st-processing', '开始处理'),
          edge('ste-5', 'st-pack', 'st-ship', '打包完成'),
          edge('ste-6', 'st-processing', 'st-done', '完成'),
          edge('ste-7', 'st-cancel', 'st-end', '关闭'),
          edge('ste-8', 'st-done', 'st-end', '结束')
        ],
        view: { x: 0, y: 0, k: 1 }
      };
    },

    createEmpty: function () {
      return { direction: 'TD', nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    },

    defaultEdge: function () { return 'transition'; },

    createMenu: function (st, world) {
      return [
        { label: '新建状态', action: function () { App.addNode('state', world); } },
        { label: '新建开始', action: function () { App.addNode('start', world); } },
        { label: '新建结束', action: function () { App.addNode('end', world); } },
        { label: '新建选择', action: function () { App.addNode('choice', world); } },
        { label: '新建分叉', action: function () { App.addNode('fork', world); } },
        { label: '新建汇合', action: function () { App.addNode('join', world); } },
        { label: '新建复合状态', action: function () { App.addNode('composite', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'composite') {
        items.push({ label: '在内部新建状态', action: function () { App.addNode('state', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ label: '在内部新建开始', action: function () { App.addNode('start', { x: item.x - 60, y: item.y - 20 }, { containerId: item.id }); } });
        items.push({ label: '在内部新建结束', action: function () { App.addNode('end', { x: item.x + 60, y: item.y + 40 }, { containerId: item.id }); } });
        items.push({ sep: true });
      }
      items.push({ label: '删除', danger: true, action: function () { App.deleteObject('node', item.id); } });
      return items;
    },

    edgeMenu: function (st, item) {
      return [
        {
          label: '反转迁移方向',
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (!e) return;
              var from = e.from; e.from = e.to; e.to = from;
            });
          }
        },
        {
          label: '恢复直线',
          disabled: !item.curve && !item.fromAnchor && !item.toAnchor,
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (!e) return;
              e.curve = null; e.fromAnchor = null; e.toAnchor = null;
            });
          }
        },
        { sep: true },
        { label: '删除迁移', danger: true, action: function () { App.deleteObject('edge', item.id); } }
      ];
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
      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });
      var containers = nodes.filter(function (n) { return n.kind === 'composite'; });
      var normal = nodes.filter(function (n) { return n.kind !== 'composite'; });
      var rootContainers = containers.filter(function (c) { return !c.containerId; });
      var loose = normal.filter(function (n) { return !n.containerId || !byId.has(n.containerId) || byId.get(n.containerId).kind !== 'composite'; });

      function layoutComposite(c, x, y) {
        var kids = normal.filter(function (n) { return n.containerId === c.id; });
        var subCs = containers.filter(function (cc) { return cc.containerId === c.id; });
        var gapX = 56, gapY = 46;
        var cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(Math.max(1, kids.length)))));
        var cellW = 0, cellH = 0;
        kids.forEach(function (k) { cellW = Math.max(cellW, k.w); cellH = Math.max(cellH, k.h); });
        var rows = Math.ceil(kids.length / cols);
        var gridW = kids.length ? cols * cellW + (cols - 1) * gapX : 0;
        var gridH = kids.length ? rows * cellH + (rows - 1) * gapY : 0;
        var pad = chart.containerPadding;
        var subW = 0, subH = 0;
        subCs.forEach(function (sc) {
          var r = layoutComposite(sc, 0, 0);
          subW = Math.max(subW, sc.w);
          subH += sc.h + 36;
        });
        c.w = Math.max(chart.containerMin.w, Math.ceil(Math.max(gridW, subW) + pad.l + pad.r));
        c.h = Math.max(chart.containerMin.h, Math.ceil(gridH + subH + pad.t + pad.b));
        c.x = U.snap(x + c.w / 2, 2);
        c.y = U.snap(y + c.h / 2, 2);
        var sx = x + pad.l + (c.w - pad.l - pad.r - gridW) / 2;
        var sy = y + pad.t;
        kids.forEach(function (k, i) {
          var col = i % cols, row = Math.floor(i / cols);
          k.x = U.snap(sx + col * (cellW + gapX) + cellW / 2, 2);
          k.y = U.snap(sy + row * (cellH + gapY) + cellH / 2, 2);
        });
        var curY = y + pad.t + gridH + (gridH ? 36 : 0);
        subCs.forEach(function (sc) {
          layoutComposite(sc, x + pad.l, curY);
          curY += sc.h + 36;
        });
        return { w: c.w, h: c.h };
      }

      var cursorX = 120, top = 110, maxH = 0;
      rootContainers.forEach(function (c) {
        var size = layoutComposite(c, cursorX, top);
        cursorX += size.w + 64;
        maxH = Math.max(maxH, size.h);
      });
      var looseTop = rootContainers.length ? top + maxH + 70 : top;
      if (loose.length) {
        var level = new Map();
        loose.forEach(function (n) { level.set(n.id, 0); });
        var looseMap = new Set(loose.map(function (n) { return n.id; }));
        for (var pass = 0; pass < loose.length; pass++) {
          var changed = false;
          edges.forEach(function (e) {
            if (!looseMap.has(e.from) || !looseMap.has(e.to) || e.from === e.to) return;
            var lv = (level.get(e.from) || 0) + 1;
            if (lv <= loose.length && lv > (level.get(e.to) || 0)) { level.set(e.to, lv); changed = true; }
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
        var gapMain = horizontal ? 86 : 76;
        var gapCross = horizontal ? 70 : 76;
        if (horizontal) {
          var x = cursorX + 40;
          levels.forEach(function (l) {
            var list = groups[l];
            list.forEach(function (n, i) {
              n.x = U.snap(x + cellW / 2, 2);
              n.y = U.snap(looseTop + 80 + i * (cellH + gapCross), 2);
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
      var edges = st.edges || [];
      var ids = new Map();
      nodes.forEach(function (n, i) { ids.set(n.id, 's' + (i + 1)); });
      var lines = ['stateDiagram-v2'];
      var dir = st.direction || 'TD';
      if (dir && dir !== 'TD') lines.push('  direction ' + (dir === 'TB' ? 'TB' : dir));
      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });
      var notes = nodes.filter(function (n) { return n.kind === 'note'; });
      var skipIds = new Set(notes.map(function (n) { return n.id; }));

      function endpoint(e, which) {
        var n = byId.get(which === 'from' ? e.from : e.to);
        if (!n) return null;
        if (n.kind === 'start' || n.kind === 'end') return '[*]';
        if (skipIds.has(n.id)) return null;
        return ids.get(n.id);
      }
      function containerOf(node) {
        if (!node) return null;
        if (node.kind === 'start' || node.kind === 'end') return node.containerId || null;
        return node.containerId || null;
      }
      function edgeLine(e) {
        var a = endpoint(e, 'from');
        var b = endpoint(e, 'to');
        if (!a || !b) return null;
        return '  ' + a + ' --> ' + b + (e.text ? ' : ' + U.mermaidText(e.text) : '');
      }
      function containerOfEdge(e) {
        var na = byId.get(e.from), nb = byId.get(e.to);
        if (!na || !nb) return null;
        var ca = containerOf(na), cb = containerOf(nb);
        return ca && ca === cb ? ca : null;
      }

      function declNode(n, indent) {
        var pad = '  '.repeat(indent);
        var id = ids.get(n.id);
        if (n.kind === 'start' || n.kind === 'end' || n.kind === 'note' || n.kind === 'choice' || n.kind === 'fork' || n.kind === 'join' || n.kind === 'composite') {
          if (n.kind === 'choice') lines.push(pad + 'state ' + id + ' <<choice>>');
          else if (n.kind === 'fork') lines.push(pad + 'state ' + id + ' <<fork>>');
          else if (n.kind === 'join') lines.push(pad + 'state ' + id + ' <<join>>');
        } else {
          lines.push(pad + 'state "' + U.mermaidText(n.text) + '" as ' + id);
        }
        var css = cssText(n.style);
        if (css) lines.push(pad + 'style ' + id + ' ' + css);
        if (n.link && n.link.url) lines.push(pad + 'click ' + id + ' href "' + n.link.url + '"');
      }

      function emitComposite(c, indent, seen) {
        var pad = '  '.repeat(indent);
        var id = ids.get(c.id);
        if (c.text) lines.push(pad + 'state "' + U.mermaidText(c.text) + '" as ' + id);
        else lines.push(pad + 'state ' + id);
        lines.push(pad + 'state ' + id + ' {');
        var kids = nodes.filter(function (n) { return n.containerId === c.id; });
        kids.forEach(function (n) {
          if (n.kind === 'composite') { if (seen.indexOf(n.id) < 0) emitComposite(n, indent + 1, seen.concat(c.id)); }
          else if (n.kind !== 'note') declNode(n, indent + 1);
        });
        if (c.concurrency) lines.push('  '.repeat(indent + 1) + '--');
        edges.forEach(function (e) {
          if (containerOfEdge(e) === c.id) {
            var ln = edgeLine(e);
            if (ln) lines.push('  '.repeat(indent + 1) + ln.slice(2));
          }
        });
        notes.forEach(function (n) {
          if ((n.containerId || null) !== c.id) return;
          emitNote(n, indent + 1);
        });
        lines.push(pad + '}');
      }
      function emitNote(n, indent) {
        var pad = '  '.repeat(indent);
        var target = n.noteOf && byId.get(n.noteOf);
        if (!target) return;
        var side = n.noteSide === 'left' ? 'left' : 'right';
        var tid = target.kind === 'composite' ? ids.get(target.id) : ids.get(target.id);
        var rows = String(n.text || '').split('\n');
        if (rows.length === 1) lines.push(pad + 'note ' + side + ' of ' + tid + ' : ' + U.mermaidText(rows[0]));
        else {
          lines.push(pad + 'note ' + side + ' of ' + tid);
          rows.forEach(function (r) { lines.push(pad + '  ' + r.trim()); });
          lines.push(pad + 'end note');
        }
      }
      var roots = nodes.filter(function (n) { return !n.containerId; });
      roots.forEach(function (n) {
        if (n.kind === 'composite') emitComposite(n, 1, []);
        else if (n.kind !== 'note') declNode(n, 1);
      });
      edges.forEach(function (e) {
        if (containerOfEdge(e)) return;
        var ln = edgeLine(e);
        if (ln) lines.push('  ' + ln.slice(2));
      });
      notes.forEach(function (n) {
        if (n.containerId) return;
        emitNote(n, 1);
      });
      lines.push('  classDef x');
      lines.pop();
      return lines.join('\n');
    }
  };

  global.Charts = global.Charts || {};
  global.Charts.state = chart;
})(window);
