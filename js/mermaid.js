(function (global) {
  'use strict';

  var U = global.U;
  var I18n = global.I18n;

  var TYPE_NAMES = {
    hierarchy: '层次图',
    usecase: '用例图',
    sequence: '时序图',
    dfd: '数据流图',
    framework: '框架图'
  };

  var UNSUPPORTED = /^(classDiagram|stateDiagram|stateDiagram-v2|erDiagram|gantt|pie|journey|mindmap|timeline|quadrantChart|xychart-beta|sankey-beta|gitGraph|kanban|architecture-beta|block-beta)\b/i;

  function error(message) {
    var err = new Error(message);
    err.isMermaidError = true;
    return err;
  }

  function stripFence(raw) {
    var text = String(raw == null ? '' : raw).replace(/\r\n/g, '\n');
    text = text.replace(/^\s*```[a-zA-Z-]*\s*\n/, '');
    text = text.replace(/\n```\s*$/, '');
    return text.trim();
  }

  function firstKeyword(text) {
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^%%/.test(line)) continue;
      return line.split(/\s+/)[0];
    }
    return '';
  }

  function wrap(text) {
    return '```mermaid\n' + text + '\n```';
  }

  /* ---------------- sequence ---------------- */

  function parseSequence(text) {
    var st = {
      participants: [],
      messages: [],
      groups: [],
      view: { x: 0, y: 0, k: 1 }
    };
    var idMap = new Map();
    var nameMap = new Map();
    var stack = [];
    var msgCount = 0;

    function ensureParticipant(token, display) {
      token = String(token || '').trim();
      display = String(display == null ? '' : display).trim();
      if (!token) return null;
      if (idMap.has(token)) {
        var existed = idMap.get(token);
        if (display) {
          existed.name = display;
          nameMap.set(display, existed);
        }
        return existed;
      }
      if (!display && nameMap.has(token)) return nameMap.get(token);
      var p = {
        id: U.uid('p'),
        name: display || token,
        x: 176 + st.participants.length * 210
      };
      st.participants.push(p);
      idMap.set(token, p);
      nameMap.set(p.name, p);
      return p;
    }

    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      var line = raw.trim();
      if (!line) continue;
      if (/^%%/.test(line)) continue;

      var decl = line.match(/^(?:participant|actor)\s+([^\s]+)(?:\s+as\s+(.+))?$/i);
      if (decl) {
        ensureParticipant(decl[1], decl[2]);
        continue;
      }

      var open = line.match(/^(alt|opt|loop|par|critical|break|rect)\b\s*(.*)$/i);
      if (open) {
        stack.push({
          type: open[1].toLowerCase(),
          label: (open[2] || '').trim(),
          start: st.messages.length,
          dividers: []
        });
        continue;
      }
      if (/^box\b/i.test(line)) {
        stack.push({ type: 'box', start: st.messages.length, dividers: [] });
        continue;
      }
      var branch = line.match(/^(else|and)\b\s*(.*)$/i);
      if (branch) {
        var owner = stack.length ? stack[stack.length - 1] : null;
        if (owner && owner.type !== 'box') {
          owner.dividers.push({ at: st.messages.length, text: (branch[2] || '').trim() });
        }
        continue;
      }
      if (/^end\s*$/i.test(line)) {
        var block = stack.pop();
        if (block && block.type !== 'box') {
          var ids = st.messages.slice(block.start).map(function (m) { return m.id; });
          if (ids.length) {
            var label = block.label || '';
            var gType = block.type;
            if (gType === 'opt' || gType === 'critical' || gType === 'break' || gType === 'rect') gType = 'alt';
            if (['loop', 'alt', 'par'].indexOf(gType) < 0) gType = 'alt';
            var dividers = [];
            if ((gType === 'alt' || gType === 'par') && block.dividers.length) {
              block.dividers.forEach(function (dv) {
                var y;
                if (dv.at < st.messages.length) y = st.messages[dv.at].y - 32;
                else if (st.messages.length) y = st.messages[st.messages.length - 1].y + 52;
                else y = 240;
                dividers.push({ id: U.uid('div'), y: y, text: dv.text || '' });
              });
            }
            st.groups.push({
              id: U.uid('g'),
              text: label,
              type: gType,
              x1: 0,
              y1: 0,
              x2: 0,
              y2: 0,
              pad: { l: 100, r: 100, t: 34, b: 38 },
              dividers: dividers,
              msgIds: ids
            });
          }
        }
        continue;
      }
      if (/^(autonumber|title|accTitle|accDescr|activate|deactivate|destroy|note)\b/i.test(line)) {
        continue;
      }
      if (/^note\s+/i.test(line)) continue;

      var msg = line.match(/^(.+?)\s*(-->>|->>|-->|->|--x|-x)\s*[+-]?\s*(.+?)\s*:\s*(.*)$/);
      if (msg) {
        var from = ensureParticipant(msg[1].trim(), null);
        var to = ensureParticipant(msg[3].trim(), null);
        if (!from || !to) continue;
        var dashed = msg[2].indexOf('--') === 0;
        st.messages.push({
          id: U.uid('m'),
          from: from.id,
          to: to.id,
          y: 190 + msgCount * 56,
          text: (msg[4] || '').trim() || '消息',
          dashed: dashed
        });
        msgCount++;
      }
    }

    if (!st.participants.length && !st.messages.length) {
      throw error(I18n.t('未在代码中识别到参与者或消息，请检查 sequenceDiagram 语法。'));
    }
    if (!st.participants.length) {
      throw error(I18n.t('时序图中没有参与者，无法导入。'));
    }

    // normalise lane positions
    st.participants.forEach(function (p, idx) {
      p.x = 176 + idx * 210;
    });

    st.groups.forEach(function (g) {
      var inside = st.messages.filter(function (m) { return g.msgIds.indexOf(m.id) >= 0; });
      if (!inside.length) return;
      var xs = [];
      inside.forEach(function (m) {
        var a = st.participants.find(function (p) { return p.id === m.from; });
        var b = st.participants.find(function (p) { return p.id === m.to; });
        if (a) xs.push(a.x);
        if (b) xs.push(b.x);
      });
      var ys = inside.map(function (m) { return m.y; });
      var pad = g.pad || { l: 100, r: 100, t: 34, b: 38 };
      g.x1 = Math.min.apply(null, xs) - pad.l;
      g.x2 = Math.max.apply(null, xs) + pad.r;
      g.y1 = Math.min.apply(null, ys) - pad.t;
      g.y2 = Math.max.apply(null, ys) + pad.b;
      (g.dividers || []).forEach(function (d) {
        d.y = Math.min(Math.max(d.y, g.y1 + 20), g.y2 - 12);
      });
    });

    return st;
  }

  /* ---------------- flowchart ---------------- */

  function splitStatements(text) {
    var out = [];
    var lines = text.split('\n');
    lines.forEach(function (line) {
      var clean = line.replace(/\r/g, '').trim();
      if (!clean) return;
      if (/^%%/.test(clean)) return;
      clean.split(';').forEach(function (piece) {
        var s = piece.trim();
        if (s) out.push(s);
      });
    });
    return out;
  }

  function cleanLabel(raw) {
    var text = String(raw == null ? '' : raw).trim();
    if ((text.charAt(0) === '"' && text.charAt(text.length - 1) === '"') ||
      (text.charAt(0) === "'" && text.charAt(text.length - 1) === "'")) {
      text = text.slice(1, -1);
    }
    text = text.replace(/&quot;/g, '"').replace(/<br\s*\/?>/gi, ' ').replace(/\\"/g, '"');
    return text.trim();
  }

  function parseEndpoint(raw, defs) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    s = s.replace(/:::[\w-]+$/g, '').trim();
    var idMatch = s.match(/^([A-Za-z0-9_\u4e00-\u9fa5][A-Za-z0-9_\-.\u4e00-\u9fa5]*)/);
    if (!idMatch) return null;
    var id = idMatch[1];
    var rest = s.slice(id.length).trim();
    var shape = 'rect';
    var text = id;
    var hasShape = false;

    var pairs = [
      { open: '(["', close: '"])', shape: 'actor' },
      { open: '[(', close: ')]', shape: 'store' },
      { open: '((', close: '))', shape: 'circle' },
      { open: '([', close: '])', shape: 'actor' },
      { open: '{{', close: '}}', shape: 'hex' },
      { open: '[', close: ']', shape: 'rect' },
      { open: '(', close: ')', shape: 'round' },
      { open: '{', close: '}', shape: 'diamond' },
      { open: '>', close: ']', shape: 'rect' }
    ];
    for (var pi = 0; pi < pairs.length; pi++) {
      var pair = pairs[pi];
      if (rest.length > pair.open.length + pair.close.length &&
        rest.indexOf(pair.open) === 0 && rest.slice(-pair.close.length) === pair.close) {
        shape = pair.shape;
        text = cleanLabel(rest.slice(pair.open.length, rest.length - pair.close.length));
        hasShape = true;
        break;
      }
    }

    if (defs.has(id)) {
      var prev = defs.get(id);
      if (hasShape) {
        if (text) prev.text = text;
        prev.shape = shape;
      }
    } else {
      defs.set(id, { id: id, text: text, shape: hasShape ? shape : 'rect' });
    }
    return id;
  }

  var EDGE_RE = /^(.+?)\s*(-\.->|==>|<-->|-->|---|-\.-|===|--x|--o|~~~)\s*(?:\|([^|]*)\|\s*)?(.+)$/;

  function parseFlowchart(text) {
    var defs = new Map();
    var edges = [];
    var subgraphs = [];
    var stack = [];
    var statements = splitStatements(text);

    function markMember(id) {
      if (!stack.length || !id) return;
      var top = stack[stack.length - 1];
      if (top.ids.indexOf(id) < 0) top.ids.push(id);
    }

    statements.forEach(function (s) {
      if (/^(flowchart|graph)\b/i.test(s)) return;

      var sgMatch = s.match(/^subgraph\s+(.+)$/i);
      if (sgMatch) {
        var raw = sgMatch[1].trim();
        var gid = 'L' + (subgraphs.length + 1);
        var title = cleanLabel(raw);
        var withBrackets = raw.match(/^([^\[]+)\[(.*)\]$/);
        if (withBrackets) {
          gid = withBrackets[1].trim();
          title = cleanLabel(withBrackets[2]);
        }
        var item = { id: gid, title: title, ids: [] };
        subgraphs.push(item);
        stack.push(item);
        return;
      }
      if (/^end\s*$/i.test(s)) {
        stack.pop();
        return;
      }
      if (/^(direction|classDef|class|style|linkStyle|click|accTitle|accDescr|title)\b/i.test(s)) return;

      var m = s.match(EDGE_RE);
      if (m) {
        var leftId = parseEndpoint(m[1], defs);
        var rightId = parseEndpoint(m[4], defs);
        if (leftId && rightId) {
          markMember(leftId);
          markMember(rightId);
          edges.push({
            from: leftId,
            to: rightId,
            connector: m[2],
            label: cleanLabel(m[3] || '')
          });
        }
        return;
      }
      markMember(parseEndpoint(s, defs));
    });

    if (!defs.size) {
      throw error(I18n.t('未在代码中识别到图形节点，请检查 flowchart 语法。'));
    }
    return { defs: defs, edges: edges, subgraphs: subgraphs };
  }

  function classify(defs) {
    var hasActor = false;
    var hasStore = false;
    var hasCircle = false;
    defs.forEach(function (d) {
      if (d.shape === 'actor') hasActor = true;
      if (d.shape === 'store') hasStore = true;
      if (d.shape === 'circle') hasCircle = true;
    });
    if (hasActor) return 'usecase';
    if (hasStore) return 'dfd';
    if (hasCircle) return 'circle';
    return 'flow';
  }

  function buildFlowState(expected, parsed) {
    var chart = global.Charts[expected];
    var nodes = [];
    var idMap = new Map();
    var defs = parsed.defs;

    var layerOfDef = new Map();
    if (expected === 'framework' && parsed.subgraphs && parsed.subgraphs.length) {
      var layerCfg = chart.nodeKinds.layer;
      parsed.subgraphs.forEach(function (sg, li) {
        var layerNode = {
          id: U.uid('n'),
          kind: 'layer',
          x: 700,
          y: 200 + li * 210,
          w: layerCfg.w,
          h: layerCfg.h,
          text: sg.title || '层' + (li + 1)
        };
        nodes.push(layerNode);
        (sg.ids || []).forEach(function (did) { layerOfDef.set(did, layerNode); });
      });
    }

    defs.forEach(function (def) {
      var kind;
      if (expected === 'hierarchy') {
        kind = 'hier';
      } else if (expected === 'dfd') {
        kind = def.shape === 'store' ? 'store' : def.shape === 'circle' ? 'process' : 'entity';
      } else if (expected === 'framework') {
        kind = 'module';
      } else {
        kind = def.shape === 'actor' ? 'actor' : 'usecase';
      }
      var cfg = chart.nodeKinds[kind];
      if (!cfg) return;
      var owner = layerOfDef.get(def.id);
      var n = {
        id: U.uid('n'),
        kind: kind,
        x: owner ? owner.x : nodes.length * 40,
        y: owner ? owner.y : 0,
        w: cfg.w,
        h: cfg.h,
        text: def.text || def.id
      };
      global.Render.fitNode(n, cfg);
      nodes.push(n);
      idMap.set(def.id, n.id);
    });

    var edges = parsed.edges.map(function (e) {
      var kind;
      var text = e.label || '';
      if (expected === 'hierarchy') {
        kind = 'tree';
      } else if (expected === 'dfd') {
        kind = 'flow';
      } else if (expected === 'framework') {
        kind = e.connector.indexOf('-.') === 0 ? 'data' : 'call';
      } else {
        if (e.connector === '==>') kind = 'generalize';
        else if (e.connector.indexOf('-.') === 0) {
          kind = /extend|扩展/i.test(text) ? 'extend' : 'include';
          if (/^(include|extend|«include»|«extend»|包含|扩展)$/i.test(text.trim())) text = '';
        } else kind = 'assoc';
        if (/^(include|extend|«include»|«extend»|包含|扩展)$/i.test(text.trim())) text = '';
      }
      return {
        id: U.uid('e'),
        from: idMap.get(e.from),
        to: idMap.get(e.to),
        kind: kind,
        text: text
      };
    }).filter(function (e) { return e.from && e.to; });

    var st = { nodes: nodes, edges: edges, view: { x: 0, y: 0, k: 1 } };
    if (typeof chart.autoLayout === 'function') chart.autoLayout(st);
    nodes.forEach(function (n) {
      global.Render.fitNode(n, chart.nodeKinds[n.kind]);
    });
    return st;
  }

  /* ---------------- public ---------------- */

  function toText(type, st) {
    var chart = global.Charts[type];
    if (!chart || typeof chart.mermaid !== 'function') {
      throw error(I18n.t('当前图表类型暂不支持导出 Mermaid。'));
    }
    return chart.mermaid(st);
  }

  function fromText(expectedType, raw) {
    var text = stripFence(raw);
    if (!text) throw error(I18n.t('代码为空，请先粘贴 Mermaid 代码块。'));

    var keyword = firstKeyword(text).replace(/[{:].*$/, '');
    var first = firstKeyword(text);

    if (UNSUPPORTED.test(first)) {
      throw error(I18n.t('暂不支持「%s」类型的 Mermaid 图表。\n当前工具支持：层次图（flowchart）、用例图、时序图（sequenceDiagram）、数据流图、框架图。', first));
    }

    var isSequence = /^sequenceDiagram$/i.test(keyword);
    var isFlow = /^(flowchart|graph)$/i.test(keyword);

    if (isSequence) {
      if (expectedType !== 'sequence') {
        throw error(I18n.t('识别到的是一张「时序图」，与当前选中的「%s」不匹配。\n请先切换到「时序图」标签，再粘贴导入。', I18n.t(TYPE_NAMES[expectedType])));
      }
      return parseSequence(text);
    }

    if (isFlow) {
      if (expectedType === 'sequence') {
        throw error(I18n.t('识别到的是一张流程图，与当前选中的「时序图」不匹配。\n请先切换到对应的流程图标签（层次图 / 用例图 / 数据流图 / 框架图），再粘贴导入。'));
      }
      var parsed = parseFlowchart(text);
      var detected = classify(parsed.defs);
      if (detected === 'usecase' && expectedType !== 'usecase') {
        throw error(I18n.t('识别到的是一张「用例图」（包含参与者 `(["…"])` 语法），与当前选中的「%s」不匹配。\n请先切换到「用例图」标签，再粘贴导入。', I18n.t(TYPE_NAMES[expectedType])));
      }
      if (detected === 'dfd' && expectedType !== 'dfd') {
        throw error(I18n.t('识别到的是一张「数据流图」（包含数据存储 `[("…")]` 语法），与当前选中的「%s」不匹配。\n请先切换到「数据流图」标签，再粘贴导入。', I18n.t(TYPE_NAMES[expectedType])));
      }
      if (detected === 'circle' && expectedType === 'hierarchy') {
        throw error(I18n.t('识别到的流程图中包含圆形节点，更像「数据流图 / 用例图」的语法，与当前选中的「层次图」不匹配。\n请先切换到对应图表标签，或改用矩形节点后重试。'));
      }
      return buildFlowState(expectedType, parsed);
    }

    throw error(I18n.t('无法识别 Mermaid 图表类型。\n请以 `sequenceDiagram`、`flowchart TD` 或 `graph LR` 开头。'));
  }

  global.MermaidCodec = {
    toText: toText,
    fromText: fromText,
    wrap: wrap,
    typeName: function (type) { return TYPE_NAMES[type] || type; }
  };
})(window);
