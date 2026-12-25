/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-class.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;

  function node(id, kind, x, y, text, w, h) {
    return { id: id, kind: kind, x: x, y: y, w: w, h: h, text: text };
  }
  function edge(id, from, to, text) {
    return { id: id, from: from, to: to, kind: 'relation', text: text || '', markerStart: 'none', markerEnd: 'arrow-open', dashed: false };
  }
  function cssText(style) {
    if (!style || typeof style !== 'object') return '';
    return Object.keys(style).filter(function (k) { return style[k] != null && style[k] !== ''; })
      .map(function (k) { return k + ':' + style[k]; }).join(',');
  }

  var REL_TYPES = [
    { key: 'inheritance', label: '继承 <|--', start: 'triangle', end: 'none', dashed: false },
    { key: 'realization', label: '实现 ..|>', start: 'none', end: 'triangle', dashed: true },
    { key: 'composition', label: '组合 *--', start: 'diamond', end: 'none', dashed: false },
    { key: 'aggregation', label: '聚合 o--', start: 'diamond-hollow', end: 'none', dashed: false },
    { key: 'association', label: '关联 -->', start: 'none', end: 'arrow-open', dashed: false },
    { key: 'bidi', label: '双向关联 <-->', start: 'arrow-open', end: 'arrow-open', dashed: false },
    { key: 'link', label: '链接 --', start: 'none', end: 'none', dashed: false },
    { key: 'dependency', label: '依赖 ..>', start: 'none', end: 'arrow-open', dashed: true },
    { key: 'dashed', label: '虚线链接 ..', start: 'none', end: 'none', dashed: true },
    { key: 'bidi-inherit', label: '双向继承 <|--|>', start: 'triangle', end: 'triangle', dashed: false }
  ];

  function relMatches(item, def) {
    return (item.markerStart || 'none') === def.start &&
      (item.markerEnd || 'none') === def.end &&
      !!item.dashed === !!def.dashed;
  }

  var chart = {
    id: 'class',
    name: '类图',
    generic: true,
    containerKinds: { namespace: true },
    containerPadding: { l: 36, r: 36, t: 54, b: 30 },
    containerMin: { w: 260, h: 170 },

    nodeKinds: {
      namespace: {
        label: '命名空间', defaultText: '命名空间', shape: 'layer',
        w: 420, h: 260, fill: 'rgba(47,111,237,0.032)', stroke: '#a9bede', textSize: 14, maxTextW: 280
      },
      'class': {
        label: '类', defaultText: '类', shape: 'umlClass',
        w: 190, h: 96, fill: '#ffffff', stroke: '#7a94c2', textSize: 12.5, textFill: '#25324a'
      },
      note: {
        label: '备注', defaultText: '备注', shape: 'note',
        w: 170, h: 62, fill: '#fff9df', stroke: '#d4b352', textSize: 12.5, maxTextW: 260, pad: 24
      }
    },

    edgeKinds: {
      relation: { label: '关系', route: 'straight', marker: 'none', stroke: '#6b84b0' }
    },

    createDefault: function () {
      return {
        direction: 'LR',
        nodes: [
          node('cls-ns', 'namespace', 400, 320, '账户体系', 580, 270),
          Object.assign(node('cls-account', 'class', 270, 320, '账户', 190, 96), {
            containerId: 'cls-ns',
            annotation: 'abstract',
            attributes: ['# id: string', '# name: string'],
            methods: ['+ login(): boolean']
          }),
          Object.assign(node('cls-user', 'class', 540, 285, '普通用户', 190, 96), {
            containerId: 'cls-ns',
            attributes: ['- email: string'],
            methods: ['+ register(): void']
          }),
          Object.assign(node('cls-admin', 'class', 540, 385, '管理员', 190, 96), {
            containerId: 'cls-ns',
            attributes: ['- level: int'],
            methods: ['+ audit(): void']
          }),
          Object.assign(node('cls-order', 'class', 860, 250, '订单', 190, 96), {
            attributes: ['- id: string', '- amount: number'],
            methods: ['+ pay(): void']
          }),
          Object.assign(node('cls-note', 'note', 900, 470, '先登录后下单', 170, 62), {
            noteFor: 'cls-user'
          })
        ],
        edges: [
          Object.assign(edge('clse-1', 'cls-account', 'cls-user', ''), {
            markerStart: 'triangle', markerEnd: 'none', dashed: false
          }),
          Object.assign(edge('clse-2', 'cls-account', 'cls-admin', ''), {
            markerStart: 'triangle', markerEnd: 'none', dashed: false
          }),
          Object.assign(edge('clse-3', 'cls-user', 'cls-order', '下单'), {
            markerStart: 'none', markerEnd: 'arrow-open', dashed: false,
            multStart: '1', multEnd: '0..*'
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
        { label: '新建类', action: function () { App.addNode('class', world); } },
        { label: '新建命名空间', action: function () { App.addNode('namespace', world); } },
        { label: '新建备注', action: function () { App.addNode('note', world); } },
        { sep: true },
        { label: '自动排列', action: function () { App.autoLayout(); } },
        { label: '适应画布', action: function () { App.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { App.clearChart(); } }
      ];
    },

    nodeMenu: function (st, item) {
      var items = [];
      if (item.kind === 'class') {
        items.push({
          label: '编辑类名',
          action: function () { App.editObject('node', item.id); }
        });
        items.push({ sep: true });
        items.push({
          label: '添加属性',
          action: function () {
            App.mutate(function (s) {
              var n = s.nodes.find(function (x) { return x.id === item.id; });
              if (!n) return;
              if (!Array.isArray(n.attributes)) n.attributes = [];
              n.attributes.push('- field: string');
              global.Render.fitNode(n, chart.nodeKinds[n.kind]);
            });
            App.toast('已添加属性，双击单元格编辑');
          }
        });
        items.push({
          label: '添加方法',
          action: function () {
            App.mutate(function (s) {
              var n = s.nodes.find(function (x) { return x.id === item.id; });
              if (!n) return;
              if (!Array.isArray(n.methods)) n.methods = [];
              n.methods.push('+ method(): void');
              global.Render.fitNode(n, chart.nodeKinds[n.kind]);
            });
            App.toast('已添加方法，双击单元格编辑');
          }
        });
        items.push({
          label: '删除最后属性',
          disabled: !(item.attributes && item.attributes.length),
          action: function () {
            App.mutate(function (s) {
              var n = s.nodes.find(function (x) { return x.id === item.id; });
              if (!n || !Array.isArray(n.attributes)) return;
              n.attributes.pop();
              global.Render.fitNode(n, chart.nodeKinds[n.kind]);
            });
          }
        });
        items.push({
          label: '删除最后方法',
          disabled: !(item.methods && item.methods.length),
          action: function () {
            App.mutate(function (s) {
              var n = s.nodes.find(function (x) { return x.id === item.id; });
              if (!n || !Array.isArray(n.methods)) return;
              n.methods.pop();
              global.Render.fitNode(n, chart.nodeKinds[n.kind]);
            });
          }
        });
        items.push({ sep: true });
        items.push({
          label: '设为接口 <<interface>>',
          active: item.annotation === 'interface',
          action: function () { setAnnotation(item.id, 'interface'); }
        });
        items.push({
          label: '设为抽象类 <<abstract>>',
          active: item.annotation === 'abstract',
          action: function () { setAnnotation(item.id, 'abstract'); }
        });
        items.push({
          label: '清除注解',
          active: !item.annotation,
          action: function () { setAnnotation(item.id, ''); }
        });
        items.push({ sep: true });
      } else if (item.kind === 'namespace') {
        items.push({ label: '在命名空间内新建类', action: function () { App.addNode('class', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ label: '在命名空间内创建子命名空间', action: function () { App.addNode('namespace', { x: item.x, y: item.y + 20 }, { containerId: item.id }); } });
        items.push({ sep: true });
      } else if (item.kind === 'note') {
        items.push({
          label: '清除备注关联',
          disabled: !item.noteFor,
          action: function () {
            App.mutate(function (s) {
              var n = s.nodes.find(function (x) { return x.id === item.id; });
              if (!n) return;
              delete n.noteFor;
            });
          }
        });
        items.push({ sep: true });
      }
      items.push({ label: '删除', danger: true, action: function () { App.deleteObject('node', item.id); } });
      return items;
    },

    edgeMenu: function (st, item) {
      var items = [];
      REL_TYPES.forEach(function (def) {
        items.push({
          label: def.label,
          active: relMatches(item, def),
          action: function () {
            App.mutate(function (s) {
              var e = s.edges.find(function (x) { return x.id === item.id; });
              if (!e) return;
              e.markerStart = def.start;
              e.markerEnd = def.end;
              e.dashed = def.dashed;
            });
          }
        });
      });
      items.push({ sep: true });
      var mults = ['', '1', '0..1', '0..*', '1..*', '*'];
      function multChildren(field, other) {
        return mults.map(function (m) {
          return {
            label: m === '' ? '无' : m,
            active: (item[field] || '') === m,
            action: function () {
              App.mutate(function (s) {
                var e = s.edges.find(function (x) { return x.id === item.id; });
                if (!e) return;
                e[field] = m;
              });
            }
          };
        });
      }
      items.push({ label: '起点多重度', children: multChildren('multStart') });
      items.push({ label: '终点多重度', children: multChildren('multEnd') });
      items.push({ sep: true });
      items.push({
        label: '反转关系方向',
        action: function () {
          App.mutate(function (s) {
            var e = s.edges.find(function (x) { return x.id === item.id; });
            if (!e) return;
            var f = e.from; e.from = e.to; e.to = f;
            var ms = e.markerStart; e.markerStart = e.markerEnd; e.markerEnd = ms;
            var m1 = e.multStart; e.multStart = e.multEnd; e.multEnd = m1;
          });
        }
      });
      items.push({ sep: true });
      items.push({ label: '删除关系', danger: true, action: function () { App.deleteObject('edge', item.id); } });
      return items;
    },

    autoLayout: function (st) {
      var nodes = st.nodes || [];
      if (!nodes.length) return;
      nodes.forEach(function (n) { global.Render.fitNode(n, chart.nodeKinds[n.kind]); });
      var namespaces = nodes.filter(function (n) { return n.kind === 'namespace'; });
      var items = nodes.filter(function (n) { return n.kind !== 'namespace'; });
      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });
      var rootNs = namespaces.filter(function (g) { return !g.containerId || !byId.has(g.containerId) || byId.get(g.containerId).kind !== 'namespace'; });
      var loose = items.filter(function (n) { return !n.containerId || !byId.has(n.containerId) || byId.get(n.containerId).kind !== 'namespace'; });

      function layoutNs(g, x, y) {
        var kids = items.filter(function (n) { return n.containerId === g.id; });
        var subNs = namespaces.filter(function (gg) { return gg.containerId === g.id; });
        var cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(Math.max(1, kids.length)))));
        var gapX = 60, gapY = 48;
        var cellW = 0, cellH = 0;
        kids.forEach(function (k) { cellW = Math.max(cellW, k.w); cellH = Math.max(cellH, k.h); });
        var rows = Math.ceil(kids.length / cols);
        var gridW = kids.length ? cols * cellW + (cols - 1) * gapX : 0;
        var gridH = kids.length ? rows * cellH + (rows - 1) * gapY : 0;
        var subW = 0, subH = 0;
        subNs.forEach(function (sg) { layoutNs(sg, 0, 0); subW = Math.max(subW, sg.w); subH += sg.h + 40; });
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
        var curY = y + pad.t + gridH + (gridH ? 40 : 0);
        subNs.forEach(function (sg) { layoutNs(sg, x + pad.l, curY); curY += sg.h + 40; });
      }
      var cx = 100, top = 100, maxH = 0;
      rootNs.forEach(function (g) { layoutNs(g, cx, top); cx += g.w + 70; maxH = Math.max(maxH, g.h); });
      var looseTop = rootNs.length ? top + maxH + 80 : top;
      if (loose.length) {
        var cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(loose.length))));
        var cellW2 = 0, cellH2 = 0;
        loose.forEach(function (n) { cellW2 = Math.max(cellW2, n.w); cellH2 = Math.max(cellH2, n.h); });
        var gapX2 = 90, gapY2 = 70;
        var rows2 = Math.ceil(loose.length / cols);
        var totalW = cols * cellW2 + (cols - 1) * gapX2;
        loose.forEach(function (n, i) {
          var col = i % cols, row = Math.floor(i / cols);
          n.x = U.snap(700 - totalW / 2 + cellW2 / 2 + col * (cellW2 + gapX2), 2);
          n.y = U.snap(looseTop + cellH2 / 2 + row * (cellH2 + gapY2), 2);
        });
      }
      void rows2;
    },

    mermaid: function (st) {
      var nodes = st.nodes || [];
      var lines = ['classDiagram'];
      if (st.direction) lines.push('  direction ' + st.direction);
      var byId = new Map();
      nodes.forEach(function (n) { byId.set(n.id, n); });
      var used = {};
      function uniqueId(base) {
        var id = base || 'c1';
        if (!used[id]) { used[id] = true; return id; }
        var i = 2;
        while (used[id + '_' + i]) i++;
        used[id + '_' + i] = true;
        return id + '_' + i;
      }
      function classIdFor(n) {
        var text = String(n.text || '').trim();
        if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(text)) return uniqueId(text);
        return uniqueId('C');
      }
      var ids = new Map();
      nodes.forEach(function (n) {
        if (n.kind === 'class') ids.set(n.id, classIdFor(n));
        else if (n.kind === 'namespace') ids.set(n.id, uniqueId('NS'));
        else ids.set(n.id, uniqueId('e'));
      });
      function nsChains() {
        var chains = {};
        function chainFor(ns) {
          if (chains[ns.id]) return chains[ns.id];
          var name = String(ns.text || '').trim().replace(/[^\w\u4e00-\u9fa5.-]+/g, '_') || 'Namespace';
          var parent = ns.containerId && byId.get(ns.containerId) && byId.get(ns.containerId).kind === 'namespace' ? byId.get(ns.containerId) : null;
          chains[ns.id] = parent ? chainFor(parent) + '.' + name : name;
          return chains[ns.id];
        }
        nodes.forEach(function (n) { if (n.kind === 'namespace') chainFor(n); });
        return chains;
      }
      var chains = nsChains();
      var usedNs = {};
      function uniqueNs(chain) {
        if (!usedNs[chain]) { usedNs[chain] = true; return chain; }
        var i = 2;
        while (usedNs[chain + '_' + i]) i++;
        usedNs[chain + '_' + i] = true;
        return chain + '_' + i;
      }
      var nsNameMap = new Map();
      nodes.forEach(function (n) {
        if (n.kind === 'namespace') nsNameMap.set(n.id, uniqueNs(chains[n.id]));
      });

      function classBlock(n, indent) {
        var pad = '  '.repeat(indent);
        var id = ids.get(n.id);
        var name = String(n.text || '').trim();
        var labelSame = name === id;
        var attributes = n.attributes || [];
        var methods = n.methods || [];
        var generics = n.generics ? '~' + n.generics + '~' : '';
        var head = 'class ' + id + (labelSame ? generics : '') + (labelSame ? '' : '["' + U.mermaidText(name || id) + '"]');
        if (n.annotation || attributes.length || methods.length) {
          lines.push(pad + head + ' {');
          if (n.annotation) lines.push(pad + '  <<' + n.annotation + '>>');
          attributes.forEach(function (line) { lines.push(pad + '  ' + line); });
          methods.forEach(function (line) { lines.push(pad + '  ' + line); });
          lines.push(pad + '}');
        } else {
          lines.push(pad + head);
        }
      }

      function hasDirectClasses(ns) {
        return nodes.some(function (n) { return n.kind === 'class' && n.containerId === ns.id; });
      }
      function emitNs(ns, indent, seen) {
        var pad = '  '.repeat(indent);
        var chain = nsNameMap.get(ns.id);
        if (hasDirectClasses(ns)) {
          lines.push(pad + 'namespace ' + chain + ' {');
          nodes.forEach(function (n) {
            if (n.kind === 'class' && n.containerId === ns.id) classBlock(n, indent + 1);
          });
          lines.push(pad + '}');
        }
        nodes.forEach(function (childNs) {
          if (childNs.kind === 'namespace' && childNs.containerId === ns.id && seen.indexOf(childNs.id) < 0) {
            emitNs(childNs, indent, seen.concat(ns.id));
          }
        });
      }
      var rootNs = nodes.filter(function (n) {
        return n.kind === 'namespace' && (!n.containerId || !byId.has(n.containerId) || byId.get(n.containerId).kind !== 'namespace');
      });
      rootNs.forEach(function (ns) { emitNs(ns, 1, []); });
      nodes.forEach(function (n) {
        if (n.kind !== 'class') return;
        if (n.containerId && byId.get(n.containerId) && byId.get(n.containerId).kind === 'namespace') return;
        classBlock(n, 1);
      });

      nodes.forEach(function (n) {
        if (n.kind !== 'note') return;
        var text = U.mermaidText(String(n.text || '').replace(/\n/g, '<br/>'));
        var targetId = n.noteFor ? ids.get(n.noteFor) : null;
        if (targetId && byId.has(n.noteFor)) lines.push('  note for ' + targetId + ' "' + text + '"');
        else lines.push('  note "' + text + '"');
      });

      function symLeft(m) {
        if (m === 'triangle') return '<|';
        if (m === 'diamond') return '*';
        if (m === 'diamond-hollow') return 'o';
        if (m === 'arrow-open') return '<';
        if (m === 'circle') return '()';
        return '';
      }
      function symRight(m) {
        if (m === 'triangle') return '|>';
        if (m === 'diamond') return '*';
        if (m === 'diamond-hollow') return 'o';
        if (m === 'arrow-open') return '>';
        if (m === 'circle') return '()';
        return '';
      }
      (st.edges || []).forEach(function (e) {
        var from = ids.get(e.from);
        var to = ids.get(e.to);
        if (!from || !to) return;
        var core = e.dashed ? '..' : '--';
        var arrow = symLeft(e.markerStart || 'none') + core + symRight(e.markerEnd || 'none');
        var left = e.multStart ? ' "' + e.multStart + '" ' : ' ';
        var right = e.multEnd ? ' "' + e.multEnd + '" ' : ' ';
        var label = e.text ? ' : ' + U.mermaidText(e.text) : '';
        lines.push('  ' + from + left + arrow + right + to + label);
      });

      nodes.forEach(function (n) {
        var id = ids.get(n.id);
        if (!id) return;
        var css = cssText(n.style);
        if (css) lines.push('  style ' + id + ' ' + css);
        if (n.link && n.link.url) lines.push('  click ' + id + ' href "' + n.link.url + '"');
      });

      return lines.join('\n');
    }
  };

  function setAnnotation(id, annotation) {
    App.mutate(function (s) {
      var n = s.nodes.find(function (x) { return x.id === id; });
      if (!n) return;
      if (annotation) n.annotation = annotation;
      else delete n.annotation;
      global.Render.fitNode(n, chart.nodeKinds[n.kind]);
    });
  }

  global.Charts = global.Charts || {};
  global.Charts['class'] = chart;
})(window);
