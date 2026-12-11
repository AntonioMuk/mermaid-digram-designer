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

    nodeKinds: {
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
      return [
        { label: '删除图形', danger: true, action: function () { App.deleteObject('node', item.id); } }
      ];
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
      layoutGraph(st.nodes, st.edges);
    },

    mermaid: function (st) {
      var ids = new Map();
      var lines = ['flowchart LR'];
      st.nodes.forEach(function (n, i) {
        var id = 'n' + (i + 1);
        ids.set(n.id, id);
        var text = U.mermaidText(n.text);
        if (n.kind === 'process') lines.push('  ' + id + '(("' + text + '"))');
        else if (n.kind === 'store') lines.push('  ' + id + '[("' + text + '")]');
        else lines.push('  ' + id + '["' + text + '"]');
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
