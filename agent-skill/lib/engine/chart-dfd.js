/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-dfd.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h) {
    return { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
  }

  function edge(id, from, to, text) {
    return { id: id, from: from, to: to, kind: 'flow', text: text || '' };
  }

  // 按包围盒把相互重叠的节点推开，保证排列后没有遮挡
  function separateNodes(nodes) {
    for (var pass = 0; pass < 90; pass++) {
      var moved = false;
      for (var i = 0; i < nodes.length; i++) {
        for (var j = i + 1; j < nodes.length; j++) {
          var a = nodes[i], b = nodes[j];
          var pad = 26;
          var ox = (a.w + b.w) / 2 + pad - Math.abs(a.x - b.x);
          var oy = (a.h + b.h) / 2 + pad - Math.abs(a.y - b.y);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          if (ox < oy) {
            var sx = (a.x <= b.x ? -1 : 1) * ox / 2;
            a.x += sx;
            b.x -= sx;
          } else {
            var sy = (a.y <= b.y ? -1 : 1) * oy / 2;
            a.y += sy;
            b.y -= sy;
          }
        }
      }
      if (!moved) break;
    }
  }

  function normalizeNodes(nodes) {
    var minX = Infinity;
    var minY = Infinity;
    nodes.forEach(function (n) {
      minX = Math.min(minX, n.x - n.w / 2);
      minY = Math.min(minY, n.y - n.h / 2);
    });
    if (!isFinite(minX) || !isFinite(minY)) return;
    nodes.forEach(function (n) {
      n.x = U.snap(n.x - minX + 160, 2);
      n.y = U.snap(n.y - minY + 160, 2);
    });
  }

  // 力导向排列：斥力铺开 + 数据流引力拉近，避免分层算法把环形/网状数据流压成一条直线
  function layoutGraph(nodes, edges) {
    var n = nodes.length;
    if (!n) return;
    if (n === 1) {
      nodes[0].x = 700;
      nodes[0].y = 380;
      return;
    }

    var byId = new Map();
    nodes.forEach(function (nd) { byId.set(nd.id, nd); });

    // 确定性初始位置：网格铺开，避免所有节点从同一处开始
    var cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(n))));
    nodes.forEach(function (nd, i) {
      nd.x = (i % cols) * 320;
      nd.y = Math.floor(i / cols) * 200;
    });

    var links = [];
    (edges || []).forEach(function (e) {
      var a = byId.get(e.from);
      var b = byId.get(e.to);
      if (a && b && a !== b) links.push([a, b]);
    });

    var K = 320;
    var temp = 140;
    var cx = 0;
    var cy = 0;
    nodes.forEach(function (nd) { cx += nd.x; cy += nd.y; });
    cx = cx / n;
    cy = cy / n;

    var disp = new Map();
    for (var it = 0; it < 300; it++) {
      nodes.forEach(function (nd) { disp.set(nd.id, { x: 0, y: 0 }); });

      // 斥力：所有节点互相推开
      for (var i = 0; i < n; i++) {
        for (var j = i + 1; j < n; j++) {
          var a = nodes[i];
          var b = nodes[j];
          var dx = a.x - b.x;
          var dy = a.y - b.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 1) {
            var ang = ((i * 2 + j * 3) % 360) * Math.PI / 180;
            dx = Math.cos(ang);
            dy = Math.sin(ang);
            d = 1;
          }
          var f = Math.min(1200, (K * K) / d);
          var ux = dx / d;
          var uy = dy / d;
          var da = disp.get(a.id);
          var db = disp.get(b.id);
          da.x += ux * f;
          da.y += uy * f;
          db.x -= ux * f;
          db.y -= uy * f;
        }
      }

      // 引力：有数据流的节点互相拉近
      links.forEach(function (pair) {
        var a = pair[0];
        var b = pair[1];
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        var f = Math.min(800, (d * d) / K);
        var ux = dx / d;
        var uy = dy / d;
        var da = disp.get(a.id);
        var db = disp.get(b.id);
        da.x -= ux * f;
        da.y -= uy * f;
        db.x += ux * f;
        db.y += uy * f;
      });

      // 轻微向重心收拢，避免整张图发散
      nodes.forEach(function (nd) {
        var v = disp.get(nd.id);
        v.x += (cx - nd.x) * 0.04;
        v.y += (cy - nd.y) * 0.04;
      });

      nodes.forEach(function (nd) {
        var v = disp.get(nd.id);
        var len = Math.sqrt(v.x * v.x + v.y * v.y);
        if (len < 0.01) return;
        var step = Math.min(len, temp);
        nd.x += (v.x / len) * step;
        nd.y += (v.y / len) * step;
      });

      temp *= 0.97;
      if (temp < 6) temp = 6;
    }

    separateNodes(nodes);

    // 主方向尽量水平：链式结构收敛成陡峭竖线时整体旋转 90°，保持原有的相对位置关系
    var meanX = 0;
    var meanY = 0;
    nodes.forEach(function (n) { meanX += n.x; meanY += n.y; });
    meanX = meanX / n;
    meanY = meanY / n;
    var varX = 0;
    var varY = 0;
    nodes.forEach(function (nd) {
      varX += (nd.x - meanX) * (nd.x - meanX);
      varY += (nd.y - meanY) * (nd.y - meanY);
    });
    if (varY > varX) {
      nodes.forEach(function (nd) {
        var dx = nd.x - meanX;
        var dy = nd.y - meanY;
        nd.x = meanX + dy;
        nd.y = meanY - dx;
      });
    }

    normalizeNodes(nodes);
  }

  var chart = {
    id: 'dfd',
    name: '数据流图',
    generic: true,
    containerKinds: { group: true },
    containerPadding: { l: 40, r: 40, t: 50, b: 30 },
    containerMin: { w: 280, h: 160 },

    nodeKinds: {
      group: {
        label: '分组',
        defaultText: '分组',
        shape: 'boundary',
        w: 620,
        h: 280,
        fill: 'rgba(47,111,237,0.03)',
        stroke: '#9db6d9',
        textSize: 13
      },
      entity: {
        label: '外部实体',
        defaultText: '外部实体',
        shape: 'rect',
        w: 150,
        h: 62,
        fill: '#eef4ff',
        stroke: '#6b8fd4',
        textSize: 13.5,
        maxTextW: 300,
        pad: 30
      },
      process: {
        label: '处理过程',
        defaultText: '处理过程',
        shape: 'circle',
        w: 116,
        h: 116,
        fill: '#ebf8f1',
        stroke: '#55a37b',
        textSize: 13.5,
        maxTextW: 210
      },
      store: {
        label: '数据存储',
        defaultText: '数据存储',
        shape: 'store',
        w: 176,
        h: 64,
        fill: '#fff8e7',
        stroke: '#c9a24a',
        textSize: 13.5,
        maxTextW: 320,
        pad: 44
      }
    },

    edgeKinds: {
      flow: { label: '数据流', route: 'line', marker: 'arrow', stroke: '#5b78a8' }
    },

    createDefault: function () {
      return {
        nodes: [
          node('dfd-reader', 'entity', 170, 250, '读者', 150, 62),
          node('dfd-loan', 'process', 500, 250, '借阅处理', 122, 122),
          node('dfd-record', 'store', 860, 250, '借阅记录', 190, 66),
          node('dfd-notice', 'process', 500, 480, '逾期通知', 116, 116),
          node('dfd-admin', 'entity', 860, 480, '管理员', 150, 62)
        ],
        edges: [
          edge('dfde-1', 'dfd-reader', 'dfd-loan', '借阅 / 归还'),
          edge('dfde-2', 'dfd-loan', 'dfd-record', '写入借阅记录'),
          edge('dfde-3', 'dfd-record', 'dfd-notice', '逾期名单'),
          edge('dfde-4', 'dfd-notice', 'dfd-reader', '发送提醒'),
          edge('dfde-5', 'dfd-admin', 'dfd-record', '管理借阅记录')
        ],
        view: { x: 0, y: 0, k: 1 }
      };
    },

    createEmpty: function () {
      return { nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    },

    defaultEdge: function () {
      return 'flow';
    },

    createMenu: function (st, world) {
      return [
        { label: '新建分组', action: function () { App.addNode('group', world); } },
        { label: '新建外部实体', action: function () { App.addNode('entity', world); } },
        { label: '新建处理过程', action: function () { App.addNode('process', world); } },
        { label: '新建数据存储', action: function () { App.addNode('store', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'group') {
        items.push({ label: '新建外部实体', action: function () { App.addNode('entity', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ label: '新建处理过程', action: function () { App.addNode('process', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ label: '新建数据存储', action: function () { App.addNode('store', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ sep: true });
      }
      items.push({ label: '删除图形', danger: true, action: function () { App.deleteObject('node', item.id); } });
      return items;
    },

    edgeMenu: function (st, item) {
      return [
        {
          label: '反转数据流方向',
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
        {
          label: '恢复直线',
          disabled: !item.curve,
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (e) e.curve = null;
            });
          }
        },
        { sep: true },
        { label: '删除数据流', danger: true, action: function () { App.deleteObject('edge', item.id); } }
      ];
    },

    autoLayout: function (st) {
      // 自动排列后重新以直线/自动边界点起算，避免旧曲线和旧端点锚点跟着节点移动后失真
      (st.edges || []).forEach(function (e) {
        e.curve = null;
        e.fromAnchor = null;
        e.toAnchor = null;
      });

      var nodes = st.nodes || [];
      var groups = nodes.filter(function (n) { return n.kind === 'group'; });
      if (!groups.length) {
        layoutGraph(nodes, st.edges);
        return;
      }

      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });
      var membersByGid = {};
      var loose = [];
      nodes.forEach(function (n) {
        if (n.kind === 'group') return;
        var pid = n.containerId || '';
        if (pid && byId.has(pid)) (membersByGid[pid] = membersByGid[pid] || []).push(n);
        else loose.push(n);
      });

      // 分组内用网格排列（紧凑、确定），避免无组内连线时力导向把成员推得过散
      function gridLayout(list) {
        var n = list.length;
        if (!n) return { w: 0, h: 0 };
        var GX = 44, GY = 44;
        var cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(n))));
        var colW = [], rowH = [];
        for (var c = 0; c < cols; c++) colW[c] = 0;
        list.forEach(function (m, i) {
          var c = i % cols, r = Math.floor(i / cols);
          colW[c] = Math.max(colW[c], m.w);
          rowH[r] = Math.max(rowH[r] || 0, m.h);
        });
        var rows = Math.ceil(n / cols);
        var colX = [0];
        for (var c2 = 1; c2 < cols; c2++) colX[c2] = colX[c2 - 1] + colW[c2 - 1] + GX;
        var rowY = [0];
        for (var r2 = 1; r2 < rows; r2++) rowY[r2] = rowY[r2 - 1] + rowH[r2 - 1] + GY;
        list.forEach(function (m, i) {
          var c = i % cols, r = Math.floor(i / cols);
          m.x = colX[c] + colW[c] / 2;
          m.y = rowY[r] + rowH[r] / 2;
        });
        return { w: colX[cols - 1] + colW[cols - 1], h: rowY[rows - 1] + rowH[rows - 1] };
      }

      var PAD = chart.containerPadding;
      var MIN = chart.containerMin;
      var GAP = 90;
      var cursorX = 140;
      var rowTop = 140;
      groups.forEach(function (g) {
        var members = membersByGid[g.id] || [];
        var content = gridLayout(members);
        if (!members.length) {
          g.x = U.snap(cursorX + MIN.w / 2, 2);
          g.y = U.snap(rowTop + MIN.h / 2, 2);
          g.w = MIN.w;
          g.h = MIN.h;
          cursorX += MIN.w + GAP;
          return;
        }
        // 把成员的本地网格坐标平移到当前分组位置（标题区在上方，成员下方留出 PAD.t）
        var dx = cursorX + PAD.l;
        var dy = rowTop + PAD.t;
        members.forEach(function (m) { m.x = U.snap(m.x + dx, 2); m.y = U.snap(m.y + dy, 2); });
        var gw = Math.max(MIN.w, Math.round(content.w + PAD.l + PAD.r));
        var gh = Math.max(MIN.h, Math.round(content.h + PAD.t + PAD.b));
        g.x = U.snap(cursorX + gw / 2, 2);
        g.y = U.snap(rowTop + gh / 2, 2);
        g.w = gw;
        g.h = gh;
        cursorX = Math.round(cursorX + gw + GAP);
      });

      // 无归属分组的节点放到分组下方
      if (loose.length) {
        layoutGraph(loose, st.edges);
        var maxBottom = 0;
        groups.forEach(function (g) { maxBottom = Math.max(maxBottom, g.y + g.h / 2); });
        var lift = (maxBottom || rowTop) + 60;
        loose.forEach(function (m) { m.y = U.snap(m.y + lift, 2); });
      }
    },

    mermaid: function (st) {
      var nodes = st.nodes || [];
      var ids = new Map();
      var lines = ['flowchart LR'];
      nodes.forEach(function (n, i) {
        ids.set(n.id, 'n' + (i + 1));
      });

      var children = {};
      nodes.forEach(function (n) {
        var pid = n.containerId || '';
        (children[pid] = children[pid] || []).push(n);
      });

      function nodeLine(n) {
        var id = ids.get(n.id);
        var text = U.mermaidText(n.text);
        if (n.kind === 'process') return '  ' + id + '(("' + text + '"))';
        if (n.kind === 'store') return '  ' + id + '[("' + text + '")]';
        return '  ' + id + '["' + text + '"]';
      }
      function emitGroup(g, indent) {
        var pad = '  '.repeat(indent);
        lines.push(pad + 'subgraph ' + ids.get(g.id) + '["' + U.mermaidText(g.text) + '"]');
        (children[g.id] || []).forEach(function (child) {
          if (child.kind === 'group') emitGroup(child, indent + 1);
          else lines.push(nodeLine(child));
        });
        lines.push(pad + 'end');
      }

      (children[''] || []).forEach(function (n) {
        if (n.kind === 'group') emitGroup(n, 1);
      });
      (children[''] || []).forEach(function (n) {
        if (n.kind !== 'group') lines.push(nodeLine(n));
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
  global.Charts.dfd = chart;
})(window);
