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

    // 自动排列：按父子关系构建生成树，用按实际宽高计算的紧凑树布局；
    // 先按文字重算节点尺寸，再让每个子树占用独立横向区间，保证同层节点不重叠、父节点居中于子节点上方。
    autoLayout: function (st) {
      var nodes = st.nodes || [];
      if (!nodes.length) return;

      nodes.forEach(function (n) {
        global.Render.fitNode(n, chart.nodeKinds[n.kind]);
      });

      var byId = new Map();
      var linkTo = new Map();
      var indeg = new Map();
      nodes.forEach(function (n) {
        byId.set(n.id, n);
        linkTo.set(n.id, []);
        indeg.set(n.id, 0);
      });

      // 去重并忽略自环，避免重复连线干扰层级计算
      var seen = new Set();
      (st.edges || []).forEach(function (e) {
        if (!e || e.from === e.to) return;
        if (!byId.has(e.from) || !byId.has(e.to)) return;
        var key = e.from + '\u0000' + e.to;
        if (seen.has(key)) return;
        seen.add(key);
        linkTo.get(e.from).push(e.to);
        indeg.set(e.to, indeg.get(e.to) + 1);
      });

      // 每个节点只保留一条入边参与排版；多父节点与回边不构成树结构
      var children = new Map();
      var roots = [];
      var visited = new Set();
      nodes.forEach(function (n) { children.set(n.id, []); });

      function grow(rootId) {
        roots.push(rootId);
        visited.add(rootId);
        var queue = [rootId];
        var head = 0;
        while (head < queue.length) {
          var id = queue[head++];
          linkTo.get(id).forEach(function (kid) {
            if (visited.has(kid)) return;
            visited.add(kid);
            children.get(id).push(kid);
            queue.push(kid);
          });
        }
      }

      var ordered = nodes.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
      ordered.forEach(function (n) {
        if (indeg.get(n.id) === 0 && !visited.has(n.id)) grow(n.id);
      });
      // 环或独立连通块中没有入度为 0 的节点，按横坐标顺序选起点，确保所有节点都有层级
      ordered.forEach(function (n) {
        if (!visited.has(n.id)) grow(n.id);
      });

      children.forEach(function (list) {
        list.sort(function (a, b) {
          var na = byId.get(a);
          var nb = byId.get(b);
          return na.x - nb.x || na.y - nb.y;
        });
      });

      var GAP_X = 40;
      var GAP_ROOT = 80;
      var GAP_Y = 72;
      var TOP = 110;

      // 自底向上计算每个子树占用的宽度
      var subtreeW = new Map();
      function measure(id) {
        var width = byId.get(id).w;
        var kids = children.get(id);
        if (kids.length) {
          var kidsW = 0;
          kids.forEach(function (kid, i) {
            kidsW += measure(kid) + (i ? GAP_X : 0);
          });
          width = Math.max(width, kidsW);
        }
        subtreeW.set(id, width);
        return width;
      }
      roots.forEach(measure);

      var totalW = 0;
      roots.forEach(function (rid, i) {
        totalW += subtreeW.get(rid) + (i ? GAP_ROOT : 0);
      });
      var cx = nodes.reduce(function (sum, n) { return sum + n.x; }, 0) / nodes.length;
      var cursor = cx - totalW / 2;

      var levels = [];
      function place(id, leftEdge, depth) {
        var node = byId.get(id);
        var width = subtreeW.get(id);
        node.x = U.snap(leftEdge + width / 2, 2);
        (levels[depth] = levels[depth] || []).push(node);
        var kids = children.get(id);
        if (!kids.length) return;
        var kidsW = 0;
        kids.forEach(function (kid, i) {
          kidsW += subtreeW.get(kid) + (i ? GAP_X : 0);
        });
        // 子节点整体居中于父节点下方；子节点比父节点宽时父节点仍居中于子节点上方
        var childLeft = leftEdge + (width - kidsW) / 2;
        kids.forEach(function (kid) {
          place(kid, childLeft, depth + 1);
          childLeft += subtreeW.get(kid) + GAP_X;
        });
      }
      roots.forEach(function (rid) {
        place(rid, cursor, 0);
        cursor += subtreeW.get(rid) + GAP_ROOT;
      });

      // 按每层实际最大高度逐层堆叠，避免多行节点上下重叠
      var y = TOP;
      var prevH = 0;
      for (var d = 0; d < levels.length; d++) {
        var rowH = 0;
        levels[d].forEach(function (n) { rowH = Math.max(rowH, n.h); });
        if (d > 0) y += prevH / 2 + GAP_Y + rowH / 2;
        levels[d].forEach(function (n) { n.y = U.snap(y, 2); });
        prevH = rowH;
      }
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
