/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-hierarchy.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;

  function node(id, x, y, text) {
    return { id: id, kind: 'hier', x: x, y: y, w: 150, h: 52, text: text };
  }

  function edge(id, from, to) {
    return { id: id, from: from, to: to, kind: 'tree', text: '' };
  }

  function depthOf(st, item) {
    var depth = 0;
    var cur = item;
    var guard = 0;
    while (guard < 30) {
      var incoming = null;
      for (var i = 0; i < st.edges.length; i++) {
        if (st.edges[i].to === cur.id && st.edges[i].kind === 'tree') {
          incoming = st.edges[i];
          break;
        }
      }
      if (!incoming) break;
      var parent = null;
      for (var j = 0; j < st.nodes.length; j++) {
        if (st.nodes[j].id === incoming.from) {
          parent = st.nodes[j];
          break;
        }
      }
      if (!parent) break;
      depth++;
      cur = parent;
      guard++;
    }
    return depth;
  }

  var chart = {
    id: 'hierarchy',
    name: '层次图',
    generic: true,

    nodeKinds: {
      hier: {
        label: '节点',
        defaultText: '节点',
        shape: 'roundrect',
        w: 150,
        h: 52,
        fill: '#ffffff',
        stroke: '#9fb8dc',
        textSize: 14,
        maxTextW: 320,
        pad: 30
      }
    },

    edgeKinds: {
      tree: { label: '层级', route: 'tree', marker: 'none', stroke: '#9cb2d4' }
    },

    createDefault: function () {
      var nodes = [
        node('h-root', 700, 110, '产品中台'),
        node('h-front', 300, 236, '前端体验层'),
        node('h-service', 700, 236, '业务服务层'),
        node('h-data', 1100, 236, '数据智能层'),
        node('h-web', 200, 362, 'Web 应用'),
        node('h-mobile', 400, 362, '移动应用'),
        node('h-user', 600, 362, '用户服务'),
        node('h-order', 800, 362, '订单服务'),
        node('h-warehouse', 1000, 362, '数据仓库'),
        node('h-stream', 1200, 362, '实时计算')
      ];
      var edges = [
        edge('he-1', 'h-root', 'h-front'),
        edge('he-2', 'h-root', 'h-service'),
        edge('he-3', 'h-root', 'h-data'),
        edge('he-4', 'h-front', 'h-web'),
        edge('he-5', 'h-front', 'h-mobile'),
        edge('he-6', 'h-service', 'h-user'),
        edge('he-7', 'h-service', 'h-order'),
        edge('he-8', 'h-data', 'h-warehouse'),
        edge('he-9', 'h-data', 'h-stream')
      ];
      return { nodes: nodes, edges: edges, view: { x: 0, y: 0, k: 1 } };
    },

    createEmpty: function () {
      return { nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    },

    styleNode: function (item, st) {
      var depth = depthOf(st, item);
      if (depth === 0) {
        return { fill: '#e9f1ff', stroke: '#5b86d6', textFill: '#1f3d70', strokeWidth: 1.8 };
      }
      if (depth === 1) {
        return { fill: '#ffffff', stroke: '#a4bbdd' };
      }
      return { fill: '#f7fafe', stroke: '#c3d3ea' };
    },

    defaultEdge: function () {
      return 'tree';
    },

    createMenu: function (st, world) {
      return [
        { label: '新建节点', action: function () { App.addNode('hier', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      return [
        {
          label: '添加子节点',
          action: function () {
            App.addNode('hier', { x: item.x + 170, y: item.y + 120 }, { parentId: item.id, text: global.I18n.t('子节点') });
          }
        },
        { sep: true },
        { label: '删除节点', danger: true, action: function () { App.deleteObject('node', item.id); } }
      ];
    },

    edgeMenu: function (st, item) {
      return [
        {
          label: '反转层级方向',
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (!e) return;
              var from = e.from;
              e.from = e.to;
              e.to = from;
            });
          }
        },
        { sep: true },
        { label: '删除连线', danger: true, action: function () { App.deleteObject('edge', item.id); } }
      ];
    },

    autoLayout: function (st) {
      var nodes = st.nodes;
      if (!nodes.length) return;
      var byId = new Map();
      var children = new Map();
      var indeg = new Map();
      nodes.forEach(function (n) {
        byId.set(n.id, n);
        children.set(n.id, []);
        indeg.set(n.id, 0);
      });
      st.edges.forEach(function (e) {
        if (!byId.has(e.from) || !byId.has(e.to)) return;
        children.get(e.from).push(e.to);
        indeg.set(e.to, indeg.get(e.to) + 1);
      });

      var roots = nodes.filter(function (n) { return indeg.get(n.id) === 0; });
      if (!roots.length) roots = [nodes[0]];

      var level = new Map();
      var queue = [];
      roots.forEach(function (n) {
        level.set(n.id, 0);
        queue.push(n.id);
      });
      var guard = 0;
      while (queue.length && guard < 2000) {
        guard++;
        var id = queue.shift();
        var base = level.get(id) || 0;
        (children.get(id) || []).forEach(function (kid) {
          if (level.has(kid)) return;
          level.set(kid, base + 1);
          queue.push(kid);
        });
      }
      nodes.forEach(function (n) {
        if (!level.has(n.id)) level.set(n.id, 0);
      });

      var rows = new Map();
      nodes.forEach(function (n) {
        var l = level.get(n.id);
        if (!rows.has(l)) rows.set(l, []);
        rows.get(l).push(n);
      });

      var cx = 700;
      if (nodes.length) {
        cx = nodes.reduce(function (sum, n) { return sum + n.x; }, 0) / nodes.length;
      }
      var gapX = 200;
      var gapY = 124;
      var maxLevel = 0;
      rows.forEach(function (arr, l) {
        maxLevel = Math.max(maxLevel, l);
        arr.sort(function (a, b) { return a.x - b.x; });
        var total = (arr.length - 1) * gapX;
        arr.forEach(function (n, i) {
          n.x = U.snap(cx - total / 2 + i * gapX, 2);
          n.y = U.snap(110 + l * gapY, 2);
        });
      });
      if (maxLevel > 20) return;
    },

    mermaid: function (st) {
      var ids = new Map();
      var lines = ['flowchart TD'];
      st.nodes.forEach(function (n, i) {
        var id = 'n' + (i + 1);
        ids.set(n.id, id);
        lines.push('  ' + id + '["' + U.mermaidText(n.text) + '"]');
      });
      st.edges.forEach(function (e) {
        var from = ids.get(e.from);
        var to = ids.get(e.to);
        if (!from || !to) return;
        var label = e.text ? '|' + U.mermaidText(e.text) + '|' : '';
        lines.push('  ' + from + ' -->' + label + ' ' + to);
      });
      return lines.join('\n');
    }
  };

  global.Charts = global.Charts || {};
  global.Charts.hierarchy = chart;
})(window);
