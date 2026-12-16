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
      notes: [],
      rects: [],
      view: { x: 0, y: 0, k: 1 }
    };
    var idMap = new Map();
    var nameMap = new Map();
    var stack = [];
    var msgCount = 0;
    var autonumber = true;
    var rectBlocks = [];
    var MSG_GAP = 64;
    function noteWidth(n) {
      var xs = (n.participants || []).map(function (pid) {
        var p = st.participants.find(function (x) { return x.id === pid; });
        return p ? p.x : null;
      }).filter(function (x) { return x != null; });
      return n.kind === 'over' ? (xs.length > 1 ? Math.max(260, Math.max.apply(null, xs) - Math.min.apply(null, xs) + 160) : 220) : 210;
    }

    function noteHeight(n) {
      var width = noteWidth(n);
      var lines = U.wrapText(n.text || '备注', width - 24, 12.5, 500);
      return Math.max(38, lines.length * 17 + 20);
    }

    function noteSlots(n) {
      return Math.max(1, Math.ceil((noteHeight(n) + 12) / MSG_GAP));
    }



    function nearestGroup() {
      for (var si = stack.length - 1; si >= 0; si--) {
        if (stack[si].type !== 'box' && stack[si].type !== 'rect-bg') return stack[si];
      }
      return null;
    }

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
      if (/^autonumber\b/i.test(line)) { autonumber = true; continue; }

      var decl = line.match(/^(?:participant|actor)\s+([^\s]+)(?:\s+as\s+(.+))?$/i);
      if (decl) {
        ensureParticipant(decl[1], decl[2]);
        continue;
      }

      var open = line.match(/^(alt|opt|loop|par|critical|break|rect)\b\s*(.*)$/i);
      if (open) {
        var openType = open[1].toLowerCase();
        if (openType === 'rect') {
          stack.push({
            id: U.uid('rect'),
            type: 'rect-bg',
            color: (open[2] || '').trim(),
            startMsg: st.messages.length,
            startNote: st.notes.length
          });
        } else {
          var parentBlock = nearestGroup();
          stack.push({
            id: U.uid('g'),
            parentId: parentBlock ? parentBlock.id : null,
            type: openType,
            label: (open[2] || '').trim(),
            start: st.messages.length,
            noteStart: st.notes.length,
            msgIds: [],
            dividers: []
          });
        }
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
        if (block && block.type === 'rect-bg') {
          block.endMsg = st.messages.length;
          block.endNote = st.notes.length;
          rectBlocks.push(block);
          continue;
        }
        if (block && block.type !== 'box') {
          var ids = (block.msgIds || []).slice();
          if (ids.length || st.groups.some(function (g) { return g.parentId === block.id; })) {
            var label = block.label || '';
            var gType = block.type;
            if (gType === 'critical' || gType === 'break') gType = 'alt';
            if (['loop', 'alt', 'par', 'opt'].indexOf(gType) < 0) gType = 'alt';
            var dividers = [];
            if ((gType === 'alt' || gType === 'par') && block.dividers.length) {
              block.dividers.forEach(function (dv) {
                var y;
                if (dv.at < st.messages.length) y = st.messages[dv.at].y - 52;
                else if (st.messages.length) y = st.messages[st.messages.length - 1].y + 52;
                else y = 240;
                dividers.push({ id: U.uid('div'), y: y, text: dv.text || '' });
              });
            }
            st.groups.push({
              id: block.id,
              parentId: block.parentId || null,
              z: st.groups.length,
              text: label,
              type: gType,
              x1: 0,
              y1: 0,
              x2: 0,
              y2: 0,
              pad: { l: 100, r: 100, t: 54, b: 42 },
              dividers: dividers,
              msgIds: ids
            });
            var blockMsgs = st.messages.slice(block.start || 0);
            var blockNotes = st.notes.slice(block.noteStart || 0);
            var blockMaxBottom = 0;
            blockMsgs.forEach(function (bm) { blockMaxBottom = Math.max(blockMaxBottom, bm.y); });
            blockNotes.forEach(function (bn) { blockMaxBottom = Math.max(blockMaxBottom, bn.y + (bn.h || 54)); });
            if (blockMaxBottom) {
              var nextY = blockMaxBottom + 42 + 18 + 54;
              msgCount = Math.max(msgCount, Math.ceil((nextY - 190) / MSG_GAP));
            }
          }
        }
        continue;
      }
      var noteMatch = line.match(/^Note\s+(over|left of|right of)\s+([^:]+):\s*(.*)$/i);
      if (noteMatch) {
        var noteKind = noteMatch[1].toLowerCase();
        var noteIds = noteMatch[2].split(',').map(function (token) {
          token = token.trim();
          var p = ensureParticipant(token, null);
          return p ? p.id : null;
        }).filter(Boolean);
        var noteFrame = nearestGroup();
        var noteObj = {
          id: U.uid('note'),
          kind: noteKind === 'left of' ? 'left' : noteKind === 'right of' ? 'right' : 'over',
          participants: noteIds,
          text: (noteMatch[3] || '').trim(),
          y: 190 + msgCount * MSG_GAP,
          groupId: null,
          layoutGroupId: noteFrame ? noteFrame.id : null
        };
        noteObj.w = noteWidth(noteObj);
        noteObj.h = noteHeight(noteObj);
        st.notes.push(noteObj);
        msgCount += noteSlots(st.notes[st.notes.length - 1]);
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
        var newMsgId = U.uid('m');
        var ownerBlock = nearestGroup();
        if (ownerBlock) ownerBlock.msgIds.push(newMsgId);
        st.messages.push({
          id: newMsgId,
          from: from.id,
          to: to.id,
          y: 190 + msgCount * MSG_GAP,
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

    var byParent = {};
    st.groups.forEach(function (g) {
      var pid = g.parentId || '';
      (byParent[pid] = byParent[pid] || []).push(g);
    });

    function layoutGroup(g) {
      var kids = byParent[g.id] || [];
      kids.forEach(layoutGroup);
      var inside = st.messages.filter(function (m) { return (g.msgIds || []).indexOf(m.id) >= 0; });
      var pad = g.pad || { l: 100, r: 100, t: 34, b: 38 };
      var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      inside.forEach(function (m) {
        var a = st.participants.find(function (p) { return p.id === m.from; });
        var b = st.participants.find(function (p) { return p.id === m.to; });
        if (a) { x1 = Math.min(x1, a.x - pad.l); x2 = Math.max(x2, a.x + pad.r); }
        if (b) { x1 = Math.min(x1, b.x - pad.l); x2 = Math.max(x2, b.x + pad.r); }
        y1 = Math.min(y1, m.y - pad.t);
        y2 = Math.max(y2, m.y + pad.b);
      });
      kids.forEach(function (child) {
        x1 = Math.min(x1, child.x1 - 16);
        y1 = Math.min(y1, child.y1 - 16);
        x2 = Math.max(x2, child.x2 + 16);
        y2 = Math.max(y2, child.y2 + 16);
      });
      (st.notes || []).forEach(function (n) {
        if ((n.layoutGroupId || null) !== g.id) return;
        var w = n.w || noteWidth(n);
        var h = n.h || noteHeight(n);
        var xs = (n.participants || []).map(function (pid) {
          var p = st.participants.find(function (x) { return x.id === pid; });
          return p ? p.x : null;
        }).filter(function (x) { return x != null; });
        var nx1 = xs.length ? Math.min.apply(null, xs) - 40 : 200;
        if (n.kind === 'right' && xs.length) nx1 = xs[0] + 30;
        var nx2 = nx1 + w;
        x1 = Math.min(x1, nx1);
        x2 = Math.max(x2, nx2);
        y1 = Math.min(y1, n.y - 54);
        y2 = Math.max(y2, n.y + h + 12);
      });
      if (!isFinite(x1)) return;
      g.x1 = Math.round(x1);
      g.y1 = Math.round(y1);
      g.x2 = Math.round(x2);
      g.y2 = Math.round(y2);
      (g.dividers || []).forEach(function (d) {
        d.y = Math.min(Math.max(d.y, g.y1 + 20), g.y2 - 12);
      });
    }

    (byParent[''] || []).forEach(layoutGroup);

    rectBlocks.forEach(function (block) {
      var msgs = st.messages.slice(block.startMsg, block.endMsg);
      var notes = st.notes.slice(block.startNote, block.endNote);
      var ys = msgs.map(function (m) { return m.y; }).concat(notes.map(function (n) { return n.y; }));
      var ps = [];
      msgs.forEach(function (m) {
        var a = st.participants.find(function (p) { return p.id === m.from; });
        var b = st.participants.find(function (p) { return p.id === m.to; });
        if (a) ps.push(a.x);
        if (b) ps.push(b.x);
      });
      notes.forEach(function (n) {
        (n.participants || []).forEach(function (pid) {
          var p = st.participants.find(function (x) { return x.id === pid; });
          if (p) ps.push(p.x);
        });
      });
      var minX = ps.length ? Math.min.apply(null, ps) : 76;
      var maxX = ps.length ? Math.max.apply(null, ps) : 900;
      var minY = ys.length ? Math.min.apply(null, ys) : 190 + block.startMsg * 56;
      var maxY = ys.length ? Math.max.apply(null, ys) : minY + 120;
      st.rects.push({
        id: block.id,
        colorKey: st.rects.length % 5,
        color: block.color || 'rgb(245,248,255)',
        x1: Math.round(minX - 80),
        y1: Math.round(minY - 40),
        x2: Math.round(maxX + 80),
        y2: Math.round(maxY + 80)
      });
    });

    st.autonumber = autonumber;
    st.notes = st.notes || [];
    st.rects = st.rects || [];
    return st;
  }

  /* ---------------- flowchart ---------------- */

  // 兼容 Mermaid 的 A -- 文本 --> B / A -- 文本 --- B 写法，统一转成 |文本| 形式，避免连线文字丢失。
  function normalizeLinkLabels(s) {
    return s
      .replace(/(^|[^-])--\s+([^|<>\n]+?)\s+-->/g, '$1-->|$2|')
      .replace(/(^|[^-])--\s+([^|<>\n]+?)\s+---/g, '$1---|$2|');
  }

  function splitStatements(text) {
    var out = [];
    var lines = text.split('\n');
    lines.forEach(function (line) {
      var clean = line.replace(/\r/g, '').trim();
      if (!clean) return;
      if (/^%%/.test(clean)) return;
      clean.split(';').forEach(function (piece) {
        var s = normalizeLinkLabels(piece.trim());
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
    text = text.replace(/&quot;/g, '"').replace(/<br\s*\/?>/gi, '\n').replace(/\\"/g, '"');
    // Mermaid 用 <br/> 表示换行，逐行去掉首尾空白后按行保留，导出时会重新拼回一行
    return text.split('\n').map(function (line) {
      return line.trim();
    }).join('\n').trim();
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

  // Mermaid 支持链式写法（A --> B --> C）和隐形连线 ~~~，先把一条语句按连线拆成
  // 「节点-连线-节点…」。方括号和引号里的内容不参与拆分，避免把节点文字当成连线。
  var CHAIN_OPS = ['<-->', '-.->', '==>', '-->', '--x', '--o', '---', '-.-', '===', '~~~'];

  function splitChain(statement) {
    var parts = [];
    var buf = '';
    var depth = 0;
    var quote = '';
    var pendingOp = null;
    var pendingLabel = '';
    var i = 0;
    while (i < statement.length) {
      var ch = statement.charAt(i);
      if (quote) {
        buf += ch;
        if (ch === quote) quote = '';
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        buf += ch;
        i++;
        continue;
      }
      if (ch === '[' || ch === '(' || ch === '{') {
        depth++;
        buf += ch;
        i++;
        continue;
      }
      if (ch === ']' || ch === ')' || ch === '}') {
        if (depth) depth--;
        buf += ch;
        i++;
        continue;
      }
      if (!depth) {
        var op = null;
        for (var oi = 0; oi < CHAIN_OPS.length; oi++) {
          if (statement.substr(i, CHAIN_OPS[oi].length) === CHAIN_OPS[oi]) {
            op = CHAIN_OPS[oi];
            break;
          }
        }
        if (op) {
          parts.push({ text: buf, op: pendingOp, label: pendingLabel });
          buf = '';
          pendingOp = op;
          pendingLabel = '';
          i += op.length;
          var lm = statement.slice(i).match(/^\s*\|([^|]*)\|/);
          if (lm) {
            pendingLabel = lm[1];
            i += lm[0].length;
          }
          continue;
        }
      }
      buf += ch;
      i++;
    }
    parts.push({ text: buf, op: pendingOp, label: pendingLabel });
    return parts;
  }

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
        var item = { id: gid, title: title, ids: [], dir: '' };
        subgraphs.push(item);
        stack.push(item);
        return;
      }
      if (/^end\s*$/i.test(s)) {
        stack.pop();
        return;
      }
      var dirMatch = s.match(/^direction\s+(TB|BT|LR|RL)\s*$/i);
      if (dirMatch) {
        // 只记录层内排列方向，布局时决定层级子模块横排还是竖排
        if (stack.length) stack[stack.length - 1].dir = dirMatch[1].toUpperCase();
        return;
      }
      if (/^(classDef|class|style|linkStyle|click|accTitle|accDescr|title)\b/i.test(s)) return;

      var prevId = null;
      splitChain(s).forEach(function (part) {
        var id = parseEndpoint(part.text, defs);
        if (!id) {
          prevId = null;
          return;
        }
        markMember(id);
        if (prevId && part.op) {
          edges.push({
            from: prevId,
            to: id,
            connector: part.op,
            label: cleanLabel(part.label || ''),
            invisible: part.op === '~~~'
          });
        }
        prevId = id;
      });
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
    // 数据存储 `[("…")]` 是数据流图的明确信号；体育场形 `([…])` 既可能表示流程节点，也可能被当作用例参与者。
    // 当二者同时出现时优先按数据流图识别，避免把含数据存储的 DFD 误判成用例图。
    if (hasStore) return 'dfd';
    if (hasActor) return 'usecase';
    if (hasCircle) return 'circle';
    return 'flow';
  }

  function buildFlowState(expected, parsed) {
    var chart = global.Charts[expected];
    var nodes = [];
    var idMap = new Map();
    var defs = parsed.defs;

    var layerOfDef = new Map();
    var isLayerId = new Set();
    var containerKind = expected === 'framework' ? 'layer' : expected === 'dfd' ? 'group' : null;
    if (containerKind && parsed.subgraphs && parsed.subgraphs.length) {
      var layerCfg = chart.nodeKinds[containerKind];
      var defaultTitle = containerKind === 'layer' ? '层' : '分组';
      parsed.subgraphs.forEach(function (sg, li) {
        var layerNode = {
          id: U.uid('n'),
          kind: containerKind,
          x: 700,
          y: 200 + li * 210,
          w: layerCfg.w,
          h: layerCfg.h,
          text: sg.title || defaultTitle + (li + 1)
        };
        if (sg.dir) layerNode.dir = sg.dir;
        nodes.push(layerNode);
        // subgraph 本身也可以作为连线端点（分组/层之间的依赖）
        isLayerId.add(sg.id);
        idMap.set(sg.id, layerNode.id);
        (sg.ids || []).forEach(function (did) { layerOfDef.set(did, layerNode); });
      });
    }

    defs.forEach(function (def) {
      if (isLayerId.has(def.id)) return;
      var kind;
      if (expected === 'hierarchy') {
        kind = 'hier';
      } else if (expected === 'dfd') {
        // 体育场形 `([…])` 在数据流图中表示处理过程；数据存储、圆形分别映射到对应节点
        kind = def.shape === 'store' ? 'store' : (def.shape === 'circle' || def.shape === 'actor') ? 'process' : 'entity';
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
      // 层内模块必须挂到层容器上，后续拖动、自动尺寸和导入导出都依赖这个归属
      if (owner) n.containerId = owner.id;
      global.Render.fitNode(n, cfg);
      nodes.push(n);
      idMap.set(def.id, n.id);
    });

    var edges = parsed.edges.filter(function (e) {
      // ~~~ 是隐形连线，只用于控制排列顺序，不画成箭头
      return !e.invisible;
    }).map(function (e) {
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
