/* 本文件由 agent-skill/gen-pack.mjs 从 js/mermaid.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;
  var I18n = global.I18n;

  var TYPE_NAMES = {
    hierarchy: '层次图',
    usecase: '用例图',
    sequence: '时序图',
    dfd: '数据流图',
    framework: '框架图',
    flowchart: '流程图',
    state: '状态机',
    er: '实体关系图',
    'class': '类图'
  };

  var UNSUPPORTED = /^(gantt|pie|journey|mindmap|timeline|quadrantChart|xychart-beta|sankey-beta|gitGraph|kanban|architecture-beta|block-beta)\b/i;

  function error(message, detectedType) {
    var err = new Error(message);
    err.isMermaidError = true;
    if (detectedType) err.detectedType = detectedType;
    return err;
  }

  function stripFence(raw) {
    var text = String(raw == null ? '' : raw).replace(/\r\n/g, '\n');
    text = text.replace(/^\s*```[a-zA-Z-]*\s*\n/, '');
    text = text.replace(/\n```\s*$/, '');
    return text.trim();
  }

  function preprocess(raw) {
    var text = stripFence(raw);
    text = text.replace(/^\uFEFF/, '');
    // 去掉 frontmatter（--- ... ---）
    var fm = text.match(/^---[ \t]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/);
    if (fm) text = text.slice(fm[0].length);
    // 去掉 %%{init:...}%% 等指令
    text = text.replace(/%%\{[\s\S]*?\}%%/g, '');
    // 去掉 %% 注释行
    text = text.split('\n').filter(function (line) {
      return !/^\s*%%/.test(line);
    }).join('\n');
    return text.trim();
  }

  function firstKeyword(text) {
    var lines = preprocess(text).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^%%/.test(line)) continue;
      return line.split(/\s+/)[0];
    }
    return '';
  }

  function splitCssDecls(css) {
    var out = [];
    var buf = '';
    var depth = 0;
    var quote = '';
    var s = String(css == null ? '' : css);
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (quote) {
        buf += ch;
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue; }
      if (ch === '(') depth++;
      else if (ch === ')' && depth) depth--;
      if (!depth && (ch === ',' || ch === ';')) {
        if (buf.trim()) out.push(buf.trim());
        buf = '';
        continue;
      }
      buf += ch;
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  function parseStyleCss(css) {
    var style = {};
    var any = false;
    splitCssDecls(css).forEach(function (decl) {
      var idx = decl.indexOf(':');
      if (idx <= 0) return;
      var key = decl.slice(0, idx).trim().toLowerCase();
      var value = decl.slice(idx + 1).trim();
      if (!key || !value) return;
      style[key] = value;
      any = true;
    });
    return any ? style : null;
  }

  function mergeStyle(target, extra) {
    if (!extra) return target;
    Object.keys(extra).forEach(function (k) { target[k] = extra[k]; });
    return target;
  }

  function unquote(text) {
    var s = String(text == null ? '' : text).trim();
    if ((s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') ||
      (s.charAt(0) === "'" && s.charAt(s.length - 1) === "'")) {
      s = s.slice(1, -1);
    }
    return s;
  }

  function splitTopLevel(text, sep) {
    var out = [];
    var buf = '';
    var depth = 0;
    var quote = '';
    var s = String(text == null ? '' : text);
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (quote) {
        buf += ch;
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') { quote = ch; buf += ch; continue; }
      if (ch === '(' || ch === '[' || ch === '{') { depth++; buf += ch; continue; }
      if (ch === ')' || ch === ']' || ch === '}') { if (depth) depth--; buf += ch; continue; }
      if (!depth && ch === sep) {
        out.push(buf.trim());
        buf = '';
        continue;
      }
      buf += ch;
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  function splitStatementsLines(text) {
    var out = [];
    var buf = '';
    var depth = 0;
    var quote = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quote) {
        buf += ch;
        if (ch === quote && text.charAt(i - 1) !== '\\') quote = '';
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') { quote = ch; buf += ch; continue; }
      if (ch === '[' || ch === '(' || ch === '{') { depth++; buf += ch; continue; }
      if (ch === ']' || ch === ')' || ch === '}') { if (depth) depth--; buf += ch; continue; }
      if (!depth && (ch === '\n' || ch === ';')) {
        if (buf.trim()) out.push(buf.trim());
        buf = '';
        continue;
      }
      buf += ch;
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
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

  /* ---------------- flowchart（完整解析） ---------------- */

  var FC_SHAPE_ALIASES = {
    rect: { kind: 'process' },
    rectangle: { kind: 'process' },
    process: { kind: 'process' },
    proc: { kind: 'process' },
    abstract: { kind: 'process' },
    round: { kind: 'process', shape: 'roundrect', mermaidShape: 'round' },
    rounded: { kind: 'process', shape: 'roundrect', mermaidShape: 'round' },
    'rounded-rect': { kind: 'process', shape: 'roundrect', mermaidShape: 'round' },
    event: { kind: 'process', shape: 'roundrect', mermaidShape: 'round' },
    stadium: { kind: 'terminal' },
    pill: { kind: 'terminal' },
    terminal: { kind: 'terminal' },
    'half-rounded-rectangle': { kind: 'terminal' },
    delay: { kind: 'terminal' },
    subroutine: { kind: 'subroutine' },
    subprocess: { kind: 'subroutine' },
    'framed-rectangle': { kind: 'subroutine' },
    cylinder: { kind: 'database' },
    database: { kind: 'database' },
    db: { kind: 'database' },
    'stored-data': { kind: 'database' },
    circle: { kind: 'circle' },
    circ: { kind: 'circle' },
    smallcircle: { kind: 'circle' },
    doublecircle: { kind: 'circle', mermaidShape: 'doublecircle' },
    'double-circle': { kind: 'circle', mermaidShape: 'doublecircle' },
    diamond: { kind: 'decision' },
    decision: { kind: 'decision' },
    question: { kind: 'decision' },
    hexagon: { kind: 'hexagon' },
    hex: { kind: 'hexagon' },
    prepare: { kind: 'hexagon' },
    parallelogram: { kind: 'io' },
    'lean-r': { kind: 'io' },
    'lean-right': { kind: 'io' },
    io: { kind: 'io' },
    'input-output': { kind: 'io' },
    'lean-l': { kind: 'io', shape: 'parallelogram-alt', mermaidShape: 'parallelogram-alt' },
    'lean-left': { kind: 'io', shape: 'parallelogram-alt', mermaidShape: 'parallelogram-alt' },
    trapezoid: { kind: 'manual', shape: 'trapezoid', mermaidShape: 'trapezoid' },
    manual: { kind: 'manual', shape: 'trapezoid', mermaidShape: 'trapezoid' },
    'trapezoid-alt': { kind: 'manual', shape: 'trapezoid-alt', mermaidShape: 'trapezoid-alt' },
    'inv-trapezoid': { kind: 'manual', shape: 'trapezoid-alt', mermaidShape: 'trapezoid-alt' },
    asymmetric: { kind: 'process', shape: 'asymmetric', mermaidShape: 'asymmetric' },
    odd: { kind: 'process', shape: 'asymmetric', mermaidShape: 'asymmetric' },
    doc: { kind: 'document' },
    document: { kind: 'document' },
    documents: { kind: 'document' },
    folder: { kind: 'process', shape: 'folder' },
    cloud: { kind: 'process', shape: 'cloud' },
    card: { kind: 'process', shape: 'card' },
    note: { kind: 'process', shape: 'note' },
    start: { kind: 'terminal' },
    stop: { kind: 'terminal' },
    triangle: { kind: 'process' },
    lin: { kind: 'process' },
    'lin-rect': { kind: 'process' },
    'lin-document': { kind: 'document' },
    'tag-rect': { kind: 'process' },
    'tag-document': { kind: 'document' },
    'tagged-rectangle': { kind: 'process' },
    'tagged-document': { kind: 'document' },
    text: { kind: 'process' },
    'sync': { kind: 'process' },
    'fork-join': { kind: 'process' },
    'notched-polygon': { kind: 'process' },
    'wave-rectangle': { kind: 'process' },
    'bang': { kind: 'process' }
  };

  function fcShapeInfo(alias) {
    var key = String(alias || 'rect').toLowerCase();
    return FC_SHAPE_ALIASES[key] || { kind: 'process' };
  }

  function parseClickRest(rest) {
    var s = String(rest == null ? '' : rest).trim();
    s = s.replace(/^href\s+/i, '');
    if (/^(call|callback)\b/i.test(s)) return { url: '', tooltip: '', call: s };
    var strings = [];
    var re = /"([^"]*)"|'([^']*)'/g;
    var m;
    while ((m = re.exec(s))) strings.push(m[1] != null ? m[1] : m[2]);
    var first = strings.length ? strings[0] : s.split(/\s+/)[0];
    return { url: first || '', tooltip: strings[1] || '' };
  }

  function parseEndpointFull(raw, defs, sgIds) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    var classes = [];
    var cm;
    while ((cm = s.match(/:::([A-Za-z0-9_-]+)\s*$/))) {
      classes.unshift(cm[1]);
      s = s.slice(0, cm.index).trim();
    }
    var idMatch = s.match(/^([A-Za-z0-9_\u4e00-\u9fa5][A-Za-z0-9_\-\u4e00-\u9fa5]*)/);
    if (!idMatch) return null;
    var id = idMatch[1];
    var rest = s.slice(id.length).trim();
    if (sgIds && sgIds.has(id)) return id;

    var info = { id: id, text: id, kind: 'process', shape: '', mermaidShape: '', atShape: '', atLabel: null, classes: classes.slice() };
    var shaped = false;
    if (rest.indexOf('@{') === 0) {
      var close = rest.lastIndexOf('}');
      if (close > 2) {
        var inner = rest.slice(2, close);
        var fields = {};
        splitTopLevel(inner, ',').forEach(function (pair) {
          var idx = pair.indexOf(':');
          if (idx <= 0) return;
          var k = pair.slice(0, idx).trim().toLowerCase();
          var v = pair.slice(idx + 1).trim();
          fields[k] = unquote(v);
        });
        var alias = (fields.shape || 'rect').toLowerCase();
        var si = fcShapeInfo(alias);
        info.kind = si.kind;
        if (si.shape) info.shape = si.shape;
        if (si.mermaidShape) info.mermaidShape = si.mermaidShape;
        info.atShape = alias;
        if (fields.label != null) {
          info.text = cleanLabel(fields.label);
          info.atLabel = info.text;
        }
        shaped = true;
      }
    }
    if (!shaped && rest) {
      var shapes = [
        { open: '(((', close: ')))', kind: 'circle', shape: '', mermaidShape: 'doublecircle' },
        { open: '([', close: '])', kind: 'terminal' },
        { open: '[[', close: ']]', kind: 'subroutine' },
        { open: '[(', close: ')]', kind: 'database' },
        { open: '[/', close: '/]', kind: 'io' },
        { open: '[\\', close: '\\]', kind: 'io', shape: 'parallelogram-alt', mermaidShape: 'parallelogram-alt' },
        { open: '[/', close: '\\]', kind: 'manual', shape: 'trapezoid', mermaidShape: 'trapezoid' },
        { open: '[\\', close: '/]', kind: 'manual', shape: 'trapezoid-alt', mermaidShape: 'trapezoid-alt' },
        { open: '{{', close: '}}', kind: 'hexagon' },
        { open: '((', close: '))', kind: 'circle' },
        { open: '[', close: ']', kind: 'process' },
        { open: '(', close: ')', kind: 'process', shape: 'roundrect', mermaidShape: 'round' },
        { open: '{', close: '}', kind: 'decision' },
        { open: '>', close: ']', kind: 'process', shape: 'asymmetric', mermaidShape: 'asymmetric' }
      ];
      for (var pi = 0; pi < shapes.length; pi++) {
        var pair = shapes[pi];
        if (rest.length >= pair.open.length + pair.close.length &&
          rest.indexOf(pair.open) === 0 && rest.slice(-pair.close.length) === pair.close) {
          info.kind = pair.kind;
          if (pair.shape) info.shape = pair.shape;
          if (pair.mermaidShape) info.mermaidShape = pair.mermaidShape;
          var txt = cleanLabel(rest.slice(pair.open.length, rest.length - pair.close.length));
          info.text = txt || id;
          shaped = true;
          break;
        }
      }
    }

    if (defs.has(id)) {
      var prev = defs.get(id);
      if (shaped) {
        prev.kind = info.kind;
        prev.shape = info.shape || '';
        prev.mermaidShape = info.mermaidShape || '';
        if (info.atShape) prev.atShape = info.atShape;
        if (info.atLabel != null) prev.atLabel = info.atLabel;
        if (info.text) prev.text = info.text;
      }
      classes.forEach(function (cn) {
        if (prev.classes.indexOf(cn) < 0) prev.classes.push(cn);
      });
    } else {
      defs.set(id, info);
    }
    return id;
  }

  var FLOW_CHAIN_MATCHERS = [
    { re: /^<-->/, op: '<-->' },
    { re: /^-\.\s*([^|<>\n]+?)\s*\.->/, op: '-.->', label: 1 },
    { re: /^--\s*([^|<>\n]+?)\s*-->/, op: '-->', label: 1 },
    { re: /^==\s*([^|<>\n]+?)\s*==>/, op: '==>', label: 1 },
    { re: /^-\.\s*([^|<>\n]+?)\s*\.-(?!>)/, op: '-.-', label: 1 },
    { re: /^--\s*([^|<>\n]+?)\s*---/, op: '---', label: 1 },
    { re: /^==\s*([^|<>\n]+?)\s*==(?!>)/, op: '===', label: 1 },
    { re: /^-\.-+>/, op: '-.->' },
    { re: /^--+>/, op: '-->' },
    { re: /^--+o/, op: '--o' },
    { re: /^--+x/, op: '--x' },
    { re: /^-{3,}/, op: '---' },
    { re: /^-\.-+/, op: '-.-' },
    { re: /^==+>/, op: '==>' },
    { re: /^={3,}/, op: '===' },
    { re: /^~~~/, op: '~~~' }
  ];

  function opToEdgeAttrs(op) {
    var a = { kind: 'flow', markerStart: 'none', markerEnd: 'arrow', dashed: false, strokeWidth: 0, invisible: false };
    if (op === '~~~') {
      a.kind = 'invisible';
      a.markerEnd = 'none';
      a.invisible = true;
    } else if (op === '---') {
      a.kind = 'line'; a.markerEnd = 'none';
    } else if (op === '<-->') {
      a.markerStart = 'arrow'; a.markerEnd = 'arrow';
    } else if (op === '-.->') {
      a.kind = 'dotted'; a.dashed = true;
    } else if (op === '-.-') {
      a.kind = 'line'; a.markerEnd = 'none'; a.dashed = true;
    } else if (op === '==>') {
      a.kind = 'thick'; a.strokeWidth = 2.8;
    } else if (op === '===') {
      a.kind = 'line'; a.markerEnd = 'none'; a.strokeWidth = 2.8;
    } else if (op === '--o') {
      a.markerEnd = 'circle';
    } else if (op === '--x') {
      a.markerEnd = 'cross';
    }
    return a;
  }

  function splitChainFull(statement) {
    var parts = [];
    var buf = '';
    var depth = 0;
    var quote = '';
    var pendingOp = null;
    var pendingLabel = '';
    var pendingEdgeId = null;
    var i = 0;
    while (i < statement.length) {
      var ch = statement.charAt(i);
      if (quote) {
        buf += ch;
        if (ch === quote) quote = '';
        i++;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
        buf += ch;
        i++;
        continue;
      }
      if (ch === '[' || ch === '(' || ch === '{') { depth++; buf += ch; i++; continue; }
      if (ch === ']' || ch === ')' || ch === '}') { if (depth) depth--; buf += ch; i++; continue; }
      if (!depth) {
        var slice = statement.slice(i);
        var matched = null;
        for (var mi = 0; mi < FLOW_CHAIN_MATCHERS.length; mi++) {
          var mt = FLOW_CHAIN_MATCHERS[mi].re.exec(slice);
          if (mt) { matched = { mt: mt, def: FLOW_CHAIN_MATCHERS[mi] }; break; }
        }
        if (matched) {
          var cleanBuf = buf;
          var edgeId = null;
          var idm = cleanBuf.match(/^(.*?)\s+([A-Za-z0-9_]+)@\s*$/);
          if (idm) { cleanBuf = idm[1]; edgeId = idm[2]; }
          parts.push({ text: cleanBuf, op: pendingOp, label: pendingLabel, edgeId: pendingEdgeId });
          buf = '';
          pendingOp = matched.def.op;
          pendingLabel = matched.def.label && matched.mt[matched.def.label] != null ? matched.mt[matched.def.label] : '';
          pendingEdgeId = edgeId;
          i += matched.mt[0].length;
          if (!pendingLabel) {
            var lm = statement.slice(i).match(/^\s*\|([^|]*)\|/);
            if (lm) {
              pendingLabel = lm[1];
              i += lm[0].length;
            }
          }
          continue;
        }
      }
      buf += ch;
      i++;
    }
    parts.push({ text: buf, op: pendingOp, label: pendingLabel, edgeId: pendingEdgeId });
    return parts;
  }

  function parseFlowchartFull(text) {
    var defs = new Map();
    var sgs = [];
    var sgIds = new Set();
    var edges = [];
    var classDefs = {};
    var defStyles = {};
    var linkStyles = [];
    var clicks = {};
    var assignClasses = {};
    var direction = 'TD';
    var stack = [];
    var statements = splitStatementsLines(text);

    function addClass(id, cn) {
      if (!assignClasses[id]) assignClasses[id] = [];
      if (assignClasses[id].indexOf(cn) < 0) assignClasses[id].push(cn);
    }
    function markMembers(ids) {
      if (!stack.length) return;
      var top = stack[stack.length - 1];
      ids.forEach(function (id) {
        if (top.ids.indexOf(id) < 0) top.ids.push(id);
      });
    }

    statements.forEach(function (s) {
      if (/^(flowchart|graph)\b/i.test(s)) {
        var dm = s.match(/^(?:flowchart|graph)\s+(TB|TD|BT|RL|LR)\b/i);
        if (dm) direction = dm[1].toUpperCase();
        return;
      }
      var sgMatch = s.match(/^subgraph\s+(.+)$/i);
      if (sgMatch) {
        var raw = sgMatch[1].trim();
        var gid = null;
        var title = '';
        var wb = raw.match(/^([^\s\[\]]+)\s*\[([\s\S]*)\]\s*$/);
        if (wb) { gid = wb[1]; title = cleanLabel(wb[2]); }
        else {
          var qm = raw.match(/^"([\s\S]*)"$/);
          if (qm) { gid = 'SG' + (sgs.length + 1); title = qm[1]; }
          else if (/^[A-Za-z0-9_\u4e00-\u9fa5\-]+$/.test(raw)) { gid = raw; title = raw; }
          else { gid = 'SG' + (sgs.length + 1); title = cleanLabel(raw); }
        }
        var sg = { id: gid, title: title, ids: [], dir: '', parentId: stack.length ? stack[stack.length - 1].id : null };
        sgs.push(sg);
        sgIds.add(gid);
        stack.push(sg);
        return;
      }
      if (/^end\s*$/i.test(s)) {
        if (stack.length) stack.pop();
        return;
      }
      var dirMatch = s.match(/^direction\s+(TB|TD|BT|RL|LR)\s*$/i);
      if (dirMatch) {
        if (stack.length) stack[stack.length - 1].dir = dirMatch[1].toUpperCase();
        else direction = dirMatch[1].toUpperCase();
        return;
      }
      var cd = s.match(/^classDef\s+([^\s]+)\s+([\s\S]+)$/i);
      if (cd) {
        var cst = parseStyleCss(cd[2]);
        if (cst) classDefs[cd[1]] = cst;
        return;
      }
      var cs = s.match(/^class\s+(.+?)\s+([^\s]+)$/i);
      if (cs) {
        splitTopLevel(cs[1], ',').forEach(function (namePart) {
          namePart.split(/\s+/).forEach(function (nid) {
            if (nid) addClass(nid, cs[2]);
          });
        });
        return;
      }
      var ccs = s.match(/^cssClass\s+"([^"]+)"\s+([^\s]+)/i);
      if (ccs) {
        ccs[1].split(',').forEach(function (nid) {
          nid = nid.trim();
          if (nid) addClass(nid, ccs[2]);
        });
        return;
      }
      var clk = s.match(/^click\s+([^\s]+)\s+([\s\S]+)$/i);
      if (clk) {
        clicks[clk[1]] = parseClickRest(clk[2]);
        return;
      }
      var styleM = s.match(/^style\s+([^\s]+)\s+([\s\S]+)$/i);
      if (styleM) {
        var sst = parseStyleCss(styleM[2]);
        if (sst) defStyles[styleM[1]] = sst;
        return;
      }
      var ls = s.match(/^linkStyle\s+([^\s]+)\s+([\s\S]+)$/i);
      if (ls) {
        var lst = parseStyleCss(ls[2]);
        if (lst) linkStyles.push({ target: ls[1], style: lst });
        return;
      }
      if (/^(accTitle|accDescr|title|link)\b/i.test(s)) return;

      var parts = splitChainFull(s);
      var prevIds = [];
      parts.forEach(function (part) {
        var ids = [];
        splitTopLevel(part.text, '&').forEach(function (tok) {
          var id = parseEndpointFull(tok, defs, sgIds);
          if (id) ids.push(id);
        });
        if (!ids.length) { prevIds = []; return; }
        markMembers(ids);
        if (prevIds.length && part.op) {
          var attrs = opToEdgeAttrs(part.op);
          var label = cleanLabel(part.label || '');
          prevIds.forEach(function (a) {
            ids.forEach(function (b) {
              edges.push({
                from: a,
                to: b,
                label: label,
                op: part.op,
                edgeId: part.edgeId || null,
                invisible: attrs.invisible,
                kind: attrs.kind,
                markerStart: attrs.markerStart,
                markerEnd: attrs.markerEnd,
                dashed: attrs.dashed,
                strokeWidth: attrs.strokeWidth
              });
            });
          });
        }
        prevIds = ids;
      });
    });

    defs.forEach(function (def) {
      var list = assignClasses[def.id];
      if (list) list.forEach(function (cn) {
        if (def.classes.indexOf(cn) < 0) def.classes.push(cn);
      });
    });
    if (!defs.size && !sgs.length) {
      throw error(I18n.t('未在代码中识别到图形节点，请检查 flowchart 语法。'));
    }
    return {
      direction: direction, defs: defs, sgs: sgs, edges: edges,
      classDefs: classDefs, defStyles: defStyles, linkStyles: linkStyles,
      clicks: clicks, assignClasses: assignClasses
    };
  }

  function buildFlowchartState(parsed) {
    var chart = global.Charts.flowchart;
    var st = { direction: parsed.direction || 'TD', nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    var sgNodeMap = new Map();
    var defNodeMap = new Map();
    var classDefs = parsed.classDefs || {};
    var memberSg = new Map();
    parsed.sgs.forEach(function (sg) {
      (sg.ids || []).forEach(function (id) {
        if (!memberSg.has(id)) memberSg.set(id, sg.id);
      });
    });

    parsed.sgs.forEach(function (sg) {
      var cfg = chart.nodeKinds.subgraph;
      var n = {
        id: U.uid('n'), kind: 'subgraph', x: 0, y: 0, w: cfg.w, h: cfg.h,
        text: sg.title || '子图', containerId: null
      };
      if (sg.dir) n.dir = sg.dir;
      if (sg.parentId && sgNodeMap.has(sg.parentId)) n.containerId = sgNodeMap.get(sg.parentId).id;
      var css = {};
      if (classDefs.default) mergeStyle(css, classDefs.default);
      (parsed.assignClasses[sg.id] || []).forEach(function (cn) {
        if (classDefs[cn]) mergeStyle(css, classDefs[cn]);
      });
      if (parsed.defStyles[sg.id]) mergeStyle(css, parsed.defStyles[sg.id]);
      if (Object.keys(css).length) n.style = css;
      st.nodes.push(n);
      sgNodeMap.set(sg.id, n);
    });

    parsed.defs.forEach(function (def) {
      var kind = def.kind || 'process';
      var cfg = chart.nodeKinds[kind] || chart.nodeKinds.process;
      var n = {
        id: U.uid('n'), kind: kind, x: 0, y: 0,
        w: cfg.w, h: cfg.h, text: def.text || def.id, containerId: null
      };
      if (def.shape) n.shape = def.shape;
      if (def.mermaidShape) n.mermaidShape = def.mermaidShape;
      if (def.atShape) {
        n.atShape = def.atShape;
        if (def.atLabel != null) n.atLabel = def.atLabel;
      }
      var ownerSg = def.containerId || memberSg.get(def.id) || null;
      if (ownerSg && sgNodeMap.has(ownerSg)) n.containerId = sgNodeMap.get(ownerSg).id;
      var css = {};
      if (classDefs.default) mergeStyle(css, classDefs.default);
      (def.classes || []).forEach(function (cn) {
        if (classDefs[cn]) mergeStyle(css, classDefs[cn]);
      });
      if (parsed.defStyles[def.id]) mergeStyle(css, parsed.defStyles[def.id]);
      if (Object.keys(css).length) n.style = css;
      if (parsed.clicks[def.id] && parsed.clicks[def.id].url) n.link = parsed.clicks[def.id];
      global.Render.fitNode(n, cfg);
      st.nodes.push(n);
      defNodeMap.set(def.id, n);
    });

    parsed.edges.forEach(function (e, idx) {
      var from = defNodeMap.get(e.from) || sgNodeMap.get(e.from);
      var to = defNodeMap.get(e.to) || sgNodeMap.get(e.to);
      if (!from || !to) return;
      var edge = {
        id: U.uid('e'),
        from: from.id,
        to: to.id,
        kind: e.kind || 'flow',
        text: e.label || ''
      };
      if (e.invisible) edge.invisible = true;
      if (e.markerStart && e.markerStart !== 'none') edge.markerStart = e.markerStart;
      if (e.markerEnd && e.markerEnd !== 'arrow') edge.markerEnd = e.markerEnd;
      if (e.dashed) edge.dashed = true;
      if (e.strokeWidth) edge.strokeWidth = e.strokeWidth;
      st.edges.push(edge);
    });

    // linkStyle：按连线顺序应用，也支持 default
    (parsed.linkStyles || []).forEach(function (item) {
      var target = String(item.target || '').trim().toLowerCase();
      var indices = null;
      if (target !== 'default') {
        indices = {};
        target.split(',').forEach(function (part) {
          var n = parseInt(part.trim(), 10);
          if (isFinite(n)) indices[n] = true;
        });
      }
      st.edges.forEach(function (edge, i) {
        if (target === 'default' || (indices && indices[i])) {
          edge.style = mergeStyle(edge.style || {}, item.style);
        }
      });
    });

    if (typeof chart.autoLayout === 'function') chart.autoLayout(st);
    return st;
  }

  /* ---------------- stateDiagram ---------------- */

  function parseStateDiagram(text) {
    var defs = new Map();
    var defOrder = [];
    var edges = [];
    var stack = [];
    var direction = 'TD';
    var classDefs = {};
    var assignClasses = {};
    var defStyles = {};
    var clicks = {};
    var startByScope = {};
    var endByScope = {};

    function addClass(id, cn) {
      if (!assignClasses[id]) assignClasses[id] = [];
      if (assignClasses[id].indexOf(cn) < 0) assignClasses[id].push(cn);
    }
    function ensureDef(id, kind, desc) {
      if (!id) return null;
      var def = defs.get(id);
      if (!def) {
        def = {
          id: id, kind: kind || 'state', text: desc || '',
          classes: [], style: null, link: null,
          noteOf: null, noteSide: '',
          containerId: stack.length ? stack[stack.length - 1].id : null
        };
        defs.set(id, def);
        defOrder.push(def);
      } else if (kind && kind !== 'state') {
        def.kind = kind;
      }
      if (desc != null && desc !== '' && def.kind !== 'start' && def.kind !== 'end' && def.kind !== 'choice' && def.kind !== 'fork' && def.kind !== 'join') def.text = desc;
      return def;
    }
    function stripInlineClass(token) {
      var classes = [];
      var s = String(token || '').trim();
      var m;
      while ((m = s.match(/:::([A-Za-z0-9_-]+)\s*$/))) {
        classes.unshift(m[1]);
        s = s.slice(0, m.index).trim();
      }
      return { token: s, classes: classes };
    }
    function endpointDef(raw, wantKind) {
      var parsed = stripInlineClass(raw);
      var token = unquote(parsed.token);
      if (!token) return null;
      if (token === '[*]') {
        var scope = stack.length ? stack[stack.length - 1].id : '__root__';
        var cache = wantKind === 'start' ? startByScope : endByScope;
        if (!cache[scope]) {
          var implicit = ensureDef('__' + wantKind + '_' + Object.keys(cache).length, wantKind, '');
          cache[scope] = implicit.id;
        }
        return defs.get(cache[scope]);
      }
      var def = ensureDef(token, 'state');
      parsed.classes.forEach(function (cn) { addClass(token, cn); });
      return def;
    }

    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^stateDiagram(-v2)?\b/i.test(line)) continue;
      var dirM = line.match(/^direction\s+(TB|TD|BT|RL|LR)\s*$/i);
      if (dirM) { direction = dirM[1].toUpperCase(); continue; }
      if (/^(accTitle|accDescr|title)\b/i.test(line)) continue;

      var cd = line.match(/^classDef\s+([^\s]+)\s+([\s\S]+)$/i);
      if (cd) {
        var cst = parseStyleCss(cd[2]);
        if (cst) classDefs[cd[1]] = cst;
        continue;
      }
      var ccs = line.match(/^cssClass\s+"([^"]+)"\s+([^\s]+)/i);
      if (ccs) {
        ccs[1].split(',').forEach(function (nid) { nid = nid.trim(); if (nid) addClass(nid, ccs[2]); });
        continue;
      }
      var cs = line.match(/^class\s+(.+?)\s+([^\s]+)$/i);
      if (cs) {
        splitTopLevel(cs[1], ',').forEach(function (namePart) {
          namePart.split(/\s+/).forEach(function (nid) { if (nid) addClass(nid, cs[2]); });
        });
        continue;
      }
      var stM = line.match(/^style\s+([^\s]+)\s+([\s\S]+)$/i);
      if (stM) {
        var sst = parseStyleCss(stM[2]);
        if (sst) defStyles[stM[1]] = mergeStyle(defStyles[stM[1]] || {}, sst);
        continue;
      }
      var clk = line.match(/^click\s+([^\s]+)\s+([\s\S]+)$/i);
      if (clk) { clicks[clk[1]] = parseClickRest(clk[2]); continue; }

      var st = line.match(/^state\s+([\s\S]+?)\s*\{\s*$/);
      if (st) {
        var rest = st[1].trim();
        var id = '';
        var desc = '';
        var mAs = rest.match(/^(?:"([^"]*)"|(\S+))\s+as\s+(\S+)$/);
        if (mAs) {
          desc = mAs[1] != null ? mAs[1] : mAs[2];
          id = mAs[3];
        } else if (/^"([^"]*)"$/.test(rest)) {
          desc = rest.slice(1, -1);
          id = desc;
        } else {
          id = unquote(rest);
        }
        var blockDef = ensureDef(id, 'composite', desc || '');
        blockDef.kind = 'composite';
        if (desc) blockDef.text = desc;
        else if (!blockDef.text) blockDef.text = id;
        stack.push({ id: blockDef.id });
        continue;
      }
      if (/^\}\s*$/.test(line)) {
        if (stack.length) stack.pop();
        continue;
      }
      if (/^--\s*$/.test(line) || /^--\s*\|/.test(line)) {
        if (stack.length) {
          var ownerDef = defs.get(stack[stack.length - 1].id);
          if (ownerDef) ownerDef.concurrency = true;
        }
        continue;
      }

      var stereo = line.match(/^state\s+("([^"]*)"|([^\s]+))\s+<<\s*([A-Za-z0-9_-]+)\s*>>\s*$/i);
      if (stereo) {
        var sid = stereo[1].charAt(0) === '"' ? stereo[2] : stereo[3];
        var skind = stereo[4].toLowerCase();
        if (skind !== 'choice' && skind !== 'fork' && skind !== 'join') skind = 'state';
        ensureDef(sid, skind, stereo[1].charAt(0) === '"' ? stereo[2] : '');
        continue;
      }
      var stateAs = line.match(/^state\s+"([\s\S]*)"\s+as\s+(\S+)\s*$/i);
      if (stateAs) {
        var ad = ensureDef(stateAs[2], 'state', stateAs[1]);
        if (ad) ad.text = stateAs[1];
        continue;
      }
      var statePlain = line.match(/^state\s+("([^"]*)"|([^\s{]+))\s*$/i);
      if (statePlain) {
        var pid = statePlain[2] != null ? statePlain[2] : statePlain[3];
        ensureDef(pid, 'state', statePlain[2] != null ? statePlain[2] : '');
        continue;
      }

      var noteM = line.match(/^note\s+(left|right)\s+of\s+([^:]+?)(?:\s*:\s*([\s\S]*))?$/i);
      if (noteM) {
        var side = noteM[1].toLowerCase();
        var targetToken = unquote(noteM[2].trim());
        var noteText = noteM[3];
        if (noteText == null) {
          // 多行注释块，读到 end note
          var collected = [];
          var j = i + 1;
          for (; j < lines.length; j++) {
            var nl = lines[j].trim();
            if (/^end\s+note$/i.test(nl)) break;
            collected.push(lines[j].trim());
          }
          noteText = collected.join('\n');
          i = j;
        }
        var noteDef = ensureDef(U.uid('stnote'), 'note', cleanLabel(noteText || ''));
        noteDef.kind = 'note';
        noteDef.noteOf = targetToken;
        noteDef.noteSide = side;
        noteDef.text = cleanLabel(noteText || '');
        noteDef.containerId = stack.length ? stack[stack.length - 1].id : null;
        continue;
      }
      if (/^note\s+/i.test(line)) continue;

      var arrowIdx = line.indexOf('-->');
      if (arrowIdx > 0) {
        var leftRaw = line.slice(0, arrowIdx).trim();
        var rightRaw = line.slice(arrowIdx + 3).trim();
        var label = '';
        var colonIdx = -1;
        var q = '';
        for (var ci = 0; ci < rightRaw.length; ci++) {
          var cch = rightRaw.charAt(ci);
          if (q) { if (cch === q) q = ''; continue; }
          if (cch === '"' || cch === "'") { q = cch; continue; }
          if (cch === ':') { colonIdx = ci; break; }
        }
        if (colonIdx >= 0) {
          label = cleanLabel(rightRaw.slice(colonIdx + 1));
          rightRaw = rightRaw.slice(0, colonIdx).trim();
        }
        var fromDef = endpointDef(leftRaw, 'start');
        var toDef = endpointDef(rightRaw, 'end');
        if (fromDef && toDef) {
          edges.push({ fromId: fromDef.id, toId: toDef.id, text: label });
        }
        continue;
      }

      var descM = line.match(/^([^\s:]+)\s*:\s*([\s\S]*)$/);
      if (descM) {
        var ddef = ensureDef(unquote(descM[1]), 'state', '');
        if (ddef) ddef.text = descM[2].trim();
        continue;
      }
    }

    defOrder.forEach(function (def) {
      var list = assignClasses[def.id];
      if (list) list.forEach(function (cn) {
        if (def.classes.indexOf(cn) < 0) def.classes.push(cn);
      });
    });
    if (!defOrder.length) {
      throw error(I18n.t('未在代码中识别到状态或迁移，请检查 stateDiagram 语法。'));
    }
    return {
      defs: defs, defOrder: defOrder, edges: edges, direction: direction,
      classDefs: classDefs, defStyles: defStyles, clicks: clicks
    };
  }

  function buildStateChartState(parsed) {
    var chart = global.Charts.state;
    var st = { direction: parsed.direction || 'TD', nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    var nodeMap = new Map();
    var deferred = [];
    parsed.defOrder.forEach(function (def) {
      var kind = chart.nodeKinds[def.kind] ? def.kind : 'state';
      var cfg = chart.nodeKinds[kind];
      var n = {
        id: U.uid('n'), kind: kind, x: 700, y: 120,
        w: cfg.w, h: cfg.h, containerId: null,
        text: (kind === 'start' || kind === 'end' || kind === 'choice' || kind === 'fork' || kind === 'join') ? '' : (def.text || def.id)
      };
      var css = {};
      if (parsed.classDefs.default) mergeStyle(css, parsed.classDefs.default);
      (def.classes || []).forEach(function (cn) {
        if (parsed.classDefs[cn]) mergeStyle(css, parsed.classDefs[cn]);
      });
      if (parsed.defStyles[def.id]) mergeStyle(css, parsed.defStyles[def.id]);
      if (Object.keys(css).length) n.style = css;
      if (parsed.clicks[def.id] && parsed.clicks[def.id].url) n.link = parsed.clicks[def.id];
      if (def.concurrency) n.concurrency = true;
      if (def.kind === 'note') {
        n.noteSide = def.noteSide || 'right';
      }
      global.Render.fitNode(n, cfg);
      st.nodes.push(n);
      nodeMap.set(def.id, n);
      deferred.push({ def: def, node: n });
    });
    deferred.forEach(function (pair) {
      var def = pair.def, n = pair.node;
      if (def.containerId && nodeMap.has(def.containerId)) n.containerId = nodeMap.get(def.containerId).id;
      if (def.noteOf && nodeMap.has(def.noteOf)) n.noteOf = nodeMap.get(def.noteOf).id;
    });
    parsed.edges.forEach(function (e) {
      var a = nodeMap.get(e.fromId);
      var b = nodeMap.get(e.toId);
      if (!a || !b) return;
      st.edges.push({
        id: U.uid('e'),
        from: a.id,
        to: b.id,
        kind: 'transition',
        text: e.text || ''
      });
    });
    if (typeof chart.autoLayout === 'function') chart.autoLayout(st);
    return st;
  }

  /* ---------------- erDiagram ---------------- */

  var ER_CARD_TO_MARKER = {
    '||': 'er-one',
    '|o': 'er-zero-one',
    'o|': 'er-zero-one',
    '}|': 'er-one-many',
    '|{': 'er-one-many',
    '}o': 'er-zero-many',
    'o{': 'er-zero-many'
  };

  function findOutsideQuote(str, ch) {
    var s = String(str == null ? '' : str);
    var q = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (q) {
        if (c === q && s.charAt(i - 1) !== '\\') q = '';
        continue;
      }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if (c === ch) return i;
    }
    return -1;
  }

  function parseErToken(raw) {
    var s = String(raw == null ? '' : raw).trim();
    var classes = [];
    var cm;
    while ((cm = s.match(/:::([A-Za-z0-9_-]+)\s*$/))) {
      classes.unshift(cm[1]);
      s = s.slice(0, cm.index).trim();
    }
    if (/^"([\s\S]*)"$/.test(s) && s.length >= 2) {
      var inner = s.slice(1, -1);
      return { key: inner, text: inner, classes: classes };
    }
    var am = s.match(/^(.+?)\s*\[\s*(?:"([\s\S]*)"|'([\s\S]*)'|([^\]]+))\s*\]$/);
    if (am) {
      var key = unquote(am[1].trim());
      var labelRaw = am[2] != null ? am[2] : (am[3] != null ? am[3] : am[4]);
      var label = cleanLabel(labelRaw);
      return { key: key, text: label || key, classes: classes };
    }
    return { key: s, text: s, classes: classes };
  }

  function parseErField(line) {
    var s = String(line || '').trim();
    if (!s) return null;
    var comment = '';
    var cm = s.match(/\s+"([^"]*)"\s*$/);
    if (cm) {
      comment = cm[1];
      s = s.slice(0, cm.index).trim();
    }
    var tokens = s.split(/\s+/);
    var type = tokens.shift() || 'string';
    var optional = false;
    if (type.charAt(type.length - 1) === '?') { optional = true; type = type.slice(0, -1); }
    var name = tokens.shift() || '';
    if (name.charAt(name.length - 1) === '?' && !optional) {
      optional = true;
      name = name.slice(0, -1);
    }
    var keys = [];
    tokens.join(' ').split(/[,\s]+/).forEach(function (k) {
      k = k.trim().toUpperCase();
      if (!k) return;
      if (k === '*' || k === 'PK') k = 'PK';
      if ((k === 'PK' || k === 'FK' || k === 'UK') && keys.indexOf(k) < 0) keys.push(k);
    });
    return { type: type, name: name, keys: keys, comment: comment, optional: optional };
  }

  function parseERDiagram(text) {
    var entities = [];
    var entityMap = new Map();
    var groups = [];
    var groupIds = new Set();
    var stack = [];
    var edges = [];
    var direction = '';
    var classDefs = {};
    var defStyles = {};
    var clicks = {};
    var assignClasses = {};

    function addClass(id, cn) {
      if (!assignClasses[id]) assignClasses[id] = [];
      if (assignClasses[id].indexOf(cn) < 0) assignClasses[id].push(cn);
    }
    function resolveEntity(tokInfo) {
      var def = entityMap.get(tokInfo.key) || entityMap.get(tokInfo.text);
      if (!def) {
        def = {
          key: tokInfo.key,
          text: tokInfo.text || tokInfo.key,
          classes: [],
          fields: [],
          containerId: stack.length ? stack[stack.length - 1].id : null
        };
        entities.push(def);
        entityMap.set(tokInfo.key, def);
        if (def.text) entityMap.set(def.text, def);
      } else {
        if (tokInfo.key) entityMap.set(tokInfo.key, def);
        if (tokInfo.text) entityMap.set(tokInfo.text, def);
        if (tokInfo.text && def.text === def.key) def.text = tokInfo.text;
      }
      tokInfo.classes.forEach(function (cn) {
        if (def.classes.indexOf(cn) < 0) def.classes.push(cn);
      });
      return def;
    }

    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^erDiagram\b/i.test(line)) continue;
      var dirM = line.match(/^direction\s+(TB|TD|BT|RL|LR)\s*$/i);
      if (dirM) { direction = dirM[1].toUpperCase(); continue; }
      if (/^(accTitle|accDescr|title)\b/i.test(line)) continue;

      var sgMatch = line.match(/^subgraph\s+([\s\S]+)$/i);
      if (sgMatch) {
        var raw = sgMatch[1].trim();
        var gid = null, title = '';
        var wb = raw.match(/^([^\s\[\]]+)\s*\[([\s\S]*)\]\s*$/);
        if (wb) { gid = wb[1]; title = cleanLabel(wb[2]); }
        else {
          var qm = raw.match(/^"([\s\S]*)"$/);
          if (qm) { gid = 'SG' + (groups.length + 1); title = qm[1]; }
          else if (/^[A-Za-z0-9_\u4e00-\u9fa5\-]+$/.test(raw)) { gid = raw; title = raw; }
          else { gid = 'SG' + (groups.length + 1); title = cleanLabel(raw); }
        }
        var g = { id: gid, title: title, dir: '', parentId: stack.length ? stack[stack.length - 1].id : null };
        groups.push(g);
        groupIds.add(gid);
        stack.push(g);
        continue;
      }
      if (/^end\s*$/i.test(line)) {
        if (stack.length) stack.pop();
        continue;
      }
      var cd = line.match(/^classDef\s+([^\s]+)\s+([\s\S]+)$/i);
      if (cd) {
        var cst = parseStyleCss(cd[2]);
        if (cst) classDefs[cd[1]] = cst;
        continue;
      }
      var ccs = line.match(/^cssClass\s+"([^"]+)"\s+([^\s]+)/i);
      if (ccs) {
        ccs[1].split(',').forEach(function (nid) { nid = nid.trim(); if (nid) addClass(nid, ccs[2]); });
        continue;
      }
      var cs = line.match(/^class\s+(.+?)\s+([^\s]+)$/i);
      if (cs) {
        splitTopLevel(cs[1], ',').forEach(function (namePart) {
          namePart.split(/\s+/).forEach(function (nid) { if (nid) addClass(nid, cs[2]); });
        });
        continue;
      }
      var stM = line.match(/^style\s+([^\s]+)\s+([\s\S]+)$/i);
      if (stM) {
        var sst = parseStyleCss(stM[2]);
        if (sst) defStyles[stM[1]] = mergeStyle(defStyles[stM[1]] || {}, sst);
        continue;
      }
      var clk = line.match(/^click\s+([^\s]+)\s+([\s\S]+)$/i);
      if (clk) { clicks[clk[1]] = parseClickRest(clk[2]); continue; }

      // 实体块：NAME { ... }
      var blockHead = line.match(/^([\s\S]+?)\s*\{\s*$/);
      if (blockHead) {
        var def = resolveEntity(parseErToken(blockHead[1]));
        var j = i + 1;
        for (; j < lines.length; j++) {
          var fl = lines[j].trim();
          if (/^\}\s*$/.test(fl)) break;
          if (!fl) continue;
          if (/^%%/.test(fl)) continue;
          var field = parseErField(fl);
          if (field) def.fields.push(field);
        }
        i = j;
        continue;
      }

      // 关系行
      var relMatch = (function () {
        var colon = findOutsideQuote(line, ':');
        var label = '';
        var body = line;
        if (colon >= 0) {
          label = cleanLabel(line.slice(colon + 1));
          body = line.slice(0, colon).trim();
        }
        var re = /^([\s\S]+?)\s+((?:\|\||\|o|o\||\}\||\|\{|\}o|o\{)(?:--|\.\.)(?:\|\||\|o|o\||\}\||\|\{|\}o|o\{))\s+([\s\S]+)$/;
        var m = re.exec(body);
        if (!m) return null;
        var core = m[2];
        var dm = core.match(/^([\s\S]+?)(--|\.\.)([\s\S]+)$/);
        if (!dm) return null;
        var leftTok = parseErToken(m[1]);
        var rightTok = parseErToken(m[3]);
        var leftDef = resolveEntity(leftTok);
        var rightDef = resolveEntity(rightTok);
        return {
          from: leftDef.key,
          to: rightDef.key,
          leftCard: dm[1],
          rightCard: dm[3],
          dashed: dm[2] === '..',
          label: label
        };
      })();
      if (relMatch) {
        edges.push({
          from: relMatch.from,
          to: relMatch.to,
          leftCard: relMatch.leftCard,
          rightCard: relMatch.rightCard,
          markerStart: ER_CARD_TO_MARKER[relMatch.leftCard] || 'er-one',
          markerEnd: ER_CARD_TO_MARKER[relMatch.rightCard] || 'er-one',
          dashed: relMatch.dashed,
          identifying: !relMatch.dashed,
          text: relMatch.label
        });
        continue;
      }

      // 其它独立实体声明
      if (!groupIds.has(line) && !/\s/.test(line)) {
        resolveEntity(parseErToken(line));
        continue;
      }
      if (/^[\s\S]+$/.test(line)) {
        // 带引号或带别名的独立实体声明
        var tok = parseErToken(line);
        if (tok && tok.key && !groupIds.has(tok.key) && line.indexOf('>') < 0) {
          resolveEntity(tok);
        }
      }
    }

    // 应用 class 分配到实体
    Object.keys(assignClasses).forEach(function (id) {
      var def = entityMap.get(id) || entityMap.get(unquote(id));
      if (!def) return;
      assignClasses[id].forEach(function (cn) {
        if (def.classes.indexOf(cn) < 0) def.classes.push(cn);
      });
    });
    if (!entities.length && !groups.length) {
      throw error(I18n.t('未在代码中识别到实体或关系，请检查 erDiagram 语法。'));
    }
    return {
      entities: entities, entityMap: entityMap, groups: groups, edges: edges,
      direction: direction, classDefs: classDefs, defStyles: defStyles, clicks: clicks
    };
  }

  function buildErChartState(parsed) {
    var chart = global.Charts.er;
    var st = { direction: parsed.direction || 'LR', nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    var groupNodeMap = new Map();
    var entityNodeMap = new Map();

    parsed.groups.forEach(function (g) {
      var cfg = chart.nodeKinds.group;
      var n = {
        id: U.uid('n'), kind: 'group', x: 100, y: 100,
        w: cfg.w, h: cfg.h, text: g.title || '分组', containerId: null
      };
      if (g.parentId && groupNodeMap.has(g.parentId)) n.containerId = groupNodeMap.get(g.parentId).id;
      st.nodes.push(n);
      groupNodeMap.set(g.id, n);
    });

    parsed.entities.forEach(function (def) {
      var cfg = chart.nodeKinds.entity;
      var n = {
        id: U.uid('n'), kind: 'entity', x: 300, y: 300,
        w: cfg.w, h: cfg.h, text: def.text || def.key, containerId: null,
        fields: (def.fields || []).map(function (f) {
          return {
            type: f.type || 'string', name: f.name || '',
            keys: (f.keys || []).slice(), comment: f.comment || '',
            optional: !!f.optional
          };
        })
      };
      if (def.containerId && groupNodeMap.has(def.containerId)) n.containerId = groupNodeMap.get(def.containerId).id;
      var css = {};
      if (parsed.classDefs.default) mergeStyle(css, parsed.classDefs.default);
      (def.classes || []).forEach(function (cn) {
        if (parsed.classDefs[cn]) mergeStyle(css, parsed.classDefs[cn]);
      });
      if (parsed.defStyles[def.key]) mergeStyle(css, parsed.defStyles[def.key]);
      if (parsed.defStyles[def.text]) mergeStyle(css, parsed.defStyles[def.text]);
      if (Object.keys(css).length) n.style = css;
      var link = parsed.clicks[def.key] || parsed.clicks[def.text];
      if (link && link.url) n.link = link;
      global.Render.fitNode(n, cfg);
      st.nodes.push(n);
      entityNodeMap.set(def.key, n);
      if (def.text) entityNodeMap.set(def.text, n);
    });

    parsed.edges.forEach(function (e) {
      var a = entityNodeMap.get(e.from);
      var b = entityNodeMap.get(e.to);
      if (!a || !b) return;
      var edge = {
        id: U.uid('e'),
        from: a.id,
        to: b.id,
        kind: 'relation',
        text: e.text || '',
        cardLeft: e.leftCard,
        cardRight: e.rightCard,
        markerStart: e.markerStart,
        markerEnd: e.markerEnd,
        dashed: e.dashed,
        identifying: e.identifying
      };
      st.edges.push(edge);
    });

    if (typeof chart.autoLayout === 'function') chart.autoLayout(st);
    return st;
  }

  /* ---------------- classDiagram ---------------- */

  var CLASS_ARROW_ATTRS = {
    '<|--': { markerStart: 'triangle', markerEnd: 'none', dashed: false },
    '--|>': { markerStart: 'none', markerEnd: 'triangle', dashed: false },
    '<|..': { markerStart: 'triangle', markerEnd: 'none', dashed: true },
    '..|>': { markerStart: 'none', markerEnd: 'triangle', dashed: true },
    '<|--|>': { markerStart: 'triangle', markerEnd: 'triangle', dashed: false },
    '<|..|>': { markerStart: 'triangle', markerEnd: 'triangle', dashed: true },
    '*--': { markerStart: 'diamond', markerEnd: 'none', dashed: false },
    '--*': { markerStart: 'none', markerEnd: 'diamond', dashed: false },
    'o--': { markerStart: 'diamond-hollow', markerEnd: 'none', dashed: false },
    '--o': { markerStart: 'none', markerEnd: 'diamond-hollow', dashed: false },
    '-->': { markerStart: 'none', markerEnd: 'arrow-open', dashed: false },
    '<--': { markerStart: 'arrow-open', markerEnd: 'none', dashed: false },
    '<-->': { markerStart: 'arrow-open', markerEnd: 'arrow-open', dashed: false },
    '--': { markerStart: 'none', markerEnd: 'none', dashed: false },
    '..>': { markerStart: 'none', markerEnd: 'arrow-open', dashed: true },
    '<..': { markerStart: 'arrow-open', markerEnd: 'none', dashed: true },
    '..': { markerStart: 'none', markerEnd: 'none', dashed: true },
    '()--': { markerStart: 'circle', markerEnd: 'none', dashed: false },
    '--()': { markerStart: 'none', markerEnd: 'circle', dashed: false }
  };

  var CLASS_ARROW_TOKENS = Object.keys(CLASS_ARROW_ATTRS).sort(function (a, b) { return b.length - a.length; });

  function findClassArrow(line) {
    var s = String(line || '');
    for (var i = 0; i < CLASS_ARROW_TOKENS.length; i++) {
      var tok = CLASS_ARROW_TOKENS[i];
      var idx = s.indexOf(' ' + tok + ' ');
      if (idx >= 0) return { index: idx + 1, token: tok };
    }
    for (var j = 0; j < CLASS_ARROW_TOKENS.length; j++) {
      var tok2 = CLASS_ARROW_TOKENS[j];
      var idx2 = s.indexOf(tok2);
      if (idx2 > 0) return { index: idx2, token: tok2 };
    }
    return null;
  }

  function parseClassDiagram(text) {
    var defs = new Map();
    var order = [];
    var aliasMap = new Map();
    var edges = [];
    var notes = [];
    var nsStack = [];
    var direction = 'LR';
    var classDefs = {};
    var defStyles = {};
    var clicks = {};
    var assignClasses = {};

    function addClass(id, cn) {
      if (!assignClasses[id]) assignClasses[id] = [];
      if (assignClasses[id].indexOf(cn) < 0) assignClasses[id].push(cn);
    }
    function stripInlineClass(raw) {
      var classes = [];
      var s = String(raw == null ? '' : raw).trim();
      var m;
      while ((m = s.match(/:::([A-Za-z0-9_-]+)\s*$/))) {
        classes.unshift(m[1]);
        s = s.slice(0, m.index).trim();
      }
      return { text: s, classes: classes };
    }
    function cleanClassToken(raw) {
      var s = String(raw == null ? '' : raw).trim();
      if (/^`[\s\S]*`$/.test(s) || /^"[\s\S]*"$/.test(s) || /^'[\s\S]*'$/.test(s)) s = s.slice(1, -1);
      return s.trim();
    }
    function ensureClassDef(key, label, classes) {
      key = cleanClassToken(key);
      if (!key) return null;
      var def = defs.get(key);
      if (!def) {
        def = defs.get(aliasMap.get(key));
      }
      if (!def) {
        def = {
          key: key,
          kind: 'class',
          text: label || key,
          annotation: '',
          attributes: [],
          methods: [],
          generics: '',
          aliases: [],
          classes: [],
          containerId: nsStack.length ? nsStack[nsStack.length - 1].defKey : null
        };
        defs.set(key, def);
        order.push(def);
        aliasMap.set(key, key);
        if (def.text) aliasMap.set(def.text, key);
      } else {
        if (label) {
          def.text = label;
          aliasMap.set(label, def.key);
        }
      }
      (classes || []).forEach(function (cn) {
        if (def.classes.indexOf(cn) < 0) def.classes.push(cn);
      });
      return def;
    }
    function lookupClass(token) {
      var key = cleanClassToken(token);
      if (!key) return null;
      var def = defs.get(key);
      if (def) return def;
      var mapped = aliasMap.get(key);
      if (mapped && defs.get(mapped)) return defs.get(mapped);
      return ensureClassDef(key, key, []);
    }
    function ensureNamespace(path) {
      var parts = String(path || '').split('.').map(function (p) { return p.trim(); }).filter(Boolean);
      var parentDef = null;
      var full = '';
      var last = null;
      parts.forEach(function (seg, i) {
        full = i === 0 ? seg : full + '.' + seg;
        var nsKey = 'ns:' + full;
        var def = defs.get(nsKey);
        if (!def) {
          def = {
            key: nsKey,
            kind: 'namespace',
            text: seg,
            containerId: parentDef ? parentDef.key : (nsStack.length && i === 0 ? nsStack[nsStack.length - 1].defKey : null),
            classes: [],
            aliasKey: full
          };
          defs.set(nsKey, def);
          order.push(def);
        }
        parentDef = def;
        last = def;
      });
      return last;
    }
    function ensureNoteDef(text, noteFor) {
      var def = {
        key: U.uid('note'),
        kind: 'note',
        text: cleanLabel(text || ''),
        noteFor: noteFor || null,
        classes: [],
        containerId: nsStack.length ? nsStack[nsStack.length - 1].defKey : null
      };
      defs.set(def.key, def);
      order.push(def);
      notes.push(def);
      return def;
    }

    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^classDiagram\b/i.test(line)) continue;
      var dirM = line.match(/^direction\s+(TB|TD|BT|RL|LR)\s*$/i);
      if (dirM) { direction = dirM[1].toUpperCase(); continue; }
      if (/^(accTitle|accDescr|title)\b/i.test(line)) continue;

      var nsOpen = line.match(/^namespace\s+([^\s{]+)\s*\{\s*$/i);
      if (nsOpen) {
        var path = unquote(nsOpen[1]);
        if (nsStack.length) {
          var parentPath = nsStack[nsStack.length - 1].path;
          if (path.indexOf(parentPath + '.') !== 0 && path !== parentPath) path = parentPath + '.' + path;
        }
        var nsDef = ensureNamespace(path);
        nsStack.push({ path: path, defKey: nsDef ? nsDef.key : null });
        continue;
      }
      if (/^\}\s*$/.test(line)) {
        if (nsStack.length) nsStack.pop();
        continue;
      }

      // 样式与点击
      var cd = line.match(/^classDef\s+([^\s]+)\s+([\s\S]+)$/i);
      if (cd) {
        var cst = parseStyleCss(cd[2]);
        if (cst) classDefs[cd[1]] = cst;
        continue;
      }
      var ccs = line.match(/^cssClass\s+([\s\S]+?)\s+([^\s]+)\s*$/i);
      if (ccs) {
        var targets = ccs[1].trim();
        if ((targets.charAt(0) === '"' && targets.charAt(targets.length - 1) === '"') ||
          (targets.charAt(0) === "'" && targets.charAt(targets.length - 1) === "'")) {
          targets = targets.slice(1, -1);
        }
        targets.split(/[,\s]+/).forEach(function (nid) { if (nid) addClass(nid, ccs[2]); });
        continue;
      }
      var stM = line.match(/^style\s+([^\s]+)\s+([\s\S]+)$/i);
      if (stM) {
        var sst = parseStyleCss(stM[2]);
        if (sst) defStyles[stM[1]] = mergeStyle(defStyles[stM[1]] || {}, sst);
        continue;
      }
      var clickM = line.match(/^(?:click|link)\s+([^\s]+)\s+([\s\S]+)$/i);
      if (clickM) {
        clicks[clickM[1]] = parseClickRest(clickM[2]);
        continue;
      }
      if (/^callback\b/i.test(line)) continue;

      // 注释
      var noteForM = line.match(/^note\s+for\s+([^\s]+)(?:\s+"([\s\S]*)")?\s*$/i);
      if (noteForM) {
        var nfText = noteForM[2];
        if (nfText == null) {
          var collectedN = [];
          var nj = i + 1;
          for (; nj < lines.length; nj++) {
            var nl = lines[nj].trim();
            if (/^end\s+note$/i.test(nl)) break;
            collectedN.push(lines[nj].trim());
          }
          nfText = collectedN.join('\n');
          i = nj;
        }
        ensureNoteDef(nfText, cleanClassToken(noteForM[1]));
        continue;
      }
      var noteSoloM = line.match(/^note\s+"([\s\S]*)"\s*$/i);
      if (noteSoloM) {
        ensureNoteDef(noteSoloM[1], null);
        continue;
      }
      if (/^note\s+"[\s\S]*$/.test(line)) {
        var collectedS = [line.replace(/^note\s+"/i, '')];
        var sj = i + 1;
        for (; sj < lines.length; sj++) {
          var sl = lines[sj].trim();
          if (/"\s*$/.test(sl)) {
            collectedS.push(sl.replace(/"\s*$/, ''));
            i = sj;
            break;
          }
          collectedS.push(lines[sj]);
        }
        ensureNoteDef(collectedS.join('\n'), null);
        continue;
      }
      if (/^note\b/i.test(line)) continue;

      // 独立的注解语法：<<interface>> ClassName
      var annM = line.match(/^<<\s*([^>]+?)\s*>>\s+([^\s]+)\s*$/);
      if (annM) {
        var adef = ensureClassDef(annM[2], null, []);
        if (adef) adef.annotation = annM[1].replace(/[«»]/g, '').trim();
        continue;
      }

      // 类声明及成员块
      var classM = line.match(/^class\s+([\s\S]+)$/i);
      if (classM) {
        var rest = classM[1].trim();
        var open = /\{\s*$/.test(rest);
        if (open) rest = rest.replace(/\{\s*$/, '').trim();
        var stripped = stripInlineClass(rest);
        rest = stripped.text;
        var generics = '';
        var label = null;
        var declM = rest.match(/^([\s\S]+?)(?:~([^~]+)~)?(?:\s*\[\s*(?:"([\s\S]*)"|'([\s\S]*)'|([^\]]+))\s*\])?\s*$/);
        var id;
        if (declM) {
          id = cleanClassToken(declM[1]);
          if (declM[2]) generics = declM[2];
          if (declM[3] != null || declM[4] != null || declM[5] != null) {
            label = cleanLabel(declM[3] != null ? declM[3] : (declM[4] != null ? declM[4] : declM[5]));
          }
        } else {
          id = cleanClassToken(rest);
        }
        var cdef = ensureClassDef(id, label, stripped.classes);
        if (cdef) {
          if (generics) cdef.generics = generics;
          if (open) {
            var j2 = i + 1;
            for (; j2 < lines.length; j2++) {
              var ml = lines[j2].trim();
              if (/^\}\s*$/.test(ml)) break;
              if (!ml) continue;
              var annLine = ml.match(/^<<\s*(.*?)\s*>>$/);
              if (annLine) {
                cdef.annotation = annLine[1].replace(/[«»]/g, '').trim();
                continue;
              }
              if (ml.indexOf('(') >= 0) cdef.methods.push(ml);
              else cdef.attributes.push(ml);
            }
            i = j2;
          }
        }
        continue;
      }

      // 关系
      var arrow = findClassArrow(line);
      if (arrow) {
        var attrs = CLASS_ARROW_ATTRS[arrow.token] || { markerStart: 'none', markerEnd: 'none', dashed: false };
        var leftPart = line.slice(0, arrow.index).trim();
        var rightPart = line.slice(arrow.index + arrow.token.length).trim();
        var labelTxt = '';
        var ci = findOutsideQuote(rightPart, ':');
        if (ci >= 0) {
          labelTxt = cleanLabel(rightPart.slice(ci + 1));
          rightPart = rightPart.slice(0, ci).trim();
        }
        var multStart = '';
        var multEnd = '';
        var leftEnt = leftPart;
        var lm2 = leftPart.match(/^([\s\S]+?)\s+(?:"([^"]*)"|'([^']*)')\s*$/);
        if (lm2) {
          leftEnt = lm2[1].trim();
          multStart = lm2[2] != null ? lm2[2] : lm2[3];
        }
        var rightEnt = rightPart;
        var rm2 = rightPart.match(/^(?:"([^"]*)"|'([^']*)')\s+([\s\S]+)$/);
        if (rm2) {
          multEnd = rm2[1] != null ? rm2[1] : rm2[2];
          rightEnt = rm2[3].trim();
        }
        var leftStripped = stripInlineClass(leftEnt);
        var rightStripped = stripInlineClass(rightEnt);
        var fromDef = lookupClass(leftStripped.text);
        var toDef = lookupClass(rightStripped.text);
        if (fromDef && toDef) {
          leftStripped.classes.forEach(function (cn) { addClass(fromDef.key, cn); });
          rightStripped.classes.forEach(function (cn) { addClass(toDef.key, cn); });
          edges.push({
            fromKey: fromDef.key,
            toKey: toDef.key,
            markerStart: attrs.markerStart,
            markerEnd: attrs.markerEnd,
            dashed: attrs.dashed,
            multStart: multStart,
            multEnd: multEnd,
            text: labelTxt
          });
        }
        continue;
      }
    }

    // 应用 class 分配到类定义
    Object.keys(assignClasses).forEach(function (id) {
      var def = defs.get(id) || defs.get(aliasMap.get(id));
      if (!def) return;
      assignClasses[id].forEach(function (cn) {
        if (def.classes.indexOf(cn) < 0) def.classes.push(cn);
      });
    });
    if (!order.length) {
      throw error(I18n.t('未在代码中识别到类或命名空间，请检查 classDiagram 语法。'));
    }
    // 解析 note 的目标
    notes.forEach(function (n) {
      if (!n.noteFor) return;
      var target = defs.get(n.noteFor) || defs.get(aliasMap.get(n.noteFor));
      if (target) n.noteForKey = target.key;
      else n.noteForKey = null;
    });
    return {
      defs: defs, order: order, edges: edges, direction: direction,
      classDefs: classDefs, defStyles: defStyles, clicks: clicks
    };
  }

  function buildClassChartState(parsed) {
    var chart = global.Charts['class'];
    var st = { direction: parsed.direction || 'LR', nodes: [], edges: [], view: { x: 0, y: 0, k: 1 } };
    var nodeMap = new Map();
    parsed.order.forEach(function (def) {
      if (def.kind === 'namespace') {
        var ncfg = chart.nodeKinds.namespace;
        var nn = {
          id: U.uid('n'), kind: 'namespace', x: 300, y: 280,
          w: ncfg.w, h: ncfg.h, text: def.text || '命名空间', containerId: null
        };
        st.nodes.push(nn);
        nodeMap.set(def.key, nn);
        return;
      }
      if (def.kind === 'note') {
        var ncfg2 = chart.nodeKinds.note;
        var noteNode = {
          id: U.uid('n'), kind: 'note', x: 700, y: 420,
          w: ncfg2.w, h: ncfg2.h, text: def.text || '备注', containerId: null
        };
        var ncss = {};
        if (parsed.classDefs.default) mergeStyle(ncss, parsed.classDefs.default);
        if (parsed.defStyles[def.key]) mergeStyle(ncss, parsed.defStyles[def.key]);
        if (Object.keys(ncss).length) noteNode.style = ncss;
        global.Render.fitNode(noteNode, ncfg2);
        st.nodes.push(noteNode);
        nodeMap.set(def.key, noteNode);
        return;
      }
      var cfg = chart.nodeKinds['class'];
      var n = {
        id: U.uid('n'), kind: 'class', x: 300, y: 300,
        w: cfg.w, h: cfg.h, text: def.text || def.key, containerId: null,
        annotation: def.annotation || '',
        attributes: (def.attributes || []).slice(),
        methods: (def.methods || []).slice()
      };
      if (def.generics) n.generics = def.generics;
      var css = {};
      if (parsed.classDefs.default) mergeStyle(css, parsed.classDefs.default);
      (def.classes || []).forEach(function (cn) {
        if (parsed.classDefs[cn]) mergeStyle(css, parsed.classDefs[cn]);
      });
      if (parsed.defStyles[def.key]) mergeStyle(css, parsed.defStyles[def.key]);
      if (parsed.defStyles[def.text]) mergeStyle(css, parsed.defStyles[def.text]);
      if (Object.keys(css).length) n.style = css;
      var link = parsed.clicks[def.key] || parsed.clicks[def.text];
      if (link && link.url) n.link = link;
      global.Render.fitNode(n, cfg);
      st.nodes.push(n);
      nodeMap.set(def.key, n);
      if (def.text) nodeMap.set(def.text, n);
    });
    // 容器归属与备注目标
    parsed.order.forEach(function (def) {
      var n = nodeMap.get(def.key);
      if (!n) return;
      if (def.containerId) {
        var parent = nodeMap.get(def.containerId);
        if (parent && parent.kind === 'namespace') n.containerId = parent.id;
      }
      if (def.kind === 'note') {
        var targetKey = def.noteForKey;
        var targetNode = targetKey ? nodeMap.get(targetKey) : null;
        if (targetNode && targetNode.kind === 'class') n.noteFor = targetNode.id;
      }
    });
    parsed.edges.forEach(function (e) {
      var a = nodeMap.get(e.fromKey);
      var b = nodeMap.get(e.toKey);
      if (!a || !b) return;
      var edge = {
        id: U.uid('e'),
        from: a.id,
        to: b.id,
        kind: 'relation',
        text: e.text || '',
        markerStart: e.markerStart || 'none',
        markerEnd: e.markerEnd || 'none',
        dashed: !!e.dashed
      };
      if (e.multStart) edge.multStart = e.multStart;
      if (e.multEnd) edge.multEnd = e.multEnd;
      st.edges.push(edge);
    });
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

  function detectType(raw) {
    var text = preprocess(raw);
    if (!text) return null;
    var first = firstKeyword(text);
    var kw = first.replace(/[{:].*$/, '');
    if (/^sequenceDiagram$/i.test(kw)) return 'sequence';
    if (/^stateDiagram(-v2)?$/i.test(kw)) return 'state';
    if (/^erDiagram$/i.test(kw)) return 'er';
    if (/^classDiagram$/i.test(kw)) return 'class';
    if (/^(flowchart|graph)$/i.test(kw)) return 'flowchart';
    return null;
  }

  function flowTargetType(text) {
    try {
      var parsed = parseFlowchartFull(text);
      var detected = classify(parsed.defs);
      if (detected === 'dfd') return 'dfd';
      if (detected === 'usecase') return 'usecase';
      return 'flowchart';
    } catch (e) {
      return 'flowchart';
    }
  }

  function fromText(expectedType, raw) {
    var text = preprocess(raw);
    if (!text) throw error(I18n.t('代码为空，请先粘贴 Mermaid 代码块。'));

    var keyword = firstKeyword(text).replace(/[{:].*$/, '');
    var first = firstKeyword(text);

    if (UNSUPPORTED.test(first)) {
      throw error(I18n.t('暂不支持「%s」类型的 Mermaid 图表。\n当前工具支持：层次图、用例图、时序图（sequenceDiagram）、数据流图、框架图、流程图（flowchart）、状态机（stateDiagram-v2）、实体关系图（erDiagram）、类图（classDiagram）。', first));
    }

    var isSequence = /^sequenceDiagram$/i.test(keyword);
    var isFlow = /^(flowchart|graph)$/i.test(keyword);
    var isState = /^stateDiagram(-v2)?$/i.test(keyword);
    var isEr = /^erDiagram$/i.test(keyword);
    var isClass = /^classDiagram$/i.test(keyword);

    if (isSequence) {
      if (expectedType !== 'sequence') {
        throw error(I18n.t('识别到的是一张「时序图」，与当前选中的「%s」不匹配。\n可自动切换到「时序图」并导入。', I18n.t(TYPE_NAMES[expectedType] || expectedType)), 'sequence');
      }
      return parseSequence(text);
    }

    if (isState) {
      if (expectedType !== 'state') {
        throw error(I18n.t('识别到的是一张「状态机」（stateDiagram），与当前选中的「%s」不匹配。\n可自动切换到「状态机」并导入。', I18n.t(TYPE_NAMES[expectedType] || expectedType)), 'state');
      }
      return buildStateChartState(parseStateDiagram(text));
    }

    if (isEr) {
      if (expectedType !== 'er') {
        throw error(I18n.t('识别到的是一张「实体关系图」（erDiagram），与当前选中的「%s」不匹配。\n可自动切换到「实体关系图」并导入。', I18n.t(TYPE_NAMES[expectedType] || expectedType)), 'er');
      }
      return buildErChartState(parseERDiagram(text));
    }

    if (isClass) {
      if (expectedType !== 'class') {
        throw error(I18n.t('识别到的是一张「类图」（classDiagram），与当前选中的「%s」不匹配。\n可自动切换到「类图」并导入。', I18n.t(TYPE_NAMES[expectedType] || expectedType)), 'class');
      }
      return buildClassChartState(parseClassDiagram(text));
    }

    if (isFlow) {
      if (expectedType === 'flowchart') {
        return buildFlowchartState(parseFlowchartFull(text));
      }
      if (expectedType === 'sequence') {
        var target = flowTargetType(text);
        throw error(I18n.t('识别到的是一张流程图，与当前选中的「时序图」不匹配。\n可自动切换到对应图表标签并导入。'), target);
      }
      if (!TYPE_NAMES[expectedType] || ['hierarchy', 'usecase', 'dfd', 'framework'].indexOf(expectedType) < 0) {
        var target2 = flowTargetType(text);
        throw error(I18n.t('识别到的是一张流程图，与当前选中的「%s」不匹配。\n可自动切换到对应图表标签并导入。', I18n.t(TYPE_NAMES[expectedType] || expectedType)), target2);
      }
      var parsed = parseFlowchart(text);
      var detected = classify(parsed.defs);
      if (detected === 'usecase' && expectedType !== 'usecase') {
        throw error(I18n.t('识别到的是一张「用例图」（包含参与者 `(["…"])` 语法），与当前选中的「%s」不匹配。\n可自动切换到「用例图」并导入。', I18n.t(TYPE_NAMES[expectedType])), 'usecase');
      }
      if (detected === 'dfd' && expectedType !== 'dfd') {
        throw error(I18n.t('识别到的是一张「数据流图」（包含数据存储 `[("…")]` 语法），与当前选中的「%s」不匹配。\n可自动切换到「数据流图」并导入。', I18n.t(TYPE_NAMES[expectedType])), 'dfd');
      }
      if (detected === 'circle' && expectedType === 'hierarchy') {
        throw error(I18n.t('识别到的流程图中包含圆形节点，更像「数据流图 / 用例图」的语法，与当前选中的「层次图」不匹配。\n请先切换到对应图表标签，或改用矩形节点后重试。'), 'flowchart');
      }
      return buildFlowState(expectedType, parsed);
    }

    throw error(I18n.t('无法识别 Mermaid 图表类型。\n请以 `sequenceDiagram`、`stateDiagram-v2`、`erDiagram`、`classDiagram`、`flowchart TD` 或 `graph LR` 开头。'));
  }

  global.MermaidCodec = {
    toText: toText,
    fromText: fromText,
    wrap: wrap,
    detectType: detectType,
    typeName: function (type) { return TYPE_NAMES[type] || type; }
  };
})(window);
