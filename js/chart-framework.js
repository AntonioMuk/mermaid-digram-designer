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
    call: '调用',
    data: '数据流'
  };

  var chart = {
    id: 'framework',
    name: '框架图',
    generic: true,
    containerKinds: { layer: true },
    containerPadding: { l: 36, r: 36, t: 44, b: 24 },
    containerMin: { w: 240, h: 100 },

    nodeKinds: {
      layer: {
        label: '层',
        defaultText: '业务层',
        shape: 'layer',
        w: 900,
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
        w: 160,
        h: 60,
        fill: '#ffffff',
        stroke: '#7aa0d8',
        textSize: 13.5,
        maxTextW: 220
      }
    },

    edgeKinds: {
      call: { label: '调用', route: 'straight', marker: 'arrow', stroke: '#7d93b8' },
      data: { label: '数据流', route: 'straight', marker: 'arrow', dashed: true, stroke: '#8aa0c2' }
    },

    createDefault: function () {
      return {
        nodes: [
          node('fw-layer-ui', 'layer', 500, 190, '表现层', 900, 170),
          node('fw-layer-biz', 'layer', 500, 400, '业务层', 900, 170),
          node('fw-layer-data', 'layer', 500, 610, '数据层', 900, 260),
          node('fw-layer-cache', 'layer', 500, 690, '缓存子层', 420, 90, 'fw-layer-data'),

          node('fw-web', 'module', 260, 170, 'Web 客户端', 160, 60, 'fw-layer-ui'),
          node('fw-mobile', 'module', 460, 170, '移动端', 160, 60, 'fw-layer-ui'),
          node('fw-api', 'module', 700, 170, 'API 网关', 160, 60, 'fw-layer-ui'),

          node('fw-order', 'module', 250, 382, '订单服务', 170, 60, 'fw-layer-biz'),
          node('fw-stock', 'module', 500, 382, '库存服务', 170, 60, 'fw-layer-biz'),
          node('fw-user', 'module', 750, 382, '用户服务', 170, 60, 'fw-layer-biz'),

          node('fw-mysql', 'module', 390, 592, 'MySQL', 170, 60, 'fw-layer-data'),
          node('fw-cache', 'module', 650, 592, 'Redis', 170, 60, 'fw-layer-data'),
          node('fw-cache-proxy', 'module', 500, 690, '缓存代理', 150, 44, 'fw-layer-cache')
        ],
        edges: [
          edge('fw-e1', 'fw-web', 'fw-api', 'call'),
          edge('fw-e2', 'fw-mobile', 'fw-api', 'call'),
          edge('fw-e3', 'fw-api', 'fw-order', 'call'),
          edge('fw-e4', 'fw-api', 'fw-stock', 'call'),
          edge('fw-e5', 'fw-order', 'fw-mysql', 'data'),
          edge('fw-e6', 'fw-stock', 'fw-cache', 'data'),
          edge('fw-e7', 'fw-order', 'fw-cache-proxy', 'data')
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

    createMenu: function () {
      return [
        { label: '新建层', action: function () { App.addNode('layer', null); } },
        { label: '新建模块', action: function () { App.addNode('module', null); } },
        { sep: true },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'layer') {
        items.push({
          label: '创建模块',
          action: function () {
            App.addNode('module', { x: item.x, y: item.y + 20 }, { containerId: item.id });
          }
        });
        items.push({
          label: '创建子层',
          action: function () {
            App.addNode('layer', { x: item.x + 40, y: item.y + 40 }, { containerId: item.id });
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
          icon: kind === 'data' ? U.menuIcons.lineDashed : U.menuIcons.lineSolid,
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
        disabled: !item.curve && !item.fromAnchor && !item.toAnchor,
        action: function () {
          App.mutate(function (s) {
            var e = s.edges.find(function (x) { return x.id === item.id; });
            if (!e) return;
            e.curve = null;
            e.fromAnchor = null;
            e.toAnchor = null;
          });
        }
      });
      items.push({ sep: true });
      items.push({ label: '删除连线', danger: true, action: function () { App.deleteObject('edge', item.id); } });
      return items;
    },


    mermaid: function (st) {
      var ids = new Map();
      var layers = (st.nodes || []).filter(function (n) { return n.kind === 'layer'; });
      var modules = (st.nodes || []).filter(function (n) { return n.kind === 'module'; });
      layers.forEach(function (n, i) { ids.set(n.id, 'L' + (i + 1)); });
      modules.forEach(function (n, i) { ids.set(n.id, 'n' + (i + 1)); });

      var children = {};
      (st.nodes || []).forEach(function (n) {
        var pid = n.containerId || '';
        (children[pid] = children[pid] || []).push(n);
      });
      function sortItems(list) {
        return list.slice().sort(function (a, b) {
          return (a.y - b.y) || (a.x - b.x);
        });
      }

      var lines = ['flowchart TB'];
      function emitLayer(layer, indent, stack) {
        var pad = '  '.repeat(indent);
        lines.push(pad + 'subgraph ' + ids.get(layer.id) + '["' + U.mermaidText(layer.text) + '"]');
        var nextStack = stack.concat(layer.id);
        sortItems(children[layer.id] || []).forEach(function (child) {
          if (child.kind === 'layer') {
            if (nextStack.indexOf(child.id) < 0) emitLayer(child, indent + 1, nextStack);
          } else if (child.kind === 'module') {
            lines.push('  '.repeat(indent + 1) + ids.get(child.id) + '["' + U.mermaidText(child.text) + '"]');
          }
        });
        lines.push(pad + 'end');
      }

      var roots = sortItems(children[''] || []);
      roots.forEach(function (n) {
        if (n.kind === 'layer') emitLayer(n, 1, []);
      });
      roots.forEach(function (n) {
        if (n.kind !== 'layer') lines.push('  ' + ids.get(n.id) + '["' + U.mermaidText(n.text) + '"]');
      });

      (st.edges || []).forEach(function (e) {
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
      return lines.join(String.fromCharCode(10));
    }
  };

  global.Charts = global.Charts || {};
  global.Charts.framework = chart;
})(window);
