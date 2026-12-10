(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h) {
    return { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
  }

  function edge(id, from, to, kind, text) {
    return { id: id, from: from, to: to, kind: kind, text: text || '' };
  }

  var EDGE_LABELS = {
    assoc: '关联',
    include: '包含',
    extend: '扩展',
    generalize: '泛化'
  };

  var chart = {
    id: 'usecase',
    name: '用例图',
    generic: true,

    nodeKinds: {
      actor: {
        label: '参与者',
        defaultText: '参与者',
        shape: 'actor',
        w: 64,
        h: 96,
        fill: '#ffffff',
        stroke: '#4a678f',
        textSize: 13,
        maxTextW: 156
      },
      usecase: {
        label: '用例',
        defaultText: '用例',
        shape: 'ellipse',
        w: 172,
        h: 76,
        fill: '#f5f9ff',
        stroke: '#7aa0d8',
        textSize: 13.5,
        maxTextW: 300,
        pad: 44
      },
      boundary: {
        label: '系统边界',
        defaultText: '系统边界',
        shape: 'boundary',
        w: 680,
        h: 340,
        fill: 'rgba(47,111,237,0.035)',
        stroke: '#93aed9',
        textSize: 13
      }
    },

    edgeKinds: {
      assoc: { label: '关联', route: 'straight', marker: 'none', stroke: '#8aa0c2' },
      include: { label: '包含', route: 'straight', marker: 'open', dashed: true, stroke: '#8aa0c2' },
      extend: { label: '扩展', route: 'straight', marker: 'open', dashed: true, stroke: '#8aa0c2' },
      generalize: { label: '泛化', route: 'straight', marker: 'hollow', stroke: '#8aa0c2' }
    },

    createDefault: function () {
      return {
        nodes: [
          node('uc-boundary', 'boundary', 700, 400, '在线课程平台', 700, 440),
          node('uc-actor-student', 'actor', 190, 400, '学生', 64, 96),
          node('uc-actor-teacher', 'actor', 1140, 400, '教师', 64, 96),
          node('uc-browse', 'usecase', 520, 280, '浏览课程', 172, 76),
          node('uc-pay', 'usecase', 520, 390, '支付课程', 172, 76),
          node('uc-homework', 'usecase', 560, 500, '提交作业', 172, 76),
          node('uc-buy', 'usecase', 810, 280, '购买课程', 172, 76),
          node('uc-watch', 'usecase', 880, 390, '观看视频', 172, 76),
          node('uc-grade', 'usecase', 860, 500, '批改作业', 172, 76)
        ],
        edges: [
          edge('uce-1', 'uc-actor-student', 'uc-browse', 'assoc'),
          edge('uce-2', 'uc-actor-student', 'uc-pay', 'assoc'),
          edge('uce-3', 'uc-actor-student', 'uc-homework', 'assoc'),
          edge('uce-4', 'uc-actor-teacher', 'uc-buy', 'assoc'),
          edge('uce-5', 'uc-actor-teacher', 'uc-watch', 'assoc'),
          edge('uce-6', 'uc-actor-teacher', 'uc-grade', 'assoc'),
          edge('uce-7', 'uc-buy', 'uc-pay', 'include')
        ],
        view: { x: 0, y: 0, k: 1 }
      };
    },

    createEmpty: function () {
      return { nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    },

    defaultEdge: function () {
      return 'assoc';
    },

    dragGroup: function (st, node) {
      if (!node || node.kind !== 'boundary') return null;
      var x1 = node.x - node.w / 2;
      var x2 = node.x + node.w / 2;
      var y1 = node.y - node.h / 2;
      var y2 = node.y + node.h / 2;
      var ids = [node.id];
      (st.nodes || []).forEach(function (n) {
        if (n.id === node.id || n.kind === 'boundary') return;
        if (n.x >= x1 - 4 && n.x <= x2 + 4 && n.y >= y1 - 4 && n.y <= y2 + 4) ids.push(n.id);
      });
      return ids;
    },

    createMenu: function (st, world) {
      return [
        { label: '新建参与者', action: function () { App.addNode('actor', world); } },
        { label: '新建用例', action: function () { App.addNode('usecase', world); } },
        { label: '新建系统边界', action: function () { App.addNode('boundary', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      return [
        { label: '删除', danger: true, action: function () { App.deleteObject('node', item.id); } }
      ];
    },

    edgeMenu: function (st, item) {
      var items = [];
      Object.keys(EDGE_LABELS).forEach(function (kind) {
        items.push({
          label: EDGE_LABELS[kind] + (kind === 'assoc' ? '（实线）' : kind === 'generalize' ? '（空心三角）' : '（虚线箭头）'),
          active: item.kind === kind,
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (e) e.kind = kind;
            });
            App.toast(global.I18n.t('连线已切换为「%s」', global.I18n.t(EDGE_LABELS[kind])));
          }
        });
      });
      items.push({ sep: true });
      items.push({ label: '删除连线', danger: true, action: function () { App.deleteObject('edge', item.id); } });
      return items;
    },

    autoLayout: function (st) {
      if (!st.nodes.length) return;
      var boundary = null;
      var actors = [];
      var usecases = [];
      st.nodes.forEach(function (n) {
        if (n.kind === 'boundary') boundary = n;
        else if (n.kind === 'actor') actors.push(n);
        else usecases.push(n);
      });

      if (boundary) {
        boundary.w = Math.max(boundary.w, 640);
        boundary.h = Math.max(boundary.h, 360);
        if (!boundary.x) boundary.x = 700;
        if (!boundary.y) boundary.y = 400;
      }

      var areaX1 = boundary ? boundary.x - boundary.w / 2 + 70 : 480;
      var areaX2 = boundary ? boundary.x + boundary.w / 2 - 70 : 1040;
      var startY = boundary ? boundary.y - boundary.h / 2 + 80 : 220;
      var cols = Math.max(2, Math.floor((areaX2 - areaX1) / 230));
      usecases.forEach(function (n, i) {
        var row = Math.floor(i / cols);
        var col = i % cols;
        n.x = U.snap(areaX1 + col * 230 + 80, 2);
        n.y = U.snap(startY + row * 130, 2);
      });

      var leftActors = actors.filter(function (n) { return !boundary || n.x < boundary.x; });
      var rightActors = actors.filter(function (n) { return boundary && n.x >= boundary.x; });
      var place = function (arr, x) {
        arr.forEach(function (n, i) {
          n.x = U.snap(x, 2);
          n.y = U.snap((boundary ? boundary.y : 380) + (i - (arr.length - 1) / 2) * 150, 2);
        });
      };
      place(leftActors, boundary ? boundary.x - boundary.w / 2 - 140 : 200);
      place(rightActors, boundary ? boundary.x + boundary.w / 2 + 140 : 1180);
    },

    mermaid: function (st) {
      var ids = new Map();
      var lines = ['flowchart LR'];
      st.nodes.forEach(function (n, i) {
        if (n.kind === 'boundary') return;
        var id = 'n' + (i + 1);
        ids.set(n.id, id);
        if (n.kind === 'actor') {
          lines.push('  ' + id + '(["' + U.mermaidText(n.text) + '"])');
        } else {
          lines.push('  ' + id + '(("' + U.mermaidText(n.text) + '"))');
        }
      });
      st.edges.forEach(function (e) {
        var from = ids.get(e.from);
        var to = ids.get(e.to);
        if (!from || !to) return;
        var text = e.text ? U.mermaidText(e.text) : '';
        if (e.kind === 'assoc') {
          lines.push('  ' + from + (text ? ' ---|' + text + '| ' : ' --- ') + to);
        } else if (e.kind === 'generalize') {
          lines.push('  ' + from + ' ==>' + (text ? '|' + text + '| ' : ' ') + to);
        } else {
          var stereo = e.kind === 'extend' ? '«extend»' : '«include»';
          lines.push('  ' + from + ' -.->|' + (text || stereo) + '| ' + to);
        }
      });
      return lines.join('\n');
    }
  };

  global.Charts = global.Charts || {};
  global.Charts.usecase = chart;
})(window);
