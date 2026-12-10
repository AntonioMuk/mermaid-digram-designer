(function (global) {
  'use strict';

  var U = global.U;
  var HEADER_TOP = 56;
  var HEADER_H = 44;
  var HEADER_W = 158;
  var LIFELINE_TOP = 102;
  var LANE_W = 210;
  var MIN_LANE_GAP = 120;
  var GROUP_TYPES = ['loop', 'alt', 'par'];
  var GROUP_RX = 8;

  function participantById(st, id) {
    for (var i = 0; i < st.participants.length; i++) {
      if (st.participants[i].id === id) return st.participants[i];
    }
    return null;
  }

  function sortParticipants(st) {
    st.participants.sort(function (a, b) { return a.x - b.x; });
  }

  // 在指定参与者左侧（dir=-1）或右侧（dir=1）插入新参与者，保持既有间距不被压缩
  function addParticipantAt(id, dir, api) {
    var newId = U.uid('p');
    api.mutate(function (s) {
      var p = participantById(s, id);
      if (!p) return;
      var target = Math.max(60, p.x + dir * LANE_W);
      s.participants.forEach(function (q) {
        if (q.id === p.id) return;
        if (dir > 0 ? q.x >= target - 0.5 : q.x <= target + 0.5) {
          q.x = Math.max(40, q.x + dir * LANE_W);
        }
      });
      s.participants.push({ id: newId, name: global.I18n.defaultLabel('参与者', s.participants.length + 1), x: target });
      sortParticipants(s);
      refreshGroups(s);
    });
    api.select({ kind: 'participant', id: newId });
  }

  // 按视觉顺序与相邻参与者交换位置，保证一定产生位移
  function moveParticipant(id, dir, api) {
    api.mutate(function (s) {
      var p = participantById(s, id);
      if (!p) return;
      var list = s.participants.slice().sort(function (a, b) { return a.x - b.x; });
      var idx = list.indexOf(p);
      var other = list[idx + dir];
      if (!other) return;
      var px = p.x;
      p.x = other.x;
      other.x = px;
      if (Math.abs(p.x - other.x) < MIN_LANE_GAP) {
        other.x = p.x - dir * MIN_LANE_GAP;
      }
      sortParticipants(s);
      refreshGroups(s);
    });
  }

  function bottomExtra(st) {
    var extra = Number(st.bottomExtra);
    if (!isFinite(extra) || extra < 0) extra = 0;
    return extra;
  }

  function baseBottom(st) {
    var maxY = 0;
    (st.messages || []).forEach(function (m) {
      var h = m.from === m.to ? Math.max(18, m.h || 30) : 0;
      maxY = Math.max(maxY, m.y + h);
    });
    (st.groups || []).forEach(function (g) { maxY = Math.max(maxY, g.y2); });
    return Math.max(560, maxY + 120);
  }

  function contentBottom(st) {
    return baseBottom(st) + bottomExtra(st);
  }

  /* ---------------- group helpers ---------------- */

  function groupType(g) {
    var type = String(g.type || '').toLowerCase();
    if (GROUP_TYPES.indexOf(type) >= 0) return type;
    var m = /^\s*(loop|alt|par)\b/i.exec(String(g.text || ''));
    return m ? m[1].toLowerCase() : 'alt';
  }

  function groupTitle(g) {
    var text = String(g.text == null ? '' : g.text).trim();
    var m = /^\s*(loop|alt|par)\b\s*(.*)$/i.exec(text);
    if (m) return m[2] || '';
    if (GROUP_TYPES.indexOf(text.toLowerCase()) >= 0) return '';
    return text;
  }

  // 类型标签只显示关键词（loop / alt / par），方括号由外贴的胶囊边框表达
  function typeTag(g) {
    return groupType(g);
  }

  function blockLabel(text) {
    var value = String(text == null ? '' : text).trim();
    return '[' + (value || 'Undefined') + ']';
  }

  function dividerTitle(d) {
    return String(d.text == null ? '' : d.text).replace(/^\s*(else|and)\b\s*/i, '').trim();
  }

  function dividerLabel(d) {
    return '[' + (dividerTitle(d) || 'Undefined') + ']';
  }

  // 分块：分组一开始只有一个块（名称存于 g.text），每加一条分割线便在其下分出新块（名称存于 d.text）
  function blockInfo(st, id) {
    var groups = st.groups || [];
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g.id === id) return { group: g, divider: null, text: groupTitle(g) };
      var ds = g.dividers || [];
      for (var j = 0; j < ds.length; j++) {
        if (ds[j].id === id) return { group: g, divider: ds[j], text: dividerTitle(ds[j]) };
      }
    }
    return null;
  }

  function blockName(block) {
    if (!block) return '';
    return block.divider ? dividerTitle(block.divider) : groupTitle(block.group);
  }

  function addDivider(st, g, atY) {
    if (!g.dividers) g.dividers = [];
    // 默认落在右键时的鼠标高度，并限制在分组内部；未提供高度时退回最大空隙位置
    var y = isFinite(atY)
      ? U.clamp(Math.round(atY), g.y1 + 40, g.y2 - 16)
      : dividerSpot(st, g);
    // 分出的新块默认不命名，画布显示 [Undefined] 占位
    g.dividers.push({ id: U.uid('div'), y: y, text: '' });
  }

  function canDivide(g) {
    var type = groupType(g);
    return type === 'alt' || type === 'par';
  }

  function groupColors(pal, g) {
    var type = groupType(g);
    var colors = (pal.seqGroup || {})[type];
    return {
      fill: colors ? colors.fill : pal.groupFill,
      fillActive: colors ? colors.fillActive : pal.groupFillActive,
      stroke: colors ? colors.stroke : pal.groupStroke,
      text: colors ? colors.text : pal.groupText,
      tag: colors ? colors.tag : pal.accent
    };
  }

  function dividerY(g) {
    return (g.dividers || []).slice().sort(function (a, b) { return a.y - b.y; });
  }

  function dividerSpot(st, g) {
    var ys = groupMessages(st, g).map(function (m) { return m.y; }).sort(function (a, b) { return a - b; });
    var prev = g.y1 + 30;
    var best = null;
    var bestGap = 0;
    ys.concat([g.y2 - 24]).forEach(function (y) {
      var gap = y - prev;
      if (gap > bestGap) {
        bestGap = gap;
        best = prev;
      }
      prev = y;
    });
    if (best == null) best = (g.y1 + g.y2) / 2;
    return Math.round(U.clamp(best + 16, g.y1 + 40, g.y2 - 16));
  }

  // 只按 y 排序（现代 JS 的 sort 稳定），同一高度保持创建顺序，避免调整消息时顺序抖动
  function sortedMessages(st) {
    return (st.messages || []).slice().sort(function (a, b) {
      return a.y - b.y;
    });
  }

  // 同一生命线上的激活条不允许并列：重叠的执行按并集合并成一条，
  // 保证任意时刻每条生命线在视觉上只有一段激活，不做左右偏移
  function mergeBars(bars) {
    var byPid = new Map();
    bars.forEach(function (bar) {
      if (!byPid.has(bar.pid)) byPid.set(bar.pid, []);
      byPid.get(bar.pid).push(bar);
    });
    var out = [];
    byPid.forEach(function (list, pid) {
      list.sort(function (a, b) { return a.y1 - b.y1 || a.y2 - b.y2; });
      var current = null;
      list.forEach(function (bar) {
        if (!current) {
          current = { pid: pid, y1: bar.y1, y2: bar.y2 };
          return;
        }
        if (bar.y1 < current.y2 - 0.01) {
          current.y2 = Math.max(current.y2, bar.y2);
        } else {
          out.push(current);
          current = { pid: pid, y1: bar.y1, y2: bar.y2 };
        }
      });
      if (current) out.push(current);
    });
    return out;
  }

  // 激活条推导规则（与消息方向无关，只看 from / to）：
  //  - 实线消息＝同步调用：接收方开启一条执行；发送方若正在执行则挂起，暂不显示激活条；
  //  - 虚线消息＝返回：只关闭「由对方发起、正在发送方执行」的那条执行，再恢复调用方被挂起的执行；
  //  - 自指向消息：发送方空闲时开启一条覆盖自调用高度的执行，已有执行时视为嵌套，不额外画条；
  //  - 执行结束于返回消息处，未返回则延伸到内容底部；
  //  - 调用到达已在执行的生命线时按嵌套处理，不叠加第二条激活条；
  //  - 若因自调用/恢复仍出现时间重叠，按并集合并，绝不并列偏移。
  function activationBars(st) {
    var bottom = baseBottom(st) - 34;
    var list = sortedMessages(st);
    var open = new Map();      // pid -> [{ start, depth, opener, nested }]
    var waiting = new Map();   // pid -> [{ depth, opener, nested, callee }]
    var bars = [];

    function emit(pid, item, y) {
      if (item.nested) return;
      bars.push({ pid: pid, y1: item.start, y2: Math.max(y, item.start + 10), depth: item.depth });
    }

    function pushOpen(pid, item) {
      var stack = open.get(pid) || [];
      stack.push(item);
      open.set(pid, stack);
    }

    list.forEach(function (m) {
      // 自指向：空闲时画一条覆盖自调用高度的执行条，已有执行时并入其中
      if (m.from === m.to) {
        var selfStack = open.get(m.from) || [];
        if (!selfStack.length) {
          var h = Math.max(18, m.h || 30);
          bars.push({
            pid: m.from,
            y1: m.y,
            y2: Math.min(m.y + h, bottom),
            depth: 0
          });
        }
        return;
      }

      if (m.dashed) {
        var senderStack = open.get(m.from) || [];
        var top = senderStack[senderStack.length - 1];
        var matched = !!(top && top.opener && top.opener.from === m.to && top.opener.to === m.from);
        if (matched) {
          senderStack.pop();
          emit(m.from, top, m.y);
          // 仅当确实关闭了这次调用，才恢复被挂起的调用方，避免凭空生成激活条
          var wait = waiting.get(m.to) || [];
          for (var i = wait.length - 1; i >= 0; i--) {
            if (wait[i].callee !== m.from) continue;
            var resumed = wait.splice(i, 1)[0];
            pushOpen(m.to, {
              start: m.y,
              depth: resumed.depth,
              opener: resumed.opener,
              nested: resumed.nested
            });
            break;
          }
        }
        return;
      }

      // 发送方正在执行：挂起并关闭当前激活条，等返回时在同一高度恢复
      var outStack = open.get(m.from) || [];
      if (outStack.length) {
        var current = outStack.pop();
        var pend = waiting.get(m.from) || [];
        pend.push({
          depth: current.depth,
          opener: current.opener,
          nested: current.nested,
          callee: m.to
        });
        waiting.set(m.from, pend);
        emit(m.from, current, m.y);
      }

      // 接收方：空闲则开启执行，已有执行则按嵌套处理（不叠加激活条）
      var inStack = open.get(m.to) || [];
      pushOpen(m.to, {
        start: m.y,
        depth: inStack.length ? inStack[inStack.length - 1].depth + 1 : 0,
        opener: m,
        nested: inStack.length > 0
      });
    });

    open.forEach(function (stack, pid) {
      while (stack.length) {
        var item = stack.pop();
        emit(pid, item, bottom);
      }
    });

    return mergeBars(bars);
  }

  function render(st, sel, opts, layers) {
    opts = opts || {};
    var participants = st.participants || [];
    var messages = st.messages || [];
    var groups = st.groups || [];
    var bottom = contentBottom(st);
    var showActivation = opts.showActivation !== false;
    var hover = opts.hover;
    var editId = opts.editId;

    // groups
    var pal = U.palette();
    groups.slice().sort(function (a, b) { return a.y1 - b.y1; }).forEach(function (g) {
      var selected = !!(sel && sel.kind === 'group' && sel.id === g.id);
      var gType = groupType(g);
      var colors = groupColors(pal, g);
      var grp = U.svg('g', { 'data-hit': 'group', 'data-id': g.id, 'class': 'seq-group' });
      grp.appendChild(U.svg('rect', {
        x: g.x1, y: g.y1, width: Math.max(10, g.x2 - g.x1), height: Math.max(10, g.y2 - g.y1),
        rx: GROUP_RX,
        fill: selected ? colors.fillActive : colors.fill,
        stroke: selected ? colors.tag : colors.stroke,
        'stroke-width': selected ? 2 : 1.4,
        'stroke-dasharray': '8 6'
      }));
      layers.groups.appendChild(grp);

      // 左上角类型标签：紧贴分组框左上角，左上角与分组框同半径，仅左上、右下两角为圆角
      var tag = U.svg('g', { 'data-hit': 'group', 'data-id': g.id, 'class': 'seq-group-tag' });
      var tagWord = typeTag(g);
      var tagW = Math.round(U.measure(tagWord, 12, 700) + 16);
      var tagH = 18;
      var tx = g.x1;
      var ty = g.y1;
      var tagD = 'M' + (tx + GROUP_RX) + ',' + ty +
        ' H' + (tx + tagW) +
        ' V' + (ty + tagH - GROUP_RX) +
        ' Q' + (tx + tagW) + ',' + (ty + tagH) + ' ' + (tx + tagW - GROUP_RX) + ',' + (ty + tagH) +
        ' H' + tx +
        ' V' + (ty + GROUP_RX) +
        ' Q' + tx + ',' + ty + ' ' + (tx + GROUP_RX) + ',' + ty + ' Z';
      tag.appendChild(U.svg('path', {
        d: tagD,
        fill: colors.tag,
        'fill-opacity': 0.12,
        stroke: colors.tag,
        'stroke-width': selected ? 1.8 : 1.1
      }));
      var tagText = U.svg('text', {
        x: tx + tagW / 2,
        y: ty + 13,
        'font-size': 12,
        'font-weight': 700,
        'font-family': U.FONT,
        fill: colors.tag,
        'text-anchor': 'middle'
      });
      tagText.textContent = tagWord;
      tag.appendChild(tagText);
      layers.nodes.appendChild(tag);

      // 首块名称：分组内部上方居中，与其它分块名称一样是独立的文本块，无边框与填充
      var titleText = groupTitle(g);
      var title = U.svg('text', {
        x: (g.x1 + g.x2) / 2,
        y: g.y1 + 19,
        'font-size': 12.5,
        'font-weight': 600,
        'font-family': U.FONT,
        fill: colors.text,
        'text-anchor': 'middle',
        'data-hit': 'block',
        'data-id': g.id,
        'data-side': g.id,
        class: 'seq-block-title seq-group-title'
      });
      title.textContent = blockLabel(titleText);
      if (editId !== g.id) layers.nodes.appendChild(title);

      // 分割线：alt 与 par 支持，分块名称显示在分割线下方居中，无边框与填充
      if (canDivide(g)) {
        dividerY(g).forEach(function (d) {
          var dsel = !!(sel && sel.kind === 'divider' && sel.id === d.id);
          var lineY = U.clamp(d.y, g.y1 + 20, g.y2 - 12);
          var dg = U.svg('g', { 'data-hit': 'divider', 'data-id': d.id, 'data-side': g.id, 'class': 'seq-divider' });
          dg.appendChild(U.svg('line', {
            x1: g.x1 + 12,
            y1: lineY,
            x2: g.x2 - 12,
            y2: lineY,
            stroke: dsel ? colors.tag : colors.stroke,
            'stroke-width': dsel ? 2 : 1.2,
            'stroke-dasharray': '5 5'
          }));
          dg.appendChild(U.svg('line', {
            x1: g.x1 + 12,
            y1: lineY,
            x2: g.x2 - 12,
            y2: lineY,
            stroke: 'rgba(0,0,0,0)',
            'stroke-width': 16,
            'stroke-linecap': 'round'
          }));
          layers.groups.appendChild(dg);

          var dLabel = U.svg('text', {
            x: (g.x1 + g.x2) / 2,
            y: lineY + 18,
            'font-size': 12,
            'font-weight': 600,
            'font-family': U.FONT,
            fill: dsel ? colors.tag : colors.text,
            'text-anchor': 'middle',
            class: 'seq-block-title seq-divider-title'
          });
          dLabel.setAttribute('data-hit', 'block');
          dLabel.setAttribute('data-id', d.id);
          dLabel.setAttribute('data-side', g.id);
          dLabel.textContent = dividerLabel(d);
          if (editId !== d.id) layers.nodes.appendChild(dLabel);
        });
      }

      if (selected) {
        [['nw', g.x1, g.y1], ['ne', g.x2, g.y1], ['sw', g.x1, g.y2], ['se', g.x2, g.y2]].forEach(function (h) {
          var hg = U.svg('g', { 'data-hit': 'gresize', 'data-id': g.id, 'data-side': h[0], 'class': 'seq-grip' });
          hg.appendChild(U.svg('rect', {
            x: h[1] - 5,
            y: h[2] - 5,
            width: 10,
            height: 10,
            rx: 2,
            fill: pal.gripFill,
            stroke: colors.tag,
            'stroke-width': 1.5
          }));
          layers.nodes.appendChild(hg);
        });
      }
    });

    // lifelines + hit areas
    // 生命线画在分组矩形之上、激活条之下，保证激活条覆盖生命线（执行中）而不是被生命线切穿
    var lineLayer = layers.groups || layers.edges;
    participants.forEach(function (p) {
      lineLayer.appendChild(U.svg('line', {
        x1: p.x, y1: LIFELINE_TOP, x2: p.x, y2: bottom,
        stroke: pal.seqLifeline,
        'stroke-width': 1.4,
        'stroke-dasharray': '6 6',
        'pointer-events': 'none'
      }));
      var hit = U.svg('line', {
        'data-hit': 'lifeline',
        'data-id': p.id,
        x1: p.x, y1: LIFELINE_TOP, x2: p.x, y2: bottom,
        stroke: 'rgba(0,0,0,0)',
        'stroke-width': 22,
        'stroke-linecap': 'round'
      });
      layers.edges.appendChild(hit);
    });

    // 激活条：只属于生命线，与分组/分块无关（UML 中执行规格挂在 Lifeline 上）。
    // 因此按消息序列连续绘制，不在组边界或分割线处裁切，并画在 layer-activation（组填充之上、消息之下）。
    var bars = showActivation ? activationBars(st) : [];
    var barLayer = layers.activation || layers.edges;
    bars.forEach(function (bar) {
      var p = participantById(st, bar.pid);
      if (!p) return;
      var bx = p.x - 6 + (bar.dx || 0);
      barLayer.appendChild(U.svg('rect', {
        x: bx,
        y: bar.y1,
        width: 12,
        height: Math.max(10, bar.y2 - bar.y1),
        rx: 2,
        fill: pal.seqActivation,
        stroke: pal.seqActivationStroke,
        'stroke-width': 1,
        'pointer-events': 'none'
      }));
    });

    // messages
    sortedMessages(st).forEach(function (m) {
      var from = participantById(st, m.from);
      var to = participantById(st, m.to);
      if (!from || !to) return;
      var selected = !!(sel && sel.kind === 'message' && sel.id === m.id);
      var color = selected ? pal.accent : pal.seqMsg;
      var g = U.svg('g', { 'data-hit': 'message', 'data-id': m.id, 'class': 'seq-message' });
      var dash = m.dashed ? '6 5' : 'none';
      var labelX;
      var labelY;
      var labelAnchor = 'middle';
      var pathD;

      if (m.from === m.to) {
        var x = from.x;
        var hh = Math.max(18, m.h || 30);
        // 端点的水平落点：有激活条时贴在激活条右缘，否则直接贴合生命线
        var attachX = x;
        for (var bi = 0; bi < bars.length; bi++) {
          var bb = bars[bi];
          if (bb.pid === m.from && m.y >= bb.y1 - 1 && m.y <= bb.y2 + 1) {
            attachX = x + 6 + (bb.dx || 0);
            break;
          }
        }
        pathD = 'M' + attachX + ',' + m.y +
          ' H' + (attachX + 32) +
          ' Q' + (attachX + 40) + ',' + m.y + ' ' + (attachX + 40) + ',' + (m.y + 10) +
          ' V' + (m.y + hh - 10) +
          ' Q' + (attachX + 40) + ',' + (m.y + hh) + ' ' + (attachX + 32) + ',' + (m.y + hh) +
          ' H' + attachX;
        labelX = attachX + 52;
        labelY = m.y + hh / 2;
        labelAnchor = 'start';
      } else {
        pathD = 'M' + from.x + ',' + m.y + ' H' + to.x;
        labelX = (from.x + to.x) / 2;
        labelY = m.y - 12;
      }

      g.appendChild(U.svg('path', {
        d: pathD,
        fill: 'none',
        stroke: 'rgba(0,0,0,0)',
        'stroke-width': 16,
        'stroke-linecap': 'round'
      }));

      g.appendChild(U.svg('path', {
        d: pathD,
        fill: 'none',
        stroke: color,
        'stroke-width': selected ? 2.4 : 1.7,
        'stroke-dasharray': dash,
        'stroke-linecap': 'round',
        'pointer-events': 'none',
        'marker-end': 'url(#mk-arrow-seq)'
      }));

      var text = m.text || global.I18n.t('消息');
      var tw = U.measure(text, 12.5) + 14;
      var bgX = labelAnchor === 'start' ? labelX - 6 : labelX - tw / 2;
      if (editId !== m.id) {
        g.appendChild(U.svg('rect', {
          x: bgX,
          y: labelY - 11,
          width: tw,
          height: 19,
          rx: 4,
          fill: pal.seqLabelBg,
          'pointer-events': 'none'
        }));
        var t = U.svg('text', {
          x: labelX,
          y: labelY + 3.5,
          'font-size': 12.5,
          'font-family': U.FONT,
          fill: selected ? pal.accent : pal.seqMsg,
          'text-anchor': labelAnchor
        });
        t.textContent = text;
        g.appendChild(t);
      }

      if (m.from === m.to) {
        var hitH = Math.max(18, m.h || 30);
        var hitX2 = attachX + 40;
        [['top', m.y], ['bottom', m.y + hitH]].forEach(function (pair) {
          g.appendChild(U.svg('line', {
            'data-hit': 'selfmsg',
            'data-id': m.id,
            'data-side': pair[0],
            x1: from.x,
            y1: pair[1],
            x2: hitX2,
            y2: pair[1],
            stroke: 'rgba(0,0,0,0)',
            'stroke-width': 14,
            'stroke-linecap': 'round'
          }));
        });
      }

      layers.edges.appendChild(g);
    });

    // participant headers
    participants.forEach(function (p) {
      var selected = !!(sel && sel.kind === 'participant' && sel.id === p.id);
      var g = U.svg('g', {
        'data-hit': 'participant',
        'data-id': p.id,
        'class': 'seq-participant'
      });
      g.appendChild(U.svg('rect', {
        x: p.x - HEADER_W / 2,
        y: HEADER_TOP,
        width: HEADER_W,
        height: HEADER_H,
        rx: 9,
        fill: pal.seqHeaderFill,
        stroke: selected ? pal.accent : pal.seqHeaderStroke,
        'stroke-width': selected ? 2.2 : 1.5
      }));
      var lines = U.wrapText(p.name || '参与者', HEADER_W - 26, 14, 600);
      if (editId !== p.id) {
        U.drawTextLines(g, lines, p.x, HEADER_TOP + HEADER_H / 2, {
          size: 14,
          weight: 600,
          fill: pal.seqHeaderText
        });
      }
      layers.nodes.appendChild(g);
    });

    // 生命线延伸手柄：只需一条可拖动的线
    if (participants.length) {
      var xs = participants.map(function (p) { return p.x; });
      var minX = Math.min.apply(null, xs) - 46;
      var maxX = Math.max.apply(null, xs) + 46;
      var handleY = bottom;
      var hGroup = U.svg('g', {
        'data-hit': 'lifeline-resize',
        'data-id': 'bottom',
        'class': 'seq-lifeline-handle'
      });
      hGroup.appendChild(U.svg('line', {
        x1: minX,
        y1: handleY,
        x2: maxX,
        y2: handleY,
        stroke: pal.groupStroke,
        'stroke-width': 1.4,
        'stroke-dasharray': '6 5',
        opacity: 0.8,
        'pointer-events': 'none'
      }));
      hGroup.appendChild(U.svg('line', {
        x1: minX,
        y1: handleY,
        x2: maxX,
        y2: handleY,
        stroke: 'rgba(0,0,0,0)',
        'stroke-width': 18,
        'stroke-linecap': 'round'
      }));
      layers.overlay.appendChild(hGroup);
    }

    if (hover && hover.kind === 'participant') {
      var hp = participantById(st, hover.id);
      if (hp) {
        layers.overlay.appendChild(U.svg('line', {
          x1: hp.x, y1: LIFELINE_TOP, x2: hp.x, y2: bottom,
          stroke: pal.accent,
          'stroke-width': 2,
          'stroke-dasharray': '5 5',
          opacity: 0.55,
          'pointer-events': 'none'
        }));
        layers.overlay.appendChild(U.svg('rect', {
          x: hp.x - HEADER_W / 2 - 3,
          y: HEADER_TOP - 3,
          width: HEADER_W + 6,
          height: HEADER_H + 6,
          rx: 11,
          fill: pal.groupFillActive,
          stroke: pal.accent,
          'stroke-width': 1.6,
          'stroke-dasharray': '5 4',
          'pointer-events': 'none'
        }));
      }
    }
  }

  function nearestParticipant(st, x) {
    var best = null;
    var bestDist = Infinity;
    (st.participants || []).forEach(function (p) {
      var d = Math.abs(p.x - x);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    });
    return bestDist <= 65 ? best : null;
  }

  function normalizeRect(start, end) {
    return {
      x1: Math.min(start.x, end.x),
      y1: Math.min(start.y, end.y),
      x2: Math.max(start.x, end.x),
      y2: Math.max(start.y, end.y)
    };
  }

  function pointerDown(hit, world, e, api) {
    var st = api.state();
    var kind = hit ? hit.kind : null;

    if (!kind || kind === 'bg') {
      api.select(null);
      var start = world;
      var moved = false;
      api.startDrag({
        onMove: function (w) {
          if (!moved && Math.hypot(w.x - start.x, w.y - start.y) < 4) return;
          moved = true;
          var r = normalizeRect(start, w);
          api.setPreview({ type: 'rect', x: r.x1, y: r.y1, w: r.x2 - r.x1, h: r.y2 - r.y1 });
          api.render();
        },
        onUp: function (w) {
          api.setPreview(null);
          if (!moved) {
            api.render();
            return;
          }
          var r = normalizeRect(start, w);
          api.render();
          if (r.x2 - r.x1 < 70 || r.y2 - r.y1 < 50) return;
          createGroup(st, r, api);
        }
      });
      return true;
    }

    if (kind === 'block') {
      api.select({ kind: 'group', id: hit.side || hit.id });
      return true;
    }

    if (kind === 'participant') {
      var dragP = participantById(st, hit.id);
      if (!dragP) return true;
      api.select({ kind: 'participant', id: dragP.id });
      var pressX = world.x;
      var baseX = dragP.x;
      var movedP = false;
      api.startDrag({
        onMove: function (w) {
          var dx = w.x - pressX;
          if (!movedP && Math.abs(dx) < 3) return;
          if (!movedP) {
            movedP = true;
            api.pushUndo();
          }
          dragP.x = U.clamp(Math.round(U.snap(baseX + dx, 2)), 60, 6000);
          refreshGroups(st);
          api.render();
        },
        onUp: function () {
          if (movedP) {
            sortParticipants(st);
            refreshGroups(st);
            api.persist();
          }
          api.render();
        }
      });
      return true;
    }

    if (kind === 'lifeline-resize') {
      var startExtra = bottomExtra(st);
      var startPoint = world;
      var resizedLife = false;
      api.startDrag({
        onMove: function (w) {
          var dy = w.y - startPoint.y;
          if (!resizedLife && Math.abs(dy) < 3) return;
          if (!resizedLife) {
            resizedLife = true;
            api.pushUndo();
          }
          st.bottomExtra = U.clamp(Math.round(startExtra + dy), 0, 4000);
          api.render();
        },
        onUp: function () {
          if (resizedLife) api.persist();
          api.render();
        }
      });
      return true;
    }

    if (kind === 'lifeline') {
      var from = participantById(st, hit.id);
      if (!from) return true;
      var startY = U.clamp(world.y, LIFELINE_TOP + 26, contentBottom(st) - 40);
      var movedLine = false;
      api.startDrag({
        onMove: function (w) {
          if (!movedLine && Math.hypot(w.x - from.x, w.y - startY) < 5) return;
          movedLine = true;
          var target = nearestParticipant(st, w.x);
          api.setHover(target ? { kind: 'participant', id: target.id } : null);
          if (target && target.id === from.id) {
            api.setPreview({ type: 'self', x: from.x, y: startY, h: 30 });
          } else {
            api.setPreview({ type: 'line', x1: from.x, y1: startY, x2: w.x, y2: startY, arrow: true });
          }
          api.render();
        },
        onUp: function (w) {
          api.setPreview(null);
          api.setHover(null);
          var target = nearestParticipant(st, w.x);
          if (!movedLine || !target) {
            api.render();
            return;
          }
          var id = U.uid('msg');
          var isSelf = from.id === target.id;
          api.mutate(function (s) {
            s.messages.push({
              id: id,
              from: from.id,
              to: target.id,
              y: Math.round(U.snap(startY, 4)),
              text: global.I18n.t('消息'),
              dashed: false,
              h: isSelf ? 30 : undefined
            });
          });
          api.select({ kind: 'message', id: id });
        }
      });
      return true;
    }

    if (kind === 'message') {
      var message = st.messages.find(function (m) { return m.id === hit.id; });
      if (!message) return true;
      api.select({ kind: 'message', id: hit.id });
      var startWorld = world;
      var movedMsg = false;
      var ctrlMsg = !!(e && (e.ctrlKey || e.metaKey));
      var msgBaseY = message.y;
      var msgSpan = message.from === message.to ? Math.max(18, message.h || 30) : 0;
      var msgTail = ctrlMsg ? captureTail(st, msgBaseY + msgSpan, { skipMessage: message.id }) : null;
      api.startDrag({
        onMove: function (w) {
          if (!movedMsg && Math.abs(w.y - startWorld.y) < 4) return;
          if (!movedMsg) {
            movedMsg = true;
            api.pushUndo();
          }
          message.y = U.clamp(Math.round(U.snap(w.y, 4)), LIFELINE_TOP + 30, 6000);
          if (msgTail) applyTail(st, msgTail, message.y - msgBaseY);
          refreshGroups(st);
          api.render();
        },
        onUp: function () {
          if (movedMsg) api.persist();
          api.render();
        }
      });
      return true;
    }

    if (kind === 'selfmsg') {
      var selfMsg = st.messages.find(function (m) { return m.id === hit.id; });
      if (!selfMsg) return true;
      api.select({ kind: 'message', id: hit.id });
      var selfStart = world;
      var selfMoved = false;
      var onTop = hit.side === 'top';
      var ctrlSelf = !!(e && (e.ctrlKey || e.metaKey));
      var baseSelfY = selfMsg.y;
      var baseSelfH = Math.max(18, selfMsg.h || 30);
      var selfTail = ctrlSelf ? captureTail(st, baseSelfY + baseSelfH, { skipMessage: selfMsg.id }) : null;
      api.startDrag({
        onMove: function (w) {
          if (!selfMoved && Math.abs(w.y - selfStart.y) < 3) return;
          if (!selfMoved) {
            selfMoved = true;
            api.pushUndo();
          }
          if (onTop) {
            if (ctrlSelf) {
              // ctrl 拖动起始线：整条自调用消息一起移动（结束线跟随），并联动下方要素
              selfMsg.y = U.clamp(Math.round(U.snap(w.y, 4)), LIFELINE_TOP + 30, 6000);
              if (selfTail) applyTail(st, selfTail, selfMsg.y - baseSelfY);
            } else {
              var endY = selfMsg.y + (selfMsg.h || 30);
              var ny = U.clamp(Math.round(U.snap(w.y, 4)), LIFELINE_TOP + 30, endY - 18);
              selfMsg.y = ny;
              selfMsg.h = endY - ny;
            }
          } else {
            selfMsg.h = U.clamp(Math.round(w.y - selfMsg.y), 18, 320);
            if (selfTail) applyTail(st, selfTail, selfMsg.h - baseSelfH);
          }
          refreshGroups(st);
          api.render();
        },
        onUp: function () {
          if (selfMoved) api.persist();
          api.render();
        }
      });
      return true;
    }

    if (kind === 'divider') {
      var dividerGroup = st.groups.find(function (g) { return g.id === hit.side; });
      var divider = dividerGroup && (dividerGroup.dividers || []).find(function (d) { return d.id === hit.id; });
      if (!divider || !dividerGroup) return true;
      api.select({ kind: 'divider', id: divider.id, groupId: dividerGroup.id });
      var divMoved = false;
      var ctrlDiv = !!(e && (e.ctrlKey || e.metaKey));
      var baseDivY = divider.y;
      var baseDivY2 = dividerGroup.y2;
      var divTail = ctrlDiv ? captureTail(st, baseDivY, { skipDivider: divider.id, skipGroup: dividerGroup.id }) : null;
      api.startDrag({
        onMove: function (w) {
          if (!divMoved && Math.abs(w.y - world.y) < 3) return;
          if (!divMoved) {
            divMoved = true;
            api.pushUndo();
          }
          if (ctrlDiv) {
            // ctrl 拖动分割线：分割线以下整体跟随，所属分组高度随之增减
            var nextY = U.clamp(Math.round(U.snap(w.y, 2)), dividerGroup.y1 + 40, 6000);
            divider.y = nextY;
            dividerGroup.manual = true;
            dividerGroup.y2 = Math.max(dividerGroup.y1 + 60, baseDivY2 + (nextY - baseDivY));
            if (divTail) applyTail(st, divTail, nextY - baseDivY);
          } else {
            divider.y = U.clamp(Math.round(U.snap(w.y, 2)), dividerGroup.y1 + 20, dividerGroup.y2 - 12);
          }
          api.render();
        },
        onUp: function () {
          if (divMoved) api.persist();
          api.render();
        }
      });
      return true;
    }

    if (kind === 'gresize') {
      var resizeGroup = st.groups.find(function (g) { return g.id === hit.id; });
      if (!resizeGroup) return true;
      api.select({ kind: 'group', id: resizeGroup.id });
      var sideName = hit.side || 'se';
      var baseRect = { x1: resizeGroup.x1, y1: resizeGroup.y1, x2: resizeGroup.x2, y2: resizeGroup.y2 };
      var resizeStart = world;
      var resized = false;
      api.startDrag({
        onMove: function (w) {
          if (!resized && Math.abs(w.x - resizeStart.x) < 2 && Math.abs(w.y - resizeStart.y) < 2) return;
          if (!resized) {
            resized = true;
            api.pushUndo();
          }
          var next = { x1: baseRect.x1, y1: baseRect.y1, x2: baseRect.x2, y2: baseRect.y2 };
          if (sideName.indexOf('w') >= 0) next.x1 = Math.min(Math.round(w.x), next.x2 - 80);
          if (sideName.indexOf('e') >= 0) next.x2 = Math.max(Math.round(w.x), next.x1 + 80);
          if (sideName.indexOf('n') >= 0) next.y1 = Math.min(Math.round(w.y), next.y2 - 50);
          if (sideName.indexOf('s') >= 0) next.y2 = Math.max(Math.round(w.y), next.y1 + 50);
          // 与其它分组避让：上下夹紧，避免两个分组在纵向重叠
          (st.groups || []).forEach(function (o) {
            if (o.id === resizeGroup.id) return;
            if (next.y1 < o.y2 + 8 && next.y2 > o.y1 - 8) {
              if (sideName.indexOf('n') >= 0 && next.y1 < o.y2 + 8) next.y1 = o.y2 + 8;
              if (sideName.indexOf('s') >= 0 && next.y2 > o.y1 - 8) next.y2 = o.y1 - 8;
            }
          });
          next.y2 = Math.max(next.y2, next.y1 + 50);
          resizeGroup.x1 = next.x1;
          resizeGroup.y1 = next.y1;
          resizeGroup.x2 = next.x2;
          resizeGroup.y2 = next.y2;
          resizeGroup.manual = true;
          (resizeGroup.dividers || []).forEach(function (d) {
            d.y = U.clamp(d.y, next.y1 + 20, next.y2 - 12);
          });
          captureMessages(st, resizeGroup);
          refreshGroups(st);
          api.render();
        },
        onUp: function () {
          if (resized) api.persist();
          api.render();
        }
      });
      return true;
    }

    if (kind === 'group') {
      var grp = st.groups.find(function (g) { return g.id === hit.id; });
      api.select({ kind: 'group', id: hit.id });
      if (!grp) return true;
      var groupStart = world;
      var groupMoved = false;
      var msgOrigins = groupMessages(st, grp).map(function (m) { return { m: m, y: m.y }; });
      var divOrigins = (grp.dividers || []).map(function (d) { return { d: d, y: d.y }; });
      var baseY1 = grp.y1;
      var baseY2 = grp.y2;
      var ctrlGrp = !!(e && (e.ctrlKey || e.metaKey));
      var grpTail = ctrlGrp ? captureTail(st, baseY2, { skipGroup: grp.id }) : null;
      api.startDrag({
        onMove: function (w) {
          var raw = w.y - groupStart.y;
          if (!groupMoved && Math.abs(raw) < 3) return;
          if (!groupMoved) {
            groupMoved = true;
            api.pushUndo();
          }
          var dy = Math.round(raw);
          if (!ctrlGrp) {
            var prevBottom = -Infinity;
            var nextTop = Infinity;
            (st.groups || []).forEach(function (o) {
              if (o.id === grp.id) return;
              if (o.y2 <= baseY1 + 1) prevBottom = Math.max(prevBottom, o.y2);
              if (o.y1 >= baseY2 - 1) nextTop = Math.min(nextTop, o.y1);
            });
            if (prevBottom > -Infinity) dy = Math.max(dy, prevBottom + 10 - baseY1);
            if (nextTop < Infinity) dy = Math.min(dy, nextTop - 10 - baseY2);
          }
          if (msgOrigins.length) {
            var minMsgY = Infinity;
            msgOrigins.forEach(function (o) { minMsgY = Math.min(minMsgY, o.y); });
            dy = Math.max(dy, LIFELINE_TOP + 20 - minMsgY);
          }
          msgOrigins.forEach(function (o) { o.m.y = o.y + dy; });
          divOrigins.forEach(function (o) { o.d.y = o.y + dy; });
          grp.y1 = baseY1 + dy;
          grp.y2 = baseY2 + dy;
          if (grpTail) applyTail(st, grpTail, dy);
          refreshGroups(st);
          api.render();
        },
        onUp: function () {
          if (groupMoved) api.persist();
          api.render();
        }
      });
      return true;
    }

    return true;
  }

  function createGroup(st, rect, api) {
    var grouped = new Set();
    (st.groups || []).forEach(function (g) {
      (g.msgIds || []).forEach(function (mid) { grouped.add(mid); });
    });
    var msgs = (st.messages || []).filter(function (m) {
      if (grouped.has(m.id)) return false;
      var a = participantById(st, m.from);
      var b = participantById(st, m.to);
      if (!a || !b) return false;
      return m.y >= rect.y1 - 8 && m.y <= rect.y2 + 8 &&
        a.x >= rect.x1 - 30 && a.x <= rect.x2 + 30 &&
        b.x >= rect.x1 - 30 && b.x <= rect.x2 + 30;
    });

    var pad = { l: DEFAULT_GROUP_PAD.l, r: DEFAULT_GROUP_PAD.r, t: DEFAULT_GROUP_PAD.t, b: DEFAULT_GROUP_PAD.b };
    if (msgs.length) {
      var xs = [];
      var ys = [];
      msgs.forEach(function (m) {
        var a = participantById(st, m.from);
        var b = participantById(st, m.to);
        if (a) xs.push(a.x);
        if (b) xs.push(b.x);
        ys.push(m.y);
      });
      var minX = Math.min.apply(null, xs);
      var maxX = Math.max.apply(null, xs);
      var minY = Math.min.apply(null, ys);
      var maxY = Math.max.apply(null, ys);
      pad.l = U.clamp(minX - rect.x1, 40, 280);
      pad.r = U.clamp(rect.x2 - maxX, 40, 280);
      pad.t = U.clamp(minY - rect.y1, 20, 120);
      pad.b = U.clamp(rect.y2 - maxY, 20, 120);
    }

    var id = U.uid('grp');
    var group = {
      id: id,
      text: '',
      type: 'alt',
      x1: rect.x1,
      y1: rect.y1,
      x2: rect.x2,
      y2: rect.y2,
      pad: pad,
      dividers: [],
      msgIds: msgs.map(function (m) { return m.id; })
    };
    api.mutate(function (s) {
      s.groups.push(group);
      refreshGroups(s);
      avoidGroupOverlap(s, group);
    });
    api.select({ kind: 'group', id: id });
    api.toast(global.I18n.t('已创建分组，包含 %s 条消息', msgs.length));
  }

  var DEFAULT_GROUP_PAD = { l: 100, r: 100, t: 34, b: 38 };

  function groupPad(g) {
    var p = g.pad || {};
    return {
      l: p.l != null ? p.l : DEFAULT_GROUP_PAD.l,
      r: p.r != null ? p.r : DEFAULT_GROUP_PAD.r,
      t: p.t != null ? p.t : DEFAULT_GROUP_PAD.t,
      b: p.b != null ? p.b : DEFAULT_GROUP_PAD.b
    };
  }

  function groupMessages(st, g) {
    var ids = g.msgIds || [];
    return (st.messages || []).filter(function (m) { return ids.indexOf(m.id) >= 0; });
  }

  function captureMessages(st, g) {
    var ids = [];
    (st.messages || []).forEach(function (m) {
      var a = participantById(st, m.from);
      var b = participantById(st, m.to);
      if (!a || !b) return;
      var minX = Math.min(a.x, b.x);
      var maxX = Math.max(a.x, b.x);
      var mh = m.from === m.to ? Math.max(18, m.h || 30) : 0;
      if (minX >= g.x1 - 6 && maxX <= g.x2 + 6 && m.y >= g.y1 - 6 && m.y + mh <= g.y2 + 6) {
        ids.push(m.id);
      }
    });
    var idSet = new Set(ids);
    (st.groups || []).forEach(function (other) {
      if (other.id === g.id) return;
      other.msgIds = (other.msgIds || []).filter(function (id) { return !idSet.has(id); });
    });
    g.msgIds = ids;
  }

  function refreshGroups(st) {
    (st.groups || []).forEach(function (g) {
      if (!g.manual) {
        var inside = groupMessages(st, g);
        if (!inside.length) return;
        var xs = [];
        var ys = [];
        inside.forEach(function (m) {
          var a = participantById(st, m.from);
          var b = participantById(st, m.to);
          if (a) xs.push(a.x);
          if (b) xs.push(b.x);
          ys.push(m.y);
        });
        if (!xs.length) return;
        var p = groupPad(g);
        g.x1 = Math.min.apply(null, xs) - p.l;
        g.x2 = Math.max.apply(null, xs) + p.r;
        g.y1 = Math.min.apply(null, ys) - p.t;
        g.y2 = Math.max.apply(null, ys) + p.b;
      }
      (g.dividers || []).forEach(function (d) {
        d.y = U.clamp(d.y, g.y1 + 20, g.y2 - 12);
      });
    });
  }

  /* ---------------- ctrl 拖动：联动阈值以下的要素 ---------------- */

  // 记录阈值以下（消息 / 分割线 / 分组）的原始位置，按绝对位移整体平移
  function captureTail(st, threshold, opts) {
    opts = opts || {};
    var snap = { msgs: [], divs: [], groups: [] };
    (st.messages || []).forEach(function (m) {
      if (opts.skipMessage && m.id === opts.skipMessage) return;
      if (m.y >= threshold - 0.5) snap.msgs.push({ m: m, y: m.y });
    });
    (st.groups || []).forEach(function (g) {
      (g.dividers || []).forEach(function (d) {
        if (opts.skipDivider && d.id === opts.skipDivider) return;
        if (d.y >= threshold - 0.5) snap.divs.push({ d: d, y: d.y });
      });
      if (opts.skipGroup && g.id === opts.skipGroup) return;
      if (g.y1 >= threshold - 0.5) {
        snap.groups.push({ g: g, y1: g.y1, y2: g.y2, mode: 'move' });
      } else if (g.y2 > threshold) {
        snap.groups.push({ g: g, y2: g.y2, mode: 'grow' });
      }
    });
    return snap;
  }

  function applyTail(st, snap, dy, opts) {
    if (!snap || !dy) return;
    snap.msgs.forEach(function (o) { o.m.y = o.y + dy; });
    snap.divs.forEach(function (o) { o.d.y = o.y + dy; });
    snap.groups.forEach(function (o) {
      if (o.mode === 'move') {
        o.g.y1 = o.y1 + dy;
        o.g.y2 = o.y2 + dy;
      } else {
        o.g.y2 = Math.max(o.g.y1 + 60, o.y2 + dy);
        if (opts && opts.forceGroup === o.g.id) o.g.manual = true;
      }
    });
    refreshGroups(st);
  }

  function shiftGroupMessages(st, g, dy) {    if (!dy) return;
    var inside = groupMessages(st, g);
    if (inside.length) {
      inside.forEach(function (m) { m.y += dy; });
      (g.dividers || []).forEach(function (d) { d.y += dy; });
      refreshGroups(st);
    } else {
      g.y1 += dy;
      g.y2 += dy;
      (g.dividers || []).forEach(function (d) { d.y += dy; });
    }
  }

  function avoidGroupOverlap(st, g) {
    for (var round = 0; round < 8; round++) {
      var inside = groupMessages(st, g);
      var minMsgY = inside.length ? Math.min.apply(null, inside.map(function (m) { return m.y; })) : g.y1;
      var moved = 0;
      for (var i = 0; i < (st.groups || []).length; i++) {
        var o = st.groups[i];
        if (o.id === g.id) continue;
        if (g.y1 < o.y2 + 10 && g.y2 > o.y1 - 10) {
          var above = (g.y1 + g.y2) / 2 < (o.y1 + o.y2) / 2;
          var upBy = g.y2 - (o.y1 - 10);
          var downBy = o.y2 + 12 - g.y1;
          if (above && minMsgY - upBy >= LIFELINE_TOP + 24) {
            moved = -upBy;
          } else {
            moved = downBy;
          }
          break;
        }
      }
      if (!moved) return;
      shiftGroupMessages(st, g, moved);
    }
  }

  function remove(st, kind, id) {
    if (kind === 'participant') {
      st.participants = st.participants.filter(function (p) { return p.id !== id; });
      var removedMsgIds = new Set();
      st.messages = st.messages.filter(function (m) {
        if (m.from === id || m.to === id) {
          removedMsgIds.add(m.id);
          return false;
        }
        return true;
      });
      (st.groups || []).forEach(function (g) {
        g.msgIds = (g.msgIds || []).filter(function (mid) { return !removedMsgIds.has(mid); });
      });
    } else if (kind === 'message') {
      st.messages = st.messages.filter(function (m) { return m.id !== id; });
      (st.groups || []).forEach(function (g) {
        g.msgIds = (g.msgIds || []).filter(function (mid) { return mid !== id; });
      });
    } else if (kind === 'group') {
      st.groups = st.groups.filter(function (g) { return g.id !== id; });
    } else if (kind === 'divider') {
      (st.groups || []).forEach(function (g) {
        g.dividers = (g.dividers || []).filter(function (d) { return d.id !== id; });
      });
    }
    refreshGroups(st);
  }

  function editor(st, kind, id) {
    if (kind === 'participant') {
      var p = participantById(st, id);
      if (!p) return null;
      return {
        box: { x: p.x - HEADER_W / 2, y: HEADER_TOP + 4, w: HEADER_W, h: HEADER_H - 6 },
        text: p.name,
        apply: function (v) { p.name = v || '参与者'; }
      };
    }
    if (kind === 'message') {
      var m = st.messages.find(function (x) { return x.id === id; });
      if (!m) return null;
      var from = participantById(st, m.from);
      if (!from) return null;
      if (m.from === m.to) {
        return {
          box: { x: from.x + 48, y: m.y + 6, w: 200, h: 28 },
          text: m.text,
          apply: function (v) { m.text = v || global.I18n.t('消息'); }
        };
      }
      var target = participantById(st, m.to);
      if (!target) return null;
      return {
        box: { x: (from.x + target.x) / 2 - 100, y: m.y - 30, w: 200, h: 26 },
        text: m.text,
        apply: function (v) { m.text = v || global.I18n.t('消息'); }
      };
    }
    if (kind === 'block') {
      var blk = blockInfo(st, id);
      if (!blk) return null;
      var bname = blockName(blk);
      var bLabel = '[' + (bname || 'Undefined') + ']';
      var bw = Math.max(100, Math.min(300, U.measure(bLabel, 12.5, 600) + 30));
      var by = blk.divider
        ? U.clamp(blk.divider.y, blk.group.y1 + 20, blk.group.y2 - 12) + 3
        : blk.group.y1 + 7;
      return {
        box: { x: (blk.group.x1 + blk.group.x2) / 2 - bw / 2, y: by, w: bw, h: 24 },
        align: 'center',
        text: bname,
        apply: function (v) {
          var name = v || '';
          if (blk.divider) blk.divider.text = name;
          else blk.group.text = name;
        }
      };
    }
    if (kind === 'group') {
      var g = st.groups.find(function (x) { return x.id === id; });
      if (!g) return null;
      var title = groupTitle(g);
      var ew = Math.max(100, Math.min(300, U.measure(blockLabel(title), 12.5, 600) + 30));
      return {
        box: { x: (g.x1 + g.x2) / 2 - ew / 2, y: g.y1 + 7, w: ew, h: 24 },
        align: 'center',
        text: title,
        apply: function (v) { g.text = v || ''; }
      };
    }
    if (kind === 'divider') {
      var owner = null;
      var div = null;
      (st.groups || []).forEach(function (gg) {
        (gg.dividers || []).forEach(function (dd) {
          if (dd.id === id) {
            owner = gg;
            div = dd;
          }
        });
      });
      if (!div || !owner) return null;
      return {
        box: { x: (owner.x1 + owner.x2) / 2 - 100, y: div.y + 3, w: 200, h: 24 },
        align: 'center',
        text: dividerTitle(div),
        apply: function (v) { div.text = v || ''; }
      };
    }
    return null;
  }

  function contextMenu(hit, world, api) {
    var st = api.state();
    var kind = hit ? hit.kind : null;

    if (!kind || kind === 'bg') {
      return [
        { label: '新建参与者', action: function () { api.addParticipant(world); } },
        { sep: true },
        { label: '自动排列', action: function () { api.autoLayout(); } },
        { label: '适应画布', action: function () { api.fitView(); } },
        { sep: true },
        { label: '清空画布', danger: true, action: function () { api.clearChart(); } }
      ];
    }

    if (kind === 'participant') {
      var p = st.participants.find(function (x) { return x.id === hit.id; });
      if (!p) return [];
      return [
        { label: '在左侧插入参与者', action: function () { addParticipantAt(p.id, -1, api); } },
        { label: '在右侧插入参与者', action: function () { addParticipantAt(p.id, 1, api); } },
        { sep: true },
        { label: '左移', action: function () { moveParticipant(p.id, -1, api); } },
        { label: '右移', action: function () { moveParticipant(p.id, 1, api); } },
        { sep: true },
        { label: '删除参与者（含消息）', danger: true, action: function () { api.deleteObject('participant', p.id); } }
      ];
    }

    if (kind === 'message' || kind === 'selfmsg') {
      var m = st.messages.find(function (x) { return x.id === hit.id; });
      if (!m) return [];
      return [
        {
          label: m.dashed ? '设为实线' : '设为虚线',
          action: function () {
            api.mutate(function () { m.dashed = !m.dashed; });
          }
        },
        {
          label: '上移 16px',
          action: function () {
            api.mutate(function (s) {
              m.y = Math.max(LIFELINE_TOP + 30, m.y - 16);
              refreshGroups(s);
            });
          }
        },
        {
          label: '下移 16px',
          action: function () {
            api.mutate(function (s) {
              m.y = m.y + 16;
              refreshGroups(s);
            });
          }
        },
        { sep: true },
        { label: '删除消息', danger: true, action: function () { api.deleteObject('message', m.id); } }
      ];
    }

    if (kind === 'block') {
      var block = blockInfo(st, hit.id);
      if (!block) return [];
      var blockItems = [];
      if (block.divider) {
        blockItems.push({ label: '删除分割线', danger: true, action: function () { api.deleteObject('divider', block.divider.id); } });
      } else if (canDivide(block.group)) {
        blockItems.push({
          label: '在此块下方添加分割线',
          action: function () {
            api.mutate(function (s) {
              var gg = s.groups.find(function (x) { return x.id === block.group.id; });
              if (!gg) return;
              addDivider(s, gg, world.y);
            });
            api.toast('已添加分割线，可拖动调整位置');
          }
        });
      }
      return blockItems;
    }

    if (kind === 'group') {
      var g = st.groups.find(function (x) { return x.id === hit.id; });
      if (!g) return [];
      var gType = groupType(g);
      var items = [];
      [['loop', '循环'], ['alt', '分支'], ['par', '并行']].forEach(function (pair) {
        items.push({
          label: global.I18n.t('类型：%s（%s）', pair[0], pair[1]),
          active: gType === pair[0],
          action: function () {
            api.mutate(function (s) {
              var gg = s.groups.find(function (x) { return x.id === g.id; });
              if (gg) gg.type = pair[0];
            });
          }
        });
      });
      items.push({ sep: true });
      items.push({
        label: canDivide(g) ? '添加分割线' : '添加分割线（仅 alt / par 可用）',
        disabled: !canDivide(g),
        action: function () {
          api.mutate(function (s) {
            var gg = s.groups.find(function (x) { return x.id === g.id; });
            if (!gg) return;
            addDivider(s, gg, world.y);
          });
          api.toast('已添加分割线，可拖动调整位置');
        }
      });
      items.push({ sep: true });
      items.push({ label: '删除分组（保留消息）', danger: true, action: function () { api.deleteObject('group', g.id); } });
      return items;
    }

    if (kind === 'divider') {
      var owner = null;
      (st.groups || []).forEach(function (gg) {
        (gg.dividers || []).forEach(function (dd) { if (dd.id === hit.id) owner = gg; });
      });
      if (!owner) return [];
      return [
        { label: '删除分割线', danger: true, action: function () { api.deleteObject('divider', hit.id); } }
      ];
    }

    return [];
  }

  function autoLayout(st) {
    (st.participants || []).forEach(function (p, i) {
      p.x = 176 + i * LANE_W;
    });
    var ordered = sortedMessages(st);
    ordered.forEach(function (m, i) {
      m.y = 190 + i * 58;
    });
    (st.groups || []).forEach(function (g) { g.manual = false; });
    refreshGroups(st);
    (st.groups || []).forEach(function (g) { avoidGroupOverlap(st, g); });
  }

  function mermaid(st) {
    var idMap = new Map();
    var lines = ['sequenceDiagram'];
    (st.participants || []).forEach(function (p, i) {
      var id = 'p' + (i + 1);
      idMap.set(p.id, id);
      lines.push('  participant ' + id + ' as ' + U.mermaidText(p.name));
    });

    var groups = (st.groups || []).slice();
    var sorted = sortedMessages(st);
    var groupOf = new Map();
    groups.forEach(function (g) {
      (g.msgIds || []).forEach(function (mid) { groupOf.set(mid, g.id); });
    });

    var blocks = [];
    var emittedGroups = new Set();
    sorted.forEach(function (m) {
      var gid = groupOf.get(m.id);
      if (!gid) {
        blocks.push({ y: m.y, type: 'message', msg: m });
        return;
      }
      if (emittedGroups.has(gid)) return;
      emittedGroups.add(gid);
      var g = groups.find(function (x) { return x.id === gid; });
      var inside = sorted.filter(function (x) { return groupOf.get(x.id) === gid; });
      blocks.push({ y: inside.length ? inside[0].y : g.y1, type: 'group', group: g, messages: inside });
    });
    blocks.sort(function (a, b) { return a.y - b.y; });

    function msgLine(m) {
      var from = idMap.get(m.from);
      var to = idMap.get(m.to);
      if (!from || !to) return null;
      return '  ' + from + (m.dashed ? '-->>' : '->>') + to + ': ' + U.mermaidText(m.text || global.I18n.t('消息'));
    }

    blocks.forEach(function (block) {
      if (block.type === 'message') {
        var line = msgLine(block.msg);
        if (line) lines.push(line);
        return;
      }
      var g = block.group;
      var gType = groupType(g);
      var title = groupTitle(g);
      lines.push('  ' + gType + (title ? ' ' + U.mermaidText(title) : ''));
      var divs = canDivide(g) ? dividerY(g) : [];
      var divKeyword = gType === 'par' ? 'and' : 'else';
      var di = 0;
      var pushDivider = function (d) {
        var dt = dividerTitle(d);
        lines.push('  ' + divKeyword + (dt ? ' ' + U.mermaidText(dt) : ''));
      };
      block.messages.forEach(function (m) {
        while (di < divs.length && m.y > divs[di].y) {
          pushDivider(divs[di]);
          di++;
        }
        var l = msgLine(m);
        if (l) lines.push('  ' + l.trim());
      });
      while (di < divs.length) {
        pushDivider(divs[di]);
        di++;
      }
      lines.push('  end');
    });

    return lines.join('\n');
  }

  function createDefault() {
    return {
      participants: [
        { id: 'sp-client', name: '客户端', x: 176 },
        { id: 'sp-gateway', name: 'API 网关', x: 386 },
        { id: 'sp-order', name: '订单服务', x: 596 },
        { id: 'sp-stock', name: '库存服务', x: 806 }
      ],
      messages: [
        { id: 'sm-1', from: 'sp-client', to: 'sp-gateway', y: 190, text: '提交订单', dashed: false },
        { id: 'sm-2', from: 'sp-gateway', to: 'sp-order', y: 242, text: '创建订单', dashed: false },
        { id: 'sm-3', from: 'sp-order', to: 'sp-stock', y: 294, text: '扣减库存', dashed: false },
        { id: 'sm-4', from: 'sp-stock', to: 'sp-order', y: 346, text: '扣减成功', dashed: true },
        { id: 'sm-5', from: 'sp-order', to: 'sp-gateway', y: 398, text: '库存不足', dashed: true },
        { id: 'sm-6', from: 'sp-order', to: 'sp-order', y: 470, text: '生成订单记录', dashed: false, h: 44 },
        { id: 'sm-7', from: 'sp-order', to: 'sp-gateway', y: 534, text: '返回订单号', dashed: true },
        { id: 'sm-8', from: 'sp-gateway', to: 'sp-client', y: 586, text: '下单成功', dashed: true }
      ],
      groups: [
        {
          id: 'sg-1',
          text: '库存校验',
          type: 'alt',
          x1: 296,
          y1: 260,
          x2: 896,
          y2: 436,
          pad: { l: 90, r: 90, t: 34, b: 38 },
          dividers: [{ id: 'sd-1', y: 372, text: '库存不足' }],
          msgIds: ['sm-3', 'sm-4', 'sm-5']
        }
      ],
      bottomExtra: 0,
      view: { x: 0, y: 0, k: 1 }
    };
  }

  function createEmpty() {
    return { participants: [], messages: [], groups: [], bottomExtra: 0, view: { x: 0, y: 0, k: 1 } };
  }

  global.Charts = global.Charts || {};
  global.Charts.sequence = {
    id: 'sequence',
    name: '时序图',
    generic: false,
    counts: function (st) {
      return [
        global.I18n.joinCount('参与者', (st.participants || []).length),
        global.I18n.joinCount('消息', (st.messages || []).length),
        global.I18n.joinCount('分组', (st.groups || []).length)
      ];
    },
    createDefault: createDefault,
    createEmpty: createEmpty,
    render: render,
    pointerDown: pointerDown,
    contextMenu: contextMenu,
    editor: editor,
    remove: remove,
    autoLayout: autoLayout,
    mermaid: mermaid,
    contentBottom: contentBottom,
    activationBars: activationBars,
    groupType: groupType,
    groupTitle: groupTitle
  };
})(window);
