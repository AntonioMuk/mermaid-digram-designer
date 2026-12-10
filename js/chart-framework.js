(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h) {
    return { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
  }

  function edge(id, from, to, kind, text) {
    return { id: id, from: from, to: to, kind: kind, text: text || '' };
  }

  var MIN_LAYER_W = 720;
  var MIN_LAYER_H = 160;
  var LAYER_GAP = 44;
  var HEAD_H = 56;
  var ROW_H = 86;
  var MODULE_H = 52;
  var PAD_X = 40;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  // 依据容器内模块数量与宽度，计算每行个数、列宽以及容器所需尺寸
  function contentMetrics(layer, inside) {
    var maxW = 150;
    inside.forEach(function (m) { maxW = Math.max(maxW, m.w || 150); });
    var colW = Math.max(200, maxW + 60);
    var availW = Math.max(layer.w || 0, MIN_LAYER_W) - 2 * PAD_X;
    var perRow = clamp(Math.floor(availW / colW), 2, 5);
    var rows = Math.max(1, Math.ceil(inside.length / perRow));
    var colsUsed = Math.min(perRow, Math.max(1, inside.length));
    return {
      perRow: perRow,
      colW: colW,
      rows: rows,
      needW: (colsUsed - 1) * colW + maxW + 2 * PAD_X,
      needH: HEAD_H + 52 + (rows - 1) * ROW_H + 20
    };
  }

  // 按行列居中排列，行内不足一行时仍居中
  function placeModules(list, cx, startY, perRow, colW, rowH) {
    for (var i = 0; i < list.length; i++) {
      var row = Math.floor(i / perRow);
      var col = i % perRow;
      var rowCount = Math.min(perRow, list.length - row * perRow);
      list[i].x = U.snap(cx + (col - (rowCount - 1) / 2) * colW, 2);
      list[i].y = U.snap(startY + row * rowH, 2);
    }
  }

  var EDGE_LABELS = {
    call: '调用',
    data: '数据流'
  };

  var chart = {
    id: 'framework',
    name: '框架图',
    generic: true,

    nodeKinds: {
      layer: {
        label: '层',
        defaultText: '业务层',
        shape: 'layer',
        w: 840,
        h: 170,
        fill: 'rgba(47,111,237,0.032)',
        stroke: '#a9bede',
        textSize: 15,
        maxTextW: 420
      },
      module: {
        label: '模块',
        defaultText: '模块',
        shape: 'roundrect',
        w: 150,
        h: 52,
        fill: '#ffffff',
        stroke: '#7aa0d8',
        textSize: 13.5,
        maxTextW: 220,
        pad: 28
      }
    },

    edgeKinds: {
      call: { label: '调用', route: 'straight', marker: 'arrow', stroke: '#7d93b8' },
      data: { label: '数据流', route: 'straight', marker: 'arrow', dashed: true, stroke: '#8aa0c2' }
    },

    createDefault: function () {
      var nodes = [
        node('fw-l1', 'layer', 700, 180, '接入层', 840, 160),
        node('fw-l2', 'layer', 700, 380, '业务层', 840, 160),
        node('fw-l3', 'layer', 700, 580, '数据层', 840, 160),

        node('fw-m1', 'module', 500, 180, 'API 网关', 150, 52),
        node('fw-m2', 'module', 700, 180, '身份认证', 150, 52),
        node('fw-m3', 'module', 900, 180, '限流熔断', 150, 52),

        node('fw-m4', 'module', 500, 380, '用户服务', 150, 52),
        node('fw-m5', 'module', 700, 380, '订单服务', 150, 52),
        node('fw-m6', 'module', 900, 380, '支付服务', 150, 52),

        node('fw-m7', 'module', 500, 580, 'MySQL', 150, 52),
        node('fw-m8', 'module', 700, 580, 'Redis', 150, 52),
        node('fw-m9', 'module', 900, 580, '消息队列', 150, 52)
      ];
      return {
        nodes: nodes,
        edges: [
          edge('fwe-1', 'fw-m1', 'fw-m4', 'call', '转发请求'),
          edge('fwe-2', 'fw-m2', 'fw-m5', 'call', '校验身份'),
          edge('fwe-3', 'fw-m3', 'fw-m5', 'call', '限流保护'),
          edge('fwe-4', 'fw-m5', 'fw-m7', 'data', '订单数据'),
          edge('fwe-5', 'fw-m5', 'fw-m8', 'data', '缓存状态'),
          edge('fwe-6', 'fw-m6', 'fw-m9', 'data', '支付消息')
        ],
        view: { x: 0, y: 0, k: 1 }
      };
    },

    createEmpty: function () {
      return { nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    },

    defaultEdge: function () {
      return 'call';
    },

    dragGroup: function (st, node) {
      if (!node || node.kind !== 'layer') return null;
      var x1 = node.x - node.w / 2;
      var x2 = node.x + node.w / 2;
      var y1 = node.y - node.h / 2;
      var y2 = node.y + node.h / 2;
      var ids = [node.id];
      (st.nodes || []).forEach(function (n) {
        if (n.id === node.id || n.kind !== 'module') return;
        if (n.x >= x1 - 4 && n.x <= x2 + 4 && n.y >= y1 - 4 && n.y <= y2 + 4) ids.push(n.id);
      });
      return ids;
    },

    createMenu: function (st, world) {
      return [
        { label: '新建层', action: function () { App.addNode('layer', world); } },
        { label: '新建模块', action: function () { App.addNode('module', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'layer') {
        items.push({
          label: '在本层添加模块',
          action: function () {
            App.addNode('module', { x: item.x, y: item.y });
            App.toast('已在该层内添加模块，可拖动到合适位置');
          }
        });
      }
      if (items.length) items.push({ sep: true });
      items.push({ label: '删除', danger: true, action: function () { App.deleteObject('node', item.id); } });
      return items;
    },

    edgeMenu: function (st, item) {
      var items = [];
      Object.keys(EDGE_LABELS).forEach(function (kind) {
        items.push({
          label: EDGE_LABELS[kind] + (kind === 'data' ? '（虚线）' : '（实线）'),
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
      var layers = st.nodes.filter(function (n) { return n.kind === 'layer'; });
      var modules = st.nodes.filter(function (n) { return n.kind === 'module'; });
      if (!layers.length) {
        placeModules(modules, 700, 220, 4, 220, 110);
        return;
      }

      layers.sort(function (a, b) { return a.y - b.y; });

      // 1) 先按移动前的位置确定模块归属，避免容器移动后重新按坐标匹配而错配
      var owner = new Map();
      layers.forEach(function (layer) {
        modules.forEach(function (m) {
          if (owner.has(m.id)) return;
          if (m.x >= layer.x - layer.w / 2 - 4 && m.x <= layer.x + layer.w / 2 + 4 &&
            m.y >= layer.y - layer.h / 2 - 4 && m.y <= layer.y + layer.h / 2 + 4) {
            owner.set(m.id, layer.id);
          }
        });
      });

      // 2) 容器按内部模块数量扩容，保证模块不会溢出容器
      layers.forEach(function (layer) {
        var inside = modules.filter(function (m) { return owner.get(m.id) === layer.id; });
        var metrics = contentMetrics(layer, inside);
        layer.w = Math.max(layer.w, MIN_LAYER_W, metrics.needW);
        layer.h = Math.max(layer.h, MIN_LAYER_H, metrics.needH);
      });

      // 3) 统一水平中心并自上而下依次堆叠，逐层累加自身高度
      var cx = 0;
      layers.forEach(function (layer) { cx += layer.x; });
      cx = cx / layers.length;
      var top = layers[0].y - layers[0].h / 2;
      layers.forEach(function (layer) {
        layer.x = U.snap(cx, 2);
        layer.y = U.snap(top + layer.h / 2, 2);
        top += layer.h + LAYER_GAP;
      });

      // 4) 模块在所属容器内按行排列，保持原有左右顺序
      layers.forEach(function (layer) {
        var inside = modules.filter(function (m) { return owner.get(m.id) === layer.id; });
        inside.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
        var metrics = contentMetrics(layer, inside);
        placeModules(inside, layer.x, layer.y - layer.h / 2 + HEAD_H + MODULE_H / 2, metrics.perRow, metrics.colW, ROW_H);
      });

      // 5) 不属于任何容器的模块排到所有容器下方，避免与容器或其它模块重叠
      var last = layers[layers.length - 1];
      var rest = modules.filter(function (m) { return !owner.has(m.id); });
      placeModules(rest, cx, last.y + last.h / 2 + 90, 4, 220, 110);
    },

    mermaid: function (st) {
      var ids = new Map();
      var modules = st.nodes.filter(function (n) { return n.kind === 'module'; });
      modules.forEach(function (n, i) { ids.set(n.id, 'n' + (i + 1)); });

      var lines = ['flowchart TB'];
      var layers = st.nodes.filter(function (n) { return n.kind === 'layer'; });
      layers.sort(function (a, b) { return a.y - b.y; });
      layers.forEach(function (layer, li) {
        var inside = modules.filter(function (m) {
          return m.x >= layer.x - layer.w / 2 - 4 && m.x <= layer.x + layer.w / 2 + 4 &&
            m.y >= layer.y - layer.h / 2 - 4 && m.y <= layer.y + layer.h / 2 + 4;
        });
        lines.push('  subgraph L' + (li + 1) + '["' + U.mermaidText(layer.text) + '"]');
        inside.forEach(function (m) {
          lines.push('    ' + ids.get(m.id) + '["' + U.mermaidText(m.text) + '"]');
        });
        lines.push('  end');
      });
      modules.forEach(function (m) {
        if (layers.some(function (layer) {
          return m.x >= layer.x - layer.w / 2 - 4 && m.x <= layer.x + layer.w / 2 + 4 &&
            m.y >= layer.y - layer.h / 2 - 4 && m.y <= layer.y + layer.h / 2 + 4;
        })) return;
        lines.push('  ' + ids.get(m.id) + '["' + U.mermaidText(m.text) + '"]');
      });

      st.edges.forEach(function (e) {
        var from = ids.get(e.from);
        var to = ids.get(e.to);
        if (!from || !to) return;
        var text = e.text ? U.mermaidText(e.text) : '';
        if (e.kind === 'data') {
          lines.push('  ' + from + (text ? ' -.->|' + text + '| ' : ' -.-> ') + to);
        } else {
          lines.push('  ' + from + (text ? ' -->|' + text + '| ' : ' --> ') + to);
        }
      });
      return lines.join('\n');
    }
  };

  global.Charts = global.Charts || {};
  global.Charts.framework = chart;
})(window);
