/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-er.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h) {
    return { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
  }
  function edge(id, from, to, text) {
    return { id: id, from: from, to: to, kind: 'relation', text: text || '' };
  }
  function cssText(style) {
    if (!style || typeof style !== 'object') return '';
    return Object.keys(style).filter(function (k) { return style[k] != null && style[k] !== ''; })
      .map(function (k) { return k + ':' + style[k]; }).join(',');
  }

  var CARD_LEFT = { 'er-one': '||', 'er-zero-one': '|o', 'er-one-many': '}|', 'er-zero-many': '}o' };
  var CARD_RIGHT = { 'er-one': '||', 'er-zero-one': 'o|', 'er-one-many': '|{', 'er-zero-many': 'o{' };

  var chart = {
    id: 'er',
    name: '实体关系图',
    generic: true,
    containerKinds: { group: true },
    containerPadding: { l: 30, r: 30, t: 46, b: 26 },
    containerMin: { w: 240, h: 150 },

    nodeKinds: {
      group: {
        label: '分组', defaultText: '分组', shape: 'layer',
        w: 360, h: 240, fill: 'rgba(47,111,237,0.032)', stroke: '#a9bede', textSize: 14, maxTextW: 260
      },
      entity: {
        label: '实体', defaultText: '实体', shape: 'entityCard',
        w: 190, h: 60, fill: '#ffffff', stroke: '#7a9cd4', textSize: 12.5, textFill: '#25324a'
      }
    },

    edgeKinds: {
      relation: { label: '关系', route: 'straight', marker: 'none', stroke: '#6b84b0' }
    },

    createDefault: function () {
      return {
        direction: 'LR',
        nodes: [
          Object.assign(node('er-customer', 'entity', 180, 300, 'CUSTOMER', 190, 60), {
            fields: [
              { type: 'string', name: 'id', keys: ['PK'], comment: '' },
              { type: 'string', name: 'name', keys: [], comment: '客户姓名' },
              { type: 'string', name: 'phone', keys: ['UK'], comment: '' }
            ]
          }),
          Object.assign(node('er-order', 'entity', 500, 300, 'ORDER', 190, 60), {
            fields: [
              { type: 'string', name: 'id', keys: ['PK'], comment: '' },
              { type: 'string', name: 'customer_id', keys: ['FK'], comment: '' },
              { type: 'date', name: 'created_at', keys: [], comment: '下单时间' }
            ]
          }),
          Object.assign(node('er-item', 'entity', 840, 300, 'LINE-ITEM', 200, 60), {
            fields: [
              { type: 'string', name: 'order_id', keys: ['PK', 'FK'], comment: '' },
              { type: 'string', name: 'product_id', keys: ['PK', 'FK'], comment: '' },
              { type: 'int', name: 'quantity', keys: [], comment: '' }
            ]
          })
        ],
        edges: [
          Object.assign(edge('ere-1', 'er-customer', 'er-order', '下单'), {
            cardLeft: '||', cardRight: 'o{', identifying: true,
            markerStart: 'er-one', markerEnd: 'er-zero-many', dashed: false
          }),
          Object.assign(edge('ere-2', 'er-order', 'er-item', '包含'), {
            cardLeft: '||', cardRight: '|{', identifying: true,
            markerStart: 'er-one', markerEnd: 'er-one-many', dashed: false
          })
        ],
        view: { x: 0, y: 0, k: 1 }
      };
    },

    createEmpty: function () {
      return { direction: 'LR', nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    },

    defaultEdge: function () { return 'relation'; },

    createMenu: function (st, world) {
      return [
        { label: '新建实体', action: function () { App.addNode('entity', world); } },
        { label: '新建分组', action: function () { App.addNode('group', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'entity') {
        items.push({
          label: '添加字段',
          action: function () {
            App.mutate(function (s) {
              var n = s.nodes.find(function (x) { return x.id === item.id; });
              if (!n) return;
              if (!Array.isArray(n.fields)) n.fields = [];
              n.fields.push({ type: 'string', name: 'field', keys: [], comment: '' });
              global.Render.fitNode(n, chart.nodeKinds[n.kind]);
            });
            App.toast('已添加字段，双击单元格编辑');
          }
        });
        items.push({
          label: '删除字段',
          disabled: !(item.fields && item.fields.length),
          action: function () {
            App.mutate(function (s) {
              var n = s.nodes.find(function (x) { return x.id === item.id; });
              if (!n || !Array.isArray(n.fields)) return;
              n.fields.pop();
              global.Render.fitNode(n, chart.nodeKinds[n.kind]);
            });
          }
        });
        items.push({ sep: true });
      } else if (item.kind === 'group') {
        items.push({ label: '在分组内新建实体', action: function () { App.addNode('entity', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ sep: true });
      }
      items.push({ label: '删除', danger: true, action: function () { App.deleteObject('node', item.id); } });
      return items;
    },

    edgeMenu: function (st, item) {
      var defs = [
        { id: 'er-one', label: '恰好一个 (||)' },
        { id: 'er-zero-one', label: '零或一个 (|o)' },
        { id: 'er-one-many', label: '一个或多个 (|{)' },
        { id: 'er-zero-many', label: '零或多个 (o{' }
      ];
      var items = [];
      defs.forEach(function (d) {
        items.push({
          label: '起点：' + d.label,
          active: item.markerStart === d.id,
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (!e) return;
              e.markerStart = d.id;
              e.cardLeft = CARD_LEFT[d.id];
            });
          }
        });
      });
      defs.forEach(function (d) {
        items.push({
          label: '终点：' + d.label,
          active: item.markerEnd === d.id,
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (!e) return;
              e.markerEnd = d.id;
              e.cardRight = CARD_RIGHT[d.id];
            });
          }
        });
      });
      items.push({ sep: true });
      items.push({
        label: '切换实线/虚线',
        action: function () {
          App.mutate(function (s) {
            var e = s.edges.find(function (x) { return x.id === item.id; });
            if (!e) return;
            var next = !(e.dashed || e.identifying === false);
            e.dashed = next;
            e.identifying = !next;
          });
        }
      });
      items.push({
        label: '反转关系方向',
        action: function () {
          App.mutate(function (s) {
            var e = s.edges.find(function (x) { return x.id === item.id; });
            if (!e) return;
            var f = e.from; e.from = e.to; e.to = f;
            var ms = e.markerStart; e.markerStart = e.markerEnd; e.markerEnd = ms;
            var cl = e.cardLeft; e.cardLeft = e.cardRight; e.cardRight = cl;
          });
        }
      });
      items.push({ sep: true });
      items.push({ label: '删除关系', danger: true, action: function () { App.deleteObject('edge', item.id); } });
      return items;
    },

    autoLayout: function (st) {
      var nodes = st.nodes || [];
      var edges = st.edges || [];
      if (!nodes.length) return;
      nodes.forEach(function (n) { global.Render.fitNode(n, chart.nodeKinds[n.kind]); });
      var groups = nodes.filter(function (n) { return n.kind === 'group'; });
      var entities = nodes.filter(function (n) { return n.kind !== 'group'; });
      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });
      var rootGroups = groups.filter(function (g) { return !g.containerId; });
      var loose = entities.filter(function (n) { return !n.containerId || !byId.has(n.containerId) || byId.get(n.containerId).kind !== 'group'; });

      function layoutGroup(g, x, y) {
        var kids = entities.filter(function (n) { return n.containerId === g.id; });
        var subGs = groups.filter(function (gg) { return gg.containerId === g.id; });
        var cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(Math.max(1, kids.length)))));
        var gapX = 52, gapY = 44;
        var cellW = 0, cellH = 0;
        kids.forEach(function (k) { cellW = Math.max(cellW, k.w); cellH = Math.max(cellH, k.h); });
        var rows = Math.ceil(kids.length / cols);
        var gridW = kids.length ? cols * cellW + (cols - 1) * gapX : 0;
        var gridH = kids.length ? rows * cellH + (rows - 1) * gapY : 0;
        var subW = 0, subH = 0;
        subGs.forEach(function (sg) { var s = layoutGroup(sg, 0, 0); subW = Math.max(subW, sg.w); subH += sg.h + 36; });
        var pad = chart.containerPadding;
        g.w = Math.max(chart.containerMin.w, Math.ceil(Math.max(gridW, subW) + pad.l + pad.r));
        g.h = Math.max(chart.containerMin.h, Math.ceil(gridH + subH + pad.t + pad.b));
        g.x = U.snap(x + g.w / 2, 2);
        g.y = U.snap(y + g.h / 2, 2);
        var sy = y + pad.t;
        var sx = x + pad.l + (g.w - pad.l - pad.r - gridW) / 2;
        kids.forEach(function (k, i) {
          var col = i % cols, row = Math.floor(i / cols);
          k.x = U.snap(sx + col * (cellW + gapX) + cellW / 2, 2);
          k.y = U.snap(sy + row * (cellH + gapY) + cellH / 2, 2);
        });
        var curY = y + pad.t + gridH + (gridH ? 36 : 0);
        subGs.forEach(function (sg) { layoutGroup(sg, x + pad.l, curY); curY += sg.h + 36; });
        return { w: g.w, h: g.h };
      }
      var cx = 100, top = 100, maxH = 0;
      rootGroups.forEach(function (g) { var s = layoutGroup(g, cx, top); cx += s.w + 60; maxH = Math.max(maxH, s.h); });
      var looseTop = rootGroups.length ? top + maxH + 70 : top;
      if (loose.length) {
        var cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(loose.length))));
        var cellW2 = 0, cellH2 = 0;
        loose.forEach(function (n) { cellW2 = Math.max(cellW2, n.w); cellH2 = Math.max(cellH2, n.h); });
        var gapX2 = 90, gapY2 = 80;
        var rows2 = Math.ceil(loose.length / cols);
        var totalW = cols * cellW2 + (cols - 1) * gapX2;
        loose.forEach(function (n, i) {
          var col = i % cols, row = Math.floor(i / cols);
          n.x = U.snap(700 - totalW / 2 + cellW2 / 2 + col * (cellW2 + gapX2), 2);
          n.y = U.snap(looseTop + cellH2 / 2 + row * (cellH2 + gapY2), 2);
        });
      }
    },

    mermaid: function (st) {
      var nodes = st.nodes || [];
      var ids = new Map();
      var lines = ['erDiagram'];
      if (st.direction) lines.push('  direction ' + st.direction);
      var used = {};
      function uniqueEntId(text) {
        var name = String(text == null ? '' : text).trim() || 'Entity';
        var base;
        if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(name) && name !== 'erDiagram') {
          base = name;
        } else {
          base = '"' + name.replace(/"/g, '') + '"';
        }
        var id = base;
        if (used[id]) {
          var i = 2;
          while (used[id + '_' + i]) i++;
          id = id.charAt(0) === '"' ? '"' + name + ' ' + i + '"' : id + '_' + i;
        }
        used[id] = true;
        return id;
      }
      nodes.forEach(function (n) {
        if (n.kind === 'entity') ids.set(n.id, uniqueEntId(n.text));
      });
      var groupSeq = 0;
      function uniqueGroupId() {
        var id;
        do {
          groupSeq++;
          id = 'sg_' + groupSeq;
        } while (used[id]);
        used[id] = true;
        return id;
      }
      nodes.forEach(function (n) {
        if (n.kind === 'group') ids.set(n.id, uniqueGroupId());
      });
      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });

      function entityBlock(n, indent) {
        var pad = '  '.repeat(indent);
        var id = ids.get(n.id);
        var fields = n.fields || [];
        if (!fields.length) {
          lines.push(pad + id);
          return;
        }
        lines.push(pad + id + ' {');
        fields.forEach(function (f) {
          var t = (f.type || 'string') + (f.optional ? '?' : '');
          var namePart = f.name || '';
          var keys = Array.isArray(f.keys) ? f.keys.join(', ') : (f.keys || '');
          var line = pad + '    ' + t + ' ' + namePart;
          if (keys) line += ' ' + keys;
          if (f.comment) line += ' "' + String(f.comment).replace(/"/g, '') + '"';
          lines.push(line.trimEnd());
        });
        lines.push(pad + '}');
      }
      var groups = nodes.filter(function (n) { return n.kind === 'group'; });
      function emitGroup(g, indent, seen) {
        var pad = '  '.repeat(indent);
        var gid = ids.get(g.id);
        lines.push(pad + 'subgraph ' + gid + '["' + U.mermaidText(g.text) + '"]');
        if (st.direction) lines.push(pad + '  direction ' + st.direction);
        var subs = groups.filter(function (gg) { return gg.containerId === g.id; });
        nodes.filter(function (n) { return n.kind === 'entity' && n.containerId === g.id; }).forEach(function (n) {
          entityBlock(n, indent + 1);
        });
        subs.forEach(function (sg) { if (seen.indexOf(sg.id) < 0) emitGroup(sg, indent + 1, seen.concat(g.id)); });
        lines.push(pad + 'end');
      }
      var rootGroups = groups.filter(function (g) { return !g.containerId || !byId.has(g.containerId); });
      rootGroups.forEach(function (g) { emitGroup(g, 1, []); });
      nodes.forEach(function (n) {
        if (n.kind !== 'entity') return;
        if (n.containerId && byId.get(n.containerId) && byId.get(n.containerId).kind === 'group') return;
        entityBlock(n, 1);
      });

      (st.edges || []).forEach(function (e) {
        var from = ids.get(e.from);
        var to = ids.get(e.to);
        if (!from || !to) return;
        var left = e.cardLeft || CARD_LEFT[e.markerStart] || '||';
        var right = e.cardRight || CARD_RIGHT[e.markerEnd] || '||';
        var rel = (e.dashed ? '..' : '--');
        var label = e.text ? ' : ' + U.mermaidText(e.text) : '';
        lines.push('  ' + from + ' ' + left + rel + right + ' ' + to + label);
      });
      nodes.forEach(function (n) {
        if (n.kind !== 'entity') return;
        var css = cssText(n.style);
        if (css) lines.push('  style ' + ids.get(n.id) + ' ' + css);
        if (n.link && n.link.url) lines.push('  click ' + ids.get(n.id) + ' href "' + n.link.url + '"');
      });
      return lines.join('\n');
    }
  };

  global.Charts = global.Charts || {};
  global.Charts.er = chart;
})(window);
