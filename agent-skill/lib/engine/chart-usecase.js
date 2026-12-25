/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-usecase.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h, parentId) {
    var n = { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
    if (parentId) n.containerId = parentId;
    return n;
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
    containerKinds: { boundary: true },
    usecaseRequiresBoundary: true,
    containerPadding: { l: 44, r: 44, t: 52, b: 32 },
    containerMin: { w: 300, h: 180 },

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
          node('uc-browse', 'usecase', 520, 280, '浏览课程', 172, 76, 'uc-boundary'),
          node('uc-pay', 'usecase', 520, 390, '支付课程', 172, 76, 'uc-boundary'),
          node('uc-homework', 'usecase', 560, 500, '提交作业', 172, 76, 'uc-boundary'),
          node('uc-buy', 'usecase', 810, 280, '购买课程', 172, 76, 'uc-boundary'),
          node('uc-watch', 'usecase', 880, 390, '观看视频', 172, 76, 'uc-boundary'),
          node('uc-grade', 'usecase', 860, 500, '批改作业', 172, 76, 'uc-boundary')
        ],
        edges: [
          edge('uce-1', 'uc-actor-student', 'uc-browse', 'assoc'),
          edge('uce-2', 'uc-actor-student', 'uc-pay', 'assoc'),
          edge('uce-3', 'uc-actor-student', 'uc-homework', 'assoc'),
          edge('uce-4', 'uc-actor-teacher', 'uc-buy', 'assoc'),
          edge('uce-5', 'uc-actor-teacher', 'uc-watch', 'assoc'),
          edge('uce-6', 'uc-actor-teacher', 'uc-grade', 'assoc'),
          edge('uce-7', 'uc-buy', 'uc-pay', 'include'),
          edge('uce-8', 'uc-watch', 'uc-browse', 'extend')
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
        { label: '新建系统边界', action: function () { App.addNode('boundary', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'boundary') {
        items.push({
          label: '新建用例',
          action: function () {
            App.addNode('usecase', { x: item.x, y: item.y + 20 }, { containerId: item.id });
          }
        });
        items.push({
          label: '新建子边界',
          action: function () {
            App.addNode('boundary', { x: item.x + 30, y: item.y + 20 }, { containerId: item.id });
          }
        });
        items.push({ sep: true });
      }
      items.push({ label: '删除', danger: true, action: function () { App.deleteObject('node', item.id); } });
      return items;
    },

    edgeMenu: function (st, item) {
      var items = [];
      Object.keys(EDGE_LABELS).forEach(function (kind) {
        items.push({
          label: EDGE_LABELS[kind],
          icon: (kind === 'include' || kind === 'extend') ? U.menuIcons.lineDashed : U.menuIcons.lineSolid,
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
      items.push({
        label: '恢复直线',
        icon: U.menuIcons.lineSolid,
        disabled: !item.fromAnchor && !item.toAnchor && !item.curve,
        action: function () {
          App.mutate(function (s) {
            var e = s.edges.find(function (x) { return x.id === item.id; });
            if (!e) return;
            e.fromAnchor = null;
            e.toAnchor = null;
            delete e.curve;
          });
        }
      });
      items.push({ sep: true });
      items.push({ label: '删除连线', danger: true, action: function () { App.deleteObject('edge', item.id); } });
      return items;
    },

    autoLayout: function (st) {
      if (!st.nodes.length) return;
      var PAD_X = 70;
      var TOP_PAD = 78;
      var BOTTOM_PAD = 36;
      var COL_W = 220;
      var ROW_H = 122;
      var GAP = 40;

      function childrenOf(id, kind) {
        return st.nodes.filter(function (n) {
          return (n.containerId || null) === (id || null) && n.kind === kind;
        });
      }
      function shiftSubtree(b, dx, dy) {
        b.x += dx;
        b.y += dy;
        childrenOf(b.id, 'boundary').forEach(function (c) { shiftSubtree(c, dx, dy); });
        childrenOf(b.id, 'usecase').forEach(function (u) { u.x += dx; u.y += dy; });
      }

      var roots = st.nodes.filter(function (n) { return n.kind === 'boundary' && !n.containerId; });
      if (!roots.length) {
        roots = st.nodes.filter(function (n) { return n.kind === 'boundary'; });
      }

      function layoutBoundary(b) {
        var kids = childrenOf(b.id, 'boundary').slice().sort(function (a, c) { return a.y - c.y || a.x - c.x; });
        kids.forEach(layoutBoundary);

        var usecases = childrenOf(b.id, 'usecase').slice().sort(function (a, c) { return a.y - c.y || a.x - c.x; });
        var top = b.y - b.h / 2;
        var left = b.x - b.w / 2;
        var innerW = Math.max(320, b.w - 2 * PAD_X);
        var cols = Math.max(2, Math.floor(innerW / COL_W));
        var usedCols = Math.min(cols, Math.max(1, usecases.length));
        var startX = b.x - (usedCols - 1) * COL_W / 2;
        var startY = top + TOP_PAD;
        usecases.forEach(function (n, i) {
          n.x = U.snap(startX + (i % cols) * COL_W, 2);
          n.y = U.snap(startY + Math.floor(i / cols) * ROW_H, 2);
        });

        var bottom = Math.max(top + 130, startY + Math.max(0, Math.ceil(usecases.length / Math.max(1, cols)) - 1) * ROW_H + 58);
        kids.forEach(function (kid) {
          var targetX = b.x;
          var targetY = bottom + GAP + kid.h / 2;
          shiftSubtree(kid, targetX - kid.x, targetY - kid.y);
          bottom = Math.max(bottom, targetY + kid.h / 2);
        });

        var contentLeft = Infinity;
        var contentRight = -Infinity;
        var contentBottom = bottom;
        usecases.forEach(function (n) {
          contentLeft = Math.min(contentLeft, n.x - n.w / 2);
          contentRight = Math.max(contentRight, n.x + n.w / 2);
          contentBottom = Math.max(contentBottom, n.y + n.h / 2);
        });
        kids.forEach(function (kid) {
          contentLeft = Math.min(contentLeft, kid.x - kid.w / 2);
          contentRight = Math.max(contentRight, kid.x + kid.w / 2);
          contentBottom = Math.max(contentBottom, kid.y + kid.h / 2);
        });

        var oldLeft = b.x - b.w / 2;
        var oldRight = b.x + b.w / 2;
        var newLeft = oldLeft;
        var newRight = oldRight;
        if (isFinite(contentLeft)) {
          newLeft = Math.min(oldLeft, contentLeft - 28);
          newRight = Math.max(oldRight, contentRight + 28);
        }
        var newTop = top;
        var newW = Math.max(360, newRight - newLeft);
        var newH = Math.max(220, b.h || 0, contentBottom - newTop + BOTTOM_PAD);
        b.w = Math.round(newW);
        b.h = Math.round(newH);
        b.x = U.snap(newLeft + b.w / 2, 2);
        b.y = U.snap(newTop + b.h / 2, 2);
        b.sizing = 'manual';
      }

      roots.forEach(function (r, i) {
        if (!r.w) r.w = 640;
        if (!r.h) r.h = 360;
        if (!r.x) r.x = 700 + i * 820;
        if (!r.y) r.y = 400;
        layoutBoundary(r);
      });

      var actors = st.nodes.filter(function (n) { return n.kind === 'actor'; });
      if (roots.length) {
        var minLeft = Infinity;
        var maxRight = -Infinity;
        var centerY = 0;
        roots.forEach(function (r) {
          minLeft = Math.min(minLeft, r.x - r.w / 2);
          maxRight = Math.max(maxRight, r.x + r.w / 2);
          centerY += r.y;
        });
        centerY /= roots.length;
        var midX = (minLeft + maxRight) / 2;
        var leftActors = actors.filter(function (a) { return a.x < midX; });
        var rightActors = actors.filter(function (a) { return leftActors.indexOf(a) < 0; });
        function placeActors(list, x) {
          list.forEach(function (a, i) {
            a.containerId = null;
            a.x = U.snap(x, 2);
            a.y = U.snap(centerY + (i - (list.length - 1) / 2) * 150, 2);
          });
        }
        placeActors(leftActors, minLeft - 140);
        placeActors(rightActors, maxRight + 140);
      } else {
        actors.forEach(function (a, i) {
          a.containerId = null;
          a.x = U.snap(200 + (i % 2) * 900, 2);
          a.y = U.snap(220 + Math.floor(i / 2) * 160, 2);
        });
        st.nodes.filter(function (n) { return n.kind === 'usecase' && !n.containerId; }).forEach(function (n, i) {
          n.x = U.snap(480 + (i % 3) * 230, 2);
          n.y = U.snap(220 + Math.floor(i / 3) * 130, 2);
        });
      }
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
