/* 本文件由 agent-skill/gen-pack.mjs 从 js/chart-sequence.js 自动复制生成，请勿在此文件修改。 */
(function (global) {
  'use strict';

  var U = global.U;
  var HEADER_TOP = 56;
  var HEADER_H = 44;
  var HEADER_W = 158;
  var LIFELINE_TOP = 102;
  var LANE_W = 210;
  var MIN_LANE_GAP = 120;
  var GROUP_TYPES = ['loop', 'alt', 'par', 'opt'];
  var GROUP_RX = 8;
  var RECT_EXPORT_COLORS = ['rgb(231,245,249)', 'rgb(241,237,251)', 'rgb(251,234,242)', 'rgb(234,246,243)', 'rgb(238,241,246)'];

  function rectColorKey(r) {
    var key = Number(r && r.colorKey);
    if (!isFinite(key) || key < 0 || key > 4) key = 0;
    return Math.round(key);
  }

  function rectFillColor(r) {
    var colors = (U.palette() || {}).seqRectColors || [];
    return colors[rectColorKey(r)] || (U.palette() || {}).seqRectFill || 'rgba(72,161,190,0.22)';
  }

  function rectExportColor(r) {
    var original = String(r && r.color || '').trim();
    if (/^rgba?\([^)]*\)$/i.test(original)) return original;
    return RECT_EXPORT_COLORS[rectColorKey(r)] || RECT_EXPORT_COLORS[0];
  }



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
    (st.notes || []).forEach(function (n) { maxY = Math.max(maxY, n.y + 60); });
    (st.rects || []).forEach(function (r) { maxY = Math.max(maxY, r.y2); });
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

  function legacyRectColor(g) {
    var text = String((g && g.text) || '').trim();
    var m = /^\[?\s*(rgba?\([^)]*\))\s*\]?$/i.exec(text);
    return m ? m[1] : null;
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

    function isSel(kind, id) {
      if (sel && sel.kind === kind && sel.id === id) return true;
      var multi = opts.multi;
      if (multi) {
        for (var i = 0; i < multi.length; i++) {
          if (multi[i].kind === kind && multi[i].id === id) return true;
        }
      }
      return false;
    }

    var pal = U.palette();

    // 阶段背景框：默认在分组下方；aboveGroups 时改到分组上方绘制
    var rects = (st.rects || []).slice().sort(function (a, b) { return (a.z || 0) - (b.z || 0); });
    function drawRectVisual(r) {
      var rsel = isSel('rect', r.id);
      layers.groups.appendChild(U.svg('rect', {
        x: r.x1, y: r.y1, width: Math.max(10, r.x2 - r.x1), height: Math.max(10, r.y2 - r.y1),
        rx: 0,
        fill: rectFillColor(r),
        'fill-opacity': 1,
        stroke: rsel ? pal.accent : 'none',
        'stroke-width': rsel ? 2 : 0,
        'data-hit': 'rect-bg', 'data-id': r.id
      }));
      if (rsel) {
        [['nw', r.x1, r.y1], ['ne', r.x2, r.y1], ['sw', r.x1, r.y2], ['se', r.x2, r.y2]].forEach(function (h) {
          var hg = U.svg('g', { 'data-hit': 'rect-resize', 'data-id': r.id, 'data-side': h[0] });
          hg.appendChild(U.svg('rect', {
            x: h[1] - 9, y: h[2] - 9, width: 18, height: 18,
            fill: 'rgba(0,0,0,0)', 'pointer-events': 'all'
          }));
          hg.appendChild(U.svg('rect', {
            x: h[1] - 5, y: h[2] - 5, width: 10, height: 10, rx: 2,
            fill: pal.gripFill, stroke: pal.accent, 'stroke-width': 1.5
          }));
          layers.overlay.appendChild(hg);
        });
      }
    }
    rects.filter(function (r) { return !r.aboveGroups; }).forEach(drawRectVisual);

    // groups
    var orderedGroups = groups.slice().sort(function (a, b) { return groupOrder(st, a, b); });
    orderedGroups.forEach(function (g) {
      var selected = isSel('group', g.id);
      var gType = groupType(g);
      var colors = groupColors(pal, g);
      var grp = U.svg('g', { 'data-hit': 'group', 'data-id': g.id, 'class': 'seq-group' });
      grp.appendChild(U.svg('rect', {
        x: g.x1, y: g.y1, width: Math.max(10, g.x2 - g.x1), height: Math.max(10, g.y2 - g.y1),
        rx: GROUP_RX,
        fill: colors.fill || pal.groupFill || 'none',
        'fill-opacity': 1,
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
        'fill-opacity': U.theme() === 'dark' ? 0.22 : 0.12,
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
          var dsel = isSel('divider', d.id);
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
            x: h[1] - 9, y: h[2] - 9, width: 18, height: 18,
            fill: 'rgba(0,0,0,0)', 'pointer-events': 'all'
          }));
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

    rects.filter(function (r) { return !!r.aboveGroups; }).forEach(drawRectVisual);

    // 阶段框命中层：置顶或当前选中的阶段框整块命中；其余只在边缘命中，避免抢走分组主体点击
    rects.forEach(function (r) {
      var rsel = isSel('rect', r.id);
      var w = Math.max(10, r.x2 - r.x1);
      var h = Math.max(10, r.y2 - r.y1);
      var band = 10;
      var addHit = function (x, y, hw, hh) {
        layers.groups.appendChild(U.svg('rect', {
          x: x, y: y, width: Math.max(1, hw), height: Math.max(1, hh), rx: 0,
          fill: 'rgba(0,0,0,0)', stroke: 'none',
          'pointer-events': 'all', 'data-hit': 'rect-bg', 'data-id': r.id,
          class: 'seq-rect-hit'
        }));
      };
      if (rsel || r.aboveGroups) {
        addHit(r.x1, r.y1, w, h);
      } else {
        addHit(r.x1, r.y1, w, band);
        addHit(r.x1, r.y2 - band, w, band);
        addHit(r.x1, r.y1, band, h);
        addHit(r.x2 - band, r.y1, band, h);
      }
    });

    // 分组标题拖拽带：避免消息标题/标签盖住分组框后拖不动，同时避开四角缩放手柄
    orderedGroups.forEach(function (g) {
      layers.overlay.appendChild(U.svg('rect', {
        x: g.x1 + 14,
        y: g.y1,
        width: Math.max(10, g.x2 - g.x1 - 28),
        height: 16,
        fill: 'rgba(0,0,0,0)',
        'data-hit': 'group',
        'data-id': g.id,
        class: 'container-drag-strip seq-drag-strip'
      }));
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
    var autoNo = 0;
    sortedMessages(st).forEach(function (m) {
      var from = participantById(st, m.from);
      var to = participantById(st, m.to);
      if (!from || !to) return;
      var selected = isSel('message', m.id);
      var color = selected ? pal.accent : pal.seqMsg;
      var g = U.svg('g', { 'data-hit': 'message', 'data-id': m.id, 'class': 'seq-message' + (m.from === m.to ? ' seq-selfmsg' : '') });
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
      if (st.autonumber !== false) autoNo++;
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
          stroke: pal.seqLabelBorder,
          'stroke-width': pal.seqLabelBorder === 'none' ? 0 : 1,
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

      if (st.autonumber !== false) {
        var badgeX = from.x;
        var badgeY = m.y;
        g.appendChild(U.svg('circle', {
          cx: badgeX, cy: badgeY, r: 9.5,
          fill: pal.seqBadgeFill, stroke: pal.seqBadgeStroke, 'stroke-width': 1.4,
          'pointer-events': 'none'
        }));
        var noText = U.svg('text', {
          x: badgeX, y: badgeY + 3.5,
          'font-size': 10, 'font-weight': 600, 'font-family': U.FONT,
          fill: pal.seqBadgeText, 'text-anchor': 'middle', 'pointer-events': 'none'
        });
        noText.textContent = autoNo;
        g.appendChild(noText);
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

    // notes
    (st.notes || []).forEach(function (n) {
      var box = noteBox(st, n);
      var selected = isSel('note', n.id);
      var ng = U.svg('g', { 'data-hit': 'note', 'data-id': n.id, class: 'seq-note' });
      ng.appendChild(U.svg('rect', {
        x: box.x, y: box.y, width: box.w, height: box.h, rx: 0,
        fill: pal.seqNoteFill, stroke: selected ? pal.accent : pal.seqNoteStroke,
        'stroke-width': selected ? 2 : 1.2
      }));
      ng.appendChild(U.svg('path', {
        d: 'M' + (box.x + box.w - 16) + ',' + box.y + ' H' + (box.x + box.w) + ' V' + (box.y + 16) + ' Z',
        fill: pal.seqNoteFold, stroke: pal.seqNoteStroke, 'stroke-width': 1
      }));
      var lineH = 17;
      var textTop = box.y + (box.h - box.lines.length * lineH) / 2;
      box.lines.forEach(function (line, idx) {
        var t = U.svg('text', {
          x: box.x + 12, y: textTop + 12.5 + idx * lineH,
          'font-size': 12.5, 'font-family': U.FONT, fill: pal.seqNoteText
        });
        t.textContent = line;
        ng.appendChild(t);
      });
      layers.nodes.appendChild(ng);
      if (selected) {
        [['nw', box.x, box.y], ['ne', box.x + box.w, box.y], ['sw', box.x, box.y + box.h], ['se', box.x + box.w, box.y + box.h]].forEach(function (h) {
          var hg = U.svg('g', { 'data-hit': 'note-resize', 'data-id': n.id, 'data-side': h[0] });
          hg.appendChild(U.svg('rect', {
            x: h[1] - 9, y: h[2] - 9, width: 18, height: 18,
            fill: 'rgba(0,0,0,0)', 'pointer-events': 'all'
          }));
          hg.appendChild(U.svg('rect', {
            x: h[1] - 5, y: h[2] - 5, width: 10, height: 10, rx: 2,
            fill: pal.gripFill, stroke: pal.accent, 'stroke-width': 1.5
          }));
          layers.overlay.appendChild(hg);
        });
      }
    });

    // participant headers
    participants.forEach(function (p) {
      var selected = isSel('participant', p.id);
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
      if (hp && hover.dot && hover.y != null) {
        var hy = U.clamp(hover.y, LIFELINE_TOP, bottom - 8);
        layers.overlay.appendChild(U.svg('circle', {
          cx: hp.x, cy: hy, r: 4,
          fill: '#ffffff', stroke: pal.accent, 'stroke-width': 1.6,
          'pointer-events': 'none'
        }));
      } else if (hp) {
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

  function pointerDown(hit, world, e, api) {
    var st = api.state();
    var kind = hit ? hit.kind : null;

    if (!kind || kind === 'bg') {
      api.select(null);
      if (api.beginPan) api.beginPan(e);
      return true;
    }

    if (kind === 'block') {
      api.select({ kind: 'group', id: hit.side || hit.id });
      return true;
    }

    if (kind === 'note-resize') {
      var nr = (st.notes || []).find(function (n) { return n.id === hit.id; });
      if (!nr) return true;
      api.select({ kind: 'note', id: nr.id });
      var nrSide = hit.side || 'se';
      var nrStart = world;
      var nrBox = noteBox(st, nr);
      var nrBase = { x: nrBox.x, w: nrBox.w, h: nrBox.h, y: nr.y };
      var nrMoved = false;
      api.startDrag({
        onMove: function (w) {
          var dx = w.x - nrStart.x;
          var dy = w.y - nrStart.y;
          if (!nrMoved && Math.hypot(dx, dy) < 2) return;
          if (!nrMoved) { nrMoved = true; api.pushUndo(); }
          var nw = nrBase.w, nh = nrBase.h, nx = nrBase.x;
          if (nrSide.indexOf('e') >= 0) nw = nrBase.w + dx;
          if (nrSide.indexOf('w') >= 0) { nw = nrBase.w - dx; nx = nrBase.x + dx; }
          if (nrSide.indexOf('s') >= 0) nh = nrBase.h + dy;
          if (nrSide.indexOf('n') >= 0) { nh = nrBase.h - dy; nr.y = Math.max(LIFELINE_TOP + 10, nrBase.y + dy); }
          nr.x = Math.round(nx);
          nr.dx = 0;
          nr.w = Math.max(120, Math.round(nw));
          nr.h = Math.max(38, Math.round(nh));
          api.render();
        },
        onUp: function () { if (nrMoved) { refreshGroups(st); api.persist(); } api.render(); }
      });
      return true;
    }

    if (kind === 'note') {
      var note = (st.notes || []).find(function (n) { return n.id === hit.id; });
      if (!note) return true;
      api.select({ kind: 'note', id: note.id });
      var noteStartX = world.x;
      var noteStartY = world.y;
      var noteBaseX = noteBox(st, note).x;
      var noteBaseY = note.y;
      var noteMoved = false;
      api.startDrag({
        onMove: function (w) {
          if (!noteMoved && Math.hypot(w.x - noteStartX, w.y - noteStartY) < 3) return;
          if (!noteMoved) { noteMoved = true; api.pushUndo(); }
          note.y = Math.max(LIFELINE_TOP + 10, Math.round(U.snap(noteBaseY + w.y - noteStartY, 2)));
          note.x = Math.round(noteBaseX + w.x - noteStartX);
          note.dx = 0;
          api.render();
        },
        onUp: function () { if (noteMoved) api.persist(); api.render(); }
      });
      return true;
    }

    if (kind === 'rect-bg') {
      var rect = (st.rects || []).find(function (r) { return r.id === hit.id; });
      if (!rect) return true;
      api.select({ kind: 'rect', id: rect.id });
      var rectSx = world.x, rectSy = world.y;
      var rectBase = { x1: rect.x1, y1: rect.y1, x2: rect.x2, y2: rect.y2 };
      var rectMoved = false;
      api.startDrag({
        onMove: function (w) {
          var dx = w.x - rectSx, dy = w.y - rectSy;
          if (!rectMoved && Math.hypot(dx, dy) < 3) return;
          if (!rectMoved) { rectMoved = true; api.pushUndo(); }
          rect.x1 = Math.round(rectBase.x1 + dx);
          rect.y1 = Math.round(rectBase.y1 + dy);
          rect.x2 = Math.round(rectBase.x2 + dx);
          rect.y2 = Math.round(rectBase.y2 + dy);
          api.render();
        },
        onUp: function () { if (rectMoved) api.persist(); api.render(); }
      });
      return true;
    }

    if (kind === 'rect-resize') {
      var rr = (st.rects || []).find(function (r) { return r.id === hit.id; });
      if (!rr) return true;
      api.select({ kind: 'rect', id: rr.id });
      var side = hit.side || 'se';
      var rrStart = world;
      var rrBase = { x1: rr.x1, y1: rr.y1, x2: rr.x2, y2: rr.y2 };
      var rrMoved = false;
      api.startDrag({
        onMove: function (w) {
          if (!rrMoved && Math.hypot(w.x - rrStart.x, w.y - rrStart.y) < 2) return;
          if (!rrMoved) { rrMoved = true; api.pushUndo(); }
          if (side.indexOf('w') >= 0) rr.x1 = Math.min(Math.round(w.x), rr.x2 - 80);
          if (side.indexOf('e') >= 0) rr.x2 = Math.max(Math.round(w.x), rr.x1 + 80);
          if (side.indexOf('n') >= 0) rr.y1 = Math.min(Math.round(w.y), rr.y2 - 60);
          if (side.indexOf('s') >= 0) rr.y2 = Math.max(Math.round(w.y), rr.y1 + 60);
          api.render();
        },
        onUp: function () { if (rrMoved) api.persist(); api.render(); }
      });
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
            api.setPreview({ type: 'self', x: from.x, y: startY, h: 30, startDot: { x: from.x, y: startY }, endDot: { x: from.x, y: startY + 30 } });
          } else {
            api.setPreview({ type: 'line', x1: from.x, y1: startY, x2: target ? target.x : w.x, y2: startY, arrow: true, startDot: { x: from.x, y: startY }, endDot: target ? { x: target.x, y: startY } : null });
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
            var msg = {
              id: id,
              from: from.id,
              to: target.id,
              y: Math.round(U.snap(startY, 4)),
              text: global.I18n.t('消息'),
              dashed: false,
              h: isSelf ? 30 : undefined
            };
            s.messages.push(msg);
            var a = participantById(s, msg.from);
            var b = participantById(s, msg.to);
            var cx = a ? a.x : 0;
            var cy = msg.y + (isSelf ? Math.max(18, msg.h || 30) / 2 : 0);
            var owner = pickGroupTarget(s, cx, cy, { id: '__new_message__', parentId: null }, false);
            if (owner) {
              var g = s.groups.find(function (x) { return x.id === owner; });
              if (g) {
                g.msgIds = g.msgIds || [];
                g.msgIds.push(id);
              }
            }
            refreshGroups(s);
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
      var shiftMsg = !!(e && e.shiftKey);
      var msgBaseY = message.y;
      var msgGrabOffsetY = world.y - message.y;
      var msgSpan = message.from === message.to ? Math.max(18, message.h || 30) : 0;
      var msgTail = shiftMsg ? captureTail(st, msgBaseY + msgSpan, { skipMessage: message.id }) : null;
      var msgOwner = ownerOfMessage(st, message.id);
      var msgTarget = msgOwner;
      api.startDrag({
        onMove: function (w, ev) {
          if (!movedMsg && Math.abs(w.y - startWorld.y) < 4) return;
          if (!movedMsg) {
            movedMsg = true;
            api.pushUndo();
          }
          message.y = U.clamp(Math.round(U.snap(w.y - msgGrabOffsetY, 4)), LIFELINE_TOP + 30, 6000);
          if (msgTail) applyTail(st, msgTail, message.y - msgBaseY);
          api.render();
          var fm = participantById(st, message.from);
          var msgCx = fm ? fm.x : message.y;
          var msgCy = message.y + (message.from === message.to ? Math.max(18, message.h || 30) / 2 : 0);
          msgTarget = pickGroupTarget(st, msgCx, msgCy, { id: '__message__', parentId: msgOwner }, !!(ev && ev.altKey));
          var tg = msgTarget && msgTarget !== msgOwner ? st.groups.find(function (g) { return g.id === msgTarget; }) : null;
          if (tg && global.App) global.App.showDropHintBox({ x: tg.x1, y: tg.y1, w: tg.x2 - tg.x1, h: tg.y2 - tg.y1 });
          else if (global.App) global.App.clearDropHint();
        },
        onUp: function () {
          if (global.App) global.App.clearDropHint();
          if (movedMsg) {
            if (msgTarget !== msgOwner) {
              setMessageOwner(st, message.id, msgTarget);
              refreshGroups(st);
            }
            api.persist();
          }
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
      var shiftSelf = !!(e && e.shiftKey);
      var baseSelfY = selfMsg.y;
      var baseSelfH = Math.max(18, selfMsg.h || 30);
      var selfTail = shiftSelf ? captureTail(st, baseSelfY + baseSelfH, { skipMessage: selfMsg.id }) : null;
      api.startDrag({
        onMove: function (w) {
          if (!selfMoved && Math.abs(w.y - selfStart.y) < 3) return;
          if (!selfMoved) {
            selfMoved = true;
            api.pushUndo();
          }
          if (onTop) {
            if (shiftSelf) {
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
          api.render();
        },
        onUp: function (w, ev) {
          if (selfMoved) {
            var selfOwner = ownerOfMessage(st, selfMsg.id);
            var selfP = participantById(st, selfMsg.from);
            var selfTarget = pickGroupTarget(st, selfP ? selfP.x : w.x, selfMsg.y + Math.max(18, selfMsg.h || 30) / 2, { id: '__selfmsg__', parentId: selfOwner }, !!(ev && ev.altKey));
            if (selfTarget !== selfOwner) {
              setMessageOwner(st, selfMsg.id, selfTarget);
              refreshGroups(st);
            }
            api.persist();
          }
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
      var shiftDiv = !!(e && e.shiftKey);
      var baseDivY = divider.y;
      var baseDivY2 = dividerGroup.y2;
      var divTail = shiftDiv ? captureTail(st, baseDivY, { skipDivider: divider.id, skipGroup: dividerGroup.id }) : null;
      api.startDrag({
        onMove: function (w) {
          if (!divMoved && Math.abs(w.y - world.y) < 3) return;
          if (!divMoved) {
            divMoved = true;
            api.pushUndo();
          }
          if (shiftDiv) {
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
          next.y2 = Math.max(next.y2, next.y1 + 50);
          if (resizeGroup.parentId) {
            var parentGroup = st.groups.find(function (x) { return x.id === resizeGroup.parentId; });
            if (parentGroup) {
              var inset = 16;
              next.x1 = Math.max(next.x1, parentGroup.x1 + inset);
              next.x2 = Math.min(next.x2, parentGroup.x2 - inset);
              next.y1 = Math.max(next.y1, parentGroup.y1 + inset);
              next.y2 = Math.min(next.y2, parentGroup.y2 - inset);
              if (next.x2 - next.x1 < 80) next.x2 = Math.min(parentGroup.x2 - inset, next.x1 + 80);
              if (next.y2 - next.y1 < 50) next.y2 = Math.min(parentGroup.y2 - inset, next.y1 + 50);
            }
          }
          resizeGroup.x1 = next.x1;
          resizeGroup.y1 = next.y1;
          resizeGroup.x2 = next.x2;
          resizeGroup.y2 = next.y2;
          resizeGroup.manual = true;
          (resizeGroup.dividers || []).forEach(function (d) {
            d.y = U.clamp(d.y, next.y1 + 20, next.y2 - 12);
          });
          captureMessages(st, resizeGroup);
          api.render();
        },
        onUp: function () {
          if (resized) {
            snapGroupEdgeToChildren(st, resizeGroup, sideName, baseRect.y1, baseRect.y2);
            clampGroupToParent(st, resizeGroup);
            adoptContainedGroups(st, resizeGroup);
            captureMessages(st, resizeGroup);
            refreshGroups(st);
            api.persist();
          }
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
      var startW = grp.x2 - grp.x1;
      var startH = grp.y2 - grp.y1;
      var movingGroups = [grp].concat(descendantGroups(st, grp));
      var groupOrigins = movingGroups.map(function (g) { return { g: g, x1: g.x1, x2: g.x2, y1: g.y1, y2: g.y2 }; });
      var msgOrigins = allMessagesInGroup(st, grp).map(function (m) { return { m: m, y: m.y }; });
      var divOrigins = [];
      movingGroups.forEach(function (g) {
        (g.dividers || []).forEach(function (d) { divOrigins.push({ d: d, y: d.y }); });
      });
      var baseY1 = grp.y1;
      var baseY2 = grp.y2;
      var shiftGrp = !!(e && e.shiftKey);
      var grpTail = shiftGrp ? captureTail(st, baseY2, { skipGroup: grp.id }) : null;
      var dropTarget = grp.parentId || null;
      api.startDrag({
        onMove: function (w, ev) {
          var rawY = w.y - groupStart.y;
          if (!groupMoved && Math.abs(rawY) < 3) return;
          if (!groupMoved) {
            groupMoved = true;
            api.pushUndo();
          }
          var dy = Math.round(rawY);
          msgOrigins.forEach(function (o) { o.m.y = o.y + dy; });
          divOrigins.forEach(function (o) { o.d.y = o.y + dy; });
          groupOrigins.forEach(function (o) {
            o.g.y1 = o.y1 + dy;
            o.g.y2 = o.y2 + dy;
          });
          if (grpTail) applyTail(st, grpTail, dy);
          api.render();
          dropTarget = pickGroupTarget(st, w.x, w.y, grp, !!(ev && ev.altKey));
          var targetGroup = dropTarget && dropTarget !== (grp.parentId || null) ? st.groups.find(function (g) { return g.id === dropTarget; }) : null;
          if (targetGroup && global.App) global.App.showDropHintBox({ x: targetGroup.x1, y: targetGroup.y1, w: targetGroup.x2 - targetGroup.x1, h: targetGroup.y2 - targetGroup.y1 });
          else if (global.App) global.App.clearDropHint();
        },
        onUp: function () {
          if (global.App) global.App.clearDropHint();
          if (groupMoved) {
            if (dropTarget !== (grp.parentId || null)) {
              grp.parentId = dropTarget || null;
              refreshGroups(st);
            }
            grp.x2 = grp.x1 + startW;
            grp.y2 = grp.y1 + startH;
            api.persist();
          }
          api.render();
        }
      });

      return true;
    }

    return true;
  }

  var GROUP_DEFAULT_H = 160;
  var GROUP_INSERT_GAP = 24;

  function createNoteAt(world, api) {
    var st = api.state();
    var best = null;
    var bestDist = Infinity;
    (st.participants || []).forEach(function (p) {
      var d = Math.abs(p.x - world.x);
      if (d < bestDist) { bestDist = d; best = p; }
    });
    var id = U.uid('note');
    api.mutate(function (s) {
      s.notes = s.notes || [];
      s.notes.push({
        id: id,
        kind: 'over',
        participants: best ? [best.id] : [],
        text: '备注',
        y: Math.max(LIFELINE_TOP + 10, Math.round(world.y)),
        groupId: null
      });
      refreshGroups(s);
    });
    api.select({ kind: 'note', id: id });
    setTimeout(function () { api.edit('note', id); }, 0);
  }

  function createRectAt(world, api) {
    var st = api.state();
    var xs = (st.participants || []).map(function (p) { return p.x; });
    var x1 = xs.length ? Math.min.apply(null, xs) - 100 : 80;
    var x2 = xs.length ? Math.max.apply(null, xs) + 100 : 900;
    var y1 = Math.max(LIFELINE_TOP + 10, Math.round(world.y - 150));
    api.mutate(function (s) {
      s.rects = s.rects || [];
      var id = U.uid('rect');
      s.rects.push({ id: id, colorKey: 0, color: RECT_EXPORT_COLORS[0], x1: x1, y1: y1, x2: x2, y2: y1 + 300, z: s.rects.length });
      api.select({ kind: 'rect', id: id });
    });
  }

  function createGroupAt(world, api, parentGroup, forcedType) {
    var st = api.state();
    var H = GROUP_DEFAULT_H;
    var GAP = GROUP_INSERT_GAP;
    var parent = parentGroup ? st.groups.find(function (g) { return g.id === parentGroup.id; }) : null;
    var skip = new Set();
    if (parent) {
      var cur = parent;
      var guardP = 0;
      while (cur && guardP++ < 50) { skip.add(cur.id); cur = st.groups.find(function (g) { return g.id === cur.parentId; }); }
    }
    var minY = parent ? parent.y1 + 22 : LIFELINE_TOP + 20;
    var y0 = U.snap(Math.max(minY, world.y), 2);

    function aboveBottom(y) {
      var bottom = -Infinity;
      (st.messages || []).forEach(function (m) {
        var mh = m.from === m.to ? Math.max(18, m.h || 30) : 0;
        var top = m.y;
        var b = m.y + mh;
        if (top < y - 0.5 && b > y - 0.5) bottom = Math.max(bottom, b);
      });
      (st.groups || []).forEach(function (g) {
        if (skip.has(g.id)) return;
        if (g.y1 < y - 0.5 && g.y2 > y - 0.5) bottom = Math.max(bottom, g.y2);
      });
      (st.groups || []).forEach(function (g) {
        (g.dividers || []).forEach(function (d) {
          if (d.y < y - 0.5 && d.y > bottom) {
            // 分割线属于分组，分组本身已经参与判断
          }
        });
      });
      return bottom;
    }

    // 避让上方：若插入点落在已有要素内部，向下退到该要素之后
    for (var guard = 0; guard < 20; guard++) {
      var bottom = aboveBottom(y0);
      if (!isFinite(bottom)) break;
      y0 = U.snap(bottom + GAP, 2);
    }

    var shift = H + GAP;
    var xs = (st.participants || []).map(function (p) { return p.x; });
    var x1, x2;
    if (parent) {
      x1 = parent.x1 + 16;
      x2 = parent.x2 - 16;
      if (x2 - x1 < 240) {
        var pcx = (parent.x1 + parent.x2) / 2;
        x1 = pcx - 120;
        x2 = pcx + 120;
      }
    } else if (xs.length) {
      x1 = Math.min.apply(null, xs) - 100;
      x2 = Math.max.apply(null, xs) + 100;
    } else {
      x1 = world.x - 300;
      x2 = world.x + 300;
    }
    if (x2 - x1 < 420) {
      var cx = (x1 + x2) / 2;
      x1 = cx - 210;
      x2 = cx + 210;
    }

    var newId = U.uid('grp');
    api.mutate(function (s) {
      (s.messages || []).forEach(function (m) { if (m.y >= y0 - 0.5) m.y += shift; });
      (s.groups || []).forEach(function (g) {
        if (g.y1 >= y0 - 0.5) {
          g.y1 += shift;
          g.y2 += shift;
          (g.dividers || []).forEach(function (d) { d.y += shift; });
        }
      });
      if (parent) {
        var pg = s.groups.find(function (g) { return g.id === parent.id; });
        if (pg) pg.manual = true;
      }
      s.groups.push({
        id: newId,
        parentId: parent ? parent.id : null,
        text: '',
        type: forcedType || 'alt',
        x1: x1,
        y1: y0,
        x2: x2,
        y2: y0 + H,
        z: nextGroupZ(s),
        pad: { l: DEFAULT_GROUP_PAD.l, r: DEFAULT_GROUP_PAD.r, t: DEFAULT_GROUP_PAD.t, b: DEFAULT_GROUP_PAD.b },
        dividers: [],
        msgIds: []
      });
      refreshGroups(s);
    });
    api.select({ kind: 'group', id: newId });
    api.toast(global.I18n.t('已创建分组'));
  }

  var DEFAULT_GROUP_PAD = { l: 100, r: 100, t: 54, b: 42 };

  function childGroups(st, parentId) {
    return (st.groups || []).filter(function (g) { return (g.parentId || null) === (parentId || null); });
  }

  function descendantGroups(st, root) {
    var out = [];
    childGroups(st, root.id).forEach(function (g) {
      out.push(g);
      out = out.concat(descendantGroups(st, g));
    });
    return out;
  }

  function nextGroupZ(st) {
    var z = 0;
    (st.groups || []).forEach(function (g) { z = Math.max(z, Number(g.z) || 0); });
    return z + 1;
  }

  function groupOrder(st, a, b) {
    return groupDepth(st, a) - groupDepth(st, b) || (Number(a.z) || 0) - (Number(b.z) || 0) || a.y1 - b.y1;
  }

  function clampGroupToParent(st, g) {
    if (!g.parentId) return;
    var parent = (st.groups || []).find(function (x) { return x.id === g.parentId; });
    if (!parent) return;
    var inset = 16;
    g.x1 = Math.max(g.x1, parent.x1 + inset);
    g.x2 = Math.min(g.x2, parent.x2 - inset);
    g.y1 = Math.max(g.y1, parent.y1 + inset);
    g.y2 = Math.min(g.y2, parent.y2 - inset);
    if (g.x2 - g.x1 < 80) g.x2 = Math.min(parent.x2 - inset, g.x1 + 80);
    if (g.y2 - g.y1 < 50) g.y2 = Math.min(parent.y2 - inset, g.y1 + 50);
  }

  function adoptContainedGroups(st, g) {
    (st.groups || []).forEach(function (other) {
      if (other.id === g.id) return;
      if (other.parentId && other.parentId !== g.id) return;
      if (other.x1 >= g.x1 - 1 && other.x2 <= g.x2 + 1 && other.y1 >= g.y1 - 1 && other.y2 <= g.y2 + 1) {
        other.parentId = g.id;
      }
    });
  }

  function snapGroupEdgeToChildren(st, g, side, baseY1, baseY2) {
    var gap = 8;
    var kids = childGroups(st, g.id);
    for (var round = 0; round < 8; round++) {
      var changed = false;
      kids.forEach(function (child) {
        if (side.indexOf('n') >= 0 && g.y1 > child.y1 - 0.5 && g.y1 < child.y2 + 0.5) {
          g.y1 = g.y1 > baseY1 ? child.y2 + gap : child.y1 - gap;
          changed = true;
        }
        if (side.indexOf('s') >= 0 && g.y2 > child.y1 - 0.5 && g.y2 < child.y2 + 0.5) {
          g.y2 = g.y2 < baseY2 ? child.y1 - gap : child.y2 + gap;
          changed = true;
        }
      });
      if (!changed) break;
    }
    if (g.y2 - g.y1 < 50) {
      var cy = (g.y1 + g.y2) / 2;
      g.y1 = cy - 25;
      g.y2 = cy + 25;
    }
    // 被新边界留在外面的一级子分组提升到父级，避免出现“子组在父组外但仍是其子级”
    kids.forEach(function (child) {
      if (child.y1 < g.y1 - 0.5 || child.y2 > g.y2 + 0.5) child.parentId = g.parentId || null;
    });
  }

  function noteBox(st, n) {
    var ids = n.participants || [];
    var xs = [];
    ids.forEach(function (pid) {
      var p = participantById(st, pid);
      if (p) xs.push(p.x);
    });
    var width = n.w ? Math.max(120, Number(n.w)) : 200;
    var x;
    if (n.kind === 'left' && xs.length) {
      x = xs[0] - width - 30;
    } else if (n.kind === 'right' && xs.length) {
      x = xs[0] + 30;
    } else if (xs.length) {
      var minX = Math.min.apply(null, xs);
      var maxX = Math.max.apply(null, xs);
      width = n.w ? Math.max(120, Number(n.w)) : Math.max(200, Math.min(460, maxX - minX + 120));
      x = (minX + maxX) / 2 - width / 2;
    } else {
      x = 300;
    }
    var lines = U.wrapText(n.text || '备注', width - 24, 12.5, 500);
    var height = n.h ? Math.max(38, Number(n.h)) : Math.max(38, lines.length * 17 + 20);
    var anchorX = n.x != null ? Number(n.x) : x + (Number(n.dx) || 0);
    return { x: anchorX, y: n.y, w: width, h: height, lines: lines };
  }

  function groupMenuIcon(type, withPlus) {
    var colors = (U.palette().seqGroup || {})[type] || {};
    var c = colors.tag || U.palette().accent || '#2f6fed';
    var svg = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.8" y="4.2" width="14.4" height="11.6" rx="2" fill="' + c + '" fill-opacity="0.12" stroke="' + c + '" stroke-width="1.5"/></svg>';
    return withPlus && U.menuIconWithPlus ? U.menuIconWithPlus(svg, c) : svg;
  }

  function groupDepth(st, g) {
    var depth = 0;
    var guard = 0;
    var cur = g;
    while (cur && cur.parentId && guard++ < 50) {
      var parent = (st.groups || []).find(function (x) { return x.id === cur.parentId; });
      if (!parent) break;
      depth++;
      cur = parent;
    }
    return depth;
  }

  function allMessagesInGroup(st, g) {
    var ids = new Set(g.msgIds || []);
    descendantGroups(st, g).forEach(function (child) {
      (child.msgIds || []).forEach(function (id) { ids.add(id); });
    });
    return (st.messages || []).filter(function (m) { return ids.has(m.id); });
  }

  function ownerOfMessage(st, id) {
    var g = (st.groups || []).find(function (x) { return (x.msgIds || []).indexOf(id) >= 0; });
    return g ? g.id : null;
  }

  function setMessageOwner(st, id, targetId) {
    (st.groups || []).forEach(function (g) {
      g.msgIds = (g.msgIds || []).filter(function (mid) { return mid !== id; });
    });
    if (targetId) {
      var g = (st.groups || []).find(function (x) { return x.id === targetId; });
      if (g) {
        g.msgIds = g.msgIds || [];
        g.msgIds.push(id);
      }
    }
  }

  function groupContainsPoint(g, x, y) {
    return x >= g.x1 && x <= g.x2 && y >= g.y1 && y <= g.y2;
  }

  function pickGroupTarget(st, x, y, dragged, alt) {
    var stickyId = dragged.parentId || null;
    var sticky = stickyId ? (st.groups || []).find(function (g) { return g.id === stickyId; }) : null;
    if (!alt && sticky && groupContainsPoint(sticky, x, y)) {
      var nested = (st.groups || []).filter(function (g) {
        return g.id !== dragged.id && g.parentId === sticky.id && groupContainsPoint(g, x, y);
      });
      if (nested.length) {
        nested.sort(function (a, b) { return (a.x2 - a.x1) * (a.y2 - a.y1) - (b.x2 - b.x1) * (b.y2 - b.y1); });
        return nested[0].id;
      }
      return sticky.id;
    }
    var exclude = new Set([dragged.id]);
    descendantGroups(st, dragged).forEach(function (g) { exclude.add(g.id); });
    var list = [];
    (st.groups || []).forEach(function (g, index) {
      if (exclude.has(g.id) || !groupContainsPoint(g, x, y)) return;
      list.push({ g: g, index: index, z: Number(g.z) || 0, area: Math.max(1, (g.x2 - g.x1) * (g.y2 - g.y1)) });
    });
    list.sort(function (a, b) {
      if (a.area !== b.area) return a.area - b.area;
      if (a.z !== b.z) return b.z - a.z;
      return b.index - a.index;
    });
    if (alt && list.length) {
      list.sort(function (a, b) { return b.index - a.index; });
    }
    return list.length ? list[0].g.id : null;
  }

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
      var owner = ownerOfMessage(st, m.id);
      // 先到先得：其它分组已有的消息不被抢走；只接纳无主消息和本组已有消息
      if (owner && owner !== g.id) return;
      var a = participantById(st, m.from);
      var b = participantById(st, m.to);
      if (!a || !b) return;
      var mh = m.from === m.to ? Math.max(18, m.h || 30) : 0;
      if (a.x >= g.x1 - 6 && a.x <= g.x2 + 6 && m.y >= g.y1 - 6 && m.y + mh <= g.y2 + 6) {
        ids.push(m.id);
      }
    });
    g.msgIds = ids;
  }

  function refreshGroups(st) {
    var groups = st.groups || [];
    var ordered = groups.slice().sort(function (a, b) { return groupDepth(st, b) - groupDepth(st, a); });
    ordered.forEach(function (g) {
      var inside = groupMessages(st, g);
      var kids = childGroups(st, g.id);
      if (!inside.length && !kids.length) {
        (g.dividers || []).forEach(function (d) { d.y = U.clamp(d.y, g.y1 + 20, g.y2 - 12); });
        return;
      }
      var p = groupPad(g);
      var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      inside.forEach(function (m) {
        var a = participantById(st, m.from);
        var b = participantById(st, m.to);
        if (a) x1 = Math.min(x1, a.x - p.l);
        if (b) x1 = Math.min(x1, b.x - p.l);
        if (a) x2 = Math.max(x2, a.x + p.r);
        if (b) x2 = Math.max(x2, b.x + p.r);
        y1 = Math.min(y1, m.y - p.t);
        y2 = Math.max(y2, m.y + p.b);
      });
      kids.forEach(function (child) {
        x1 = Math.min(x1, child.x1 - 16);
        y1 = Math.min(y1, child.y1 - 16);
        x2 = Math.max(x2, child.x2 + 16);
        y2 = Math.max(y2, child.y2 + 16);
      });
      if (!isFinite(x1)) return;
      var want = { x1: x1, y1: y1, x2: x2, y2: y2 };
      if (want.y2 - want.y1 < 60) {
        var cy = (want.y1 + want.y2) / 2;
        want.y1 = cy - 30;
        want.y2 = cy + 30;
      }
      if (g.manual) {
        want.x1 = Math.min(want.x1, g.x1);
        want.y1 = Math.min(want.y1, g.y1);
        want.x2 = Math.max(want.x2, g.x2);
        want.y2 = Math.max(want.y2, g.y2);
      }
      if (g.pinX) {
        g.y1 = Math.round(want.y1);
        g.y2 = Math.round(want.y2);
      } else {
        g.x1 = Math.round(want.x1);
        g.y1 = Math.round(want.y1);
        g.x2 = Math.round(want.x2);
        g.y2 = Math.round(want.y2);
      }
      (g.dividers || []).forEach(function (d) { d.y = U.clamp(d.y, g.y1 + 20, g.y2 - 12); });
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
      var doomed = (st.groups || []).find(function (g) { return g.id === id; });
      var promoteTo = doomed ? (doomed.parentId || null) : null;
      (st.groups || []).forEach(function (g) { if (g.parentId === id) g.parentId = promoteTo; });
      st.groups = st.groups.filter(function (g) { return g.id !== id; });
    } else if (kind === 'divider') {
      (st.groups || []).forEach(function (g) {
        g.dividers = (g.dividers || []).filter(function (d) { return d.id !== id; });
      });
    } else if (kind === 'note') {
      st.notes = (st.notes || []).filter(function (n) { return n.id !== id; });
    } else if (kind === 'rect') {
      st.rects = (st.rects || []).filter(function (r) { return r.id !== id; });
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
    if (kind === 'note') {
      var note = (st.notes || []).find(function (n) { return n.id === id; });
      if (!note) return null;
      var nb = noteBox(st, note);
      return {
        box: { x: nb.x + 6, y: nb.y + 4, w: Math.max(80, nb.w - 12), h: nb.h - 8 },
        text: note.text,
        apply: function (v) { note.text = v || '备注'; }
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
        { label: '创建分组', children: [['alt', '分支'], ['loop', '循环'], ['par', '并行'], ['opt', '可选']].map(function (pair) {
          return { label: pair[0] + ' ' + global.I18n.t(pair[1]), icon: groupMenuIcon(pair[0], true), action: function () { createGroupAt(world, api, null, pair[0]); } };
        }) },
        { sep: true },
        { label: '添加备注', action: function () { createNoteAt(world, api); } },
        { label: '添加阶段框', action: function () { createRectAt(world, api); } },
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
        { label: '删除参与者', danger: true, action: function () { api.deleteObject('participant', p.id); } }
      ];
    }

    if (kind === 'message' || kind === 'selfmsg') {
      var m = st.messages.find(function (x) { return x.id === hit.id; });
      if (!m) return [];
      return [
        {
          label: m.dashed ? '设为实线' : '设为虚线',
          icon: m.dashed ? U.menuIcons.lineSolid : U.menuIcons.lineDashed,
          action: function () {
            api.mutate(function () { m.dashed = !m.dashed; });
          }
        },
        {
          label: '上移',
          action: function () {
            api.mutate(function (s) {
              m.y = Math.max(LIFELINE_TOP + 30, m.y - 16);
              refreshGroups(s);
            });
          }
        },
        {
          label: '下移',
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

    if (kind === 'note') {
      var note = (st.notes || []).find(function (n) { return n.id === hit.id; });
      if (!note) return [];
      return [
        { label: '删除', danger: true, action: function () { api.deleteObject('note', note.id); } }
      ];
    }

    if (kind === 'rect-bg') {
      var rb = (st.rects || []).find(function (r) { return r.id === hit.id; });
      if (!rb) return [];
      var rectPalette = (U.palette() || {}).seqRectColors || [];
      var rbItems = [];
      for (var ri = 0; ri < 5; ri++) {
        (function (idx) {
          rbItems.push({
            label: global.I18n.t('阶段色 %s', idx + 1),
            swatch: rectPalette[idx] || RECT_EXPORT_COLORS[idx],
            active: rectColorKey(rb) === idx,
            action: function () {
              api.mutate(function (state) {
                var r = (state.rects || []).find(function (x) { return x.id === hit.id; });
                if (!r) return;
                r.colorKey = idx;
                r.color = RECT_EXPORT_COLORS[idx];
              });
            }
          });
        })(ri);
      }
      rbItems.push({ sep: true });
      rbItems.push({
        label: '阶段框置于顶层',
        active: !!rb.aboveGroups,
        action: function () { api.mutate(function (state) { var r = (state.rects || []).find(function (x) { return x.id === hit.id; }); if (r) r.aboveGroups = true; }); }
      });
      rbItems.push({
        label: '阶段框置于底层',
        active: !rb.aboveGroups,
        action: function () { api.mutate(function (state) { var r = (state.rects || []).find(function (x) { return x.id === hit.id; }); if (r) r.aboveGroups = false; }); }
      });
      rbItems.push({ sep: true });
      rbItems.push({ label: '删除', danger: true, action: function () { api.deleteObject('rect', hit.id); } });
      return rbItems;
    }

    if (kind === 'block') {
      var block = blockInfo(st, hit.id);
      if (!block) return [];
      var blockItems = [];
      if (block.divider) {
        blockItems.push({ label: '删除分割线', danger: true, action: function () { api.deleteObject('divider', block.divider.id); } });
      } else if (canDivide(block.group)) {
        blockItems.push({
          label: '添加分割线',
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
      var createChildren = [['alt', '分支'], ['loop', '循环'], ['par', '并行'], ['opt', '可选']].map(function (pair) {
        return { label: pair[0] + ' ' + global.I18n.t(pair[1]), icon: groupMenuIcon(pair[0], true), action: function () { createGroupAt(world, api, g, pair[0]); } };
      });
      var typeChildren = [['loop', '循环'], ['alt', '分支'], ['par', '并行'], ['opt', '可选']].map(function (pair) {
        return {
          label: pair[0] + ' ' + global.I18n.t(pair[1]),
          icon: groupMenuIcon(pair[0], false),
          active: gType === pair[0],
          action: function () {
            api.mutate(function (s) {
              var gg = s.groups.find(function (x) { return x.id === g.id; });
              if (gg) gg.type = pair[0];
            });
          }
        };
      });

      var items = [
        { label: '创建子分组', icon: U.menuIconWithPlus(U.menuIcons.group), children: createChildren },
        { label: '分组类型', icon: U.menuIcons.group, children: typeChildren },
        { label: '置于顶层', action: function () { api.mutate(function (s) { var gg = s.groups.find(function (x) { return x.id === g.id; }); if (gg) gg.z = nextGroupZ(s); }); } },
        { label: '置于底层', action: function () { api.mutate(function (s) { var gg = s.groups.find(function (x) { return x.id === g.id; }); if (!gg) return; var zs = s.groups.filter(function (x) { return x.id !== g.id; }).map(function (x) { return Number(x.z) || 0; }); gg.z = (zs.length ? Math.min.apply(null, zs) : 0) - 1; }); } },
        { sep: true },
        { label: '添加分割线', disabled: !canDivide(g), action: function () { api.mutate(function (s) { var gg = s.groups.find(function (x) { return x.id === g.id; }); if (!gg) return; addDivider(s, gg, world.y); }); api.toast('已添加分割线，可拖动调整位置'); } }
      ];
      var stage = (st.rects || []).find(function (r) {
        var cx = (g.x1 + g.x2) / 2;
        var cy = (g.y1 + g.y2) / 2;
        return cx >= r.x1 && cx <= r.x2 && cy >= r.y1 && cy <= r.y2;
      });
      if (stage) {
        items.push({ label: '选中所属阶段框', action: function () { api.select({ kind: 'rect', id: stage.id }); } });
        items.push({ label: '阶段框置于顶层', action: function () { api.mutate(function (s) { var r = (s.rects || []).find(function (x) { return x.id === stage.id; }); if (r) r.aboveGroups = true; }); } });
        items.push({ label: '阶段框置于底层', action: function () { api.mutate(function (s) { var r = (s.rects || []).find(function (x) { return x.id === stage.id; }); if (r) r.aboveGroups = false; }); } });
      }
      items.push({ sep: true });
      items.push({ label: '删除分组', danger: true, action: function () { api.deleteObject('group', g.id); } });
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
    var MSG_GAP = 64;
    var GROUP_GAP = 20;
    st.participants.forEach(function (p, i) { p.x = 176 + i * LANE_W; });

    var groups = st.groups || [];
    var notes = st.notes || [];
    var byId = {};
    groups.forEach(function (g) { byId[g.id] = g; });

    function noteSlots(n) {
      var b = noteBox(st, n);
      return Math.max(1, Math.ceil((b.h + 12) / MSG_GAP));
    }
    function noteOwner(n) {
      var b = noteBox(st, n);
      var points = (n.participants || []).map(function (pid) {
        var p = participantById(st, pid);
        return p ? { x: p.x, y: n.y } : null;
      }).filter(Boolean);
      if (!points.length) points = [{ x: b.x + b.w / 2, y: b.y + b.h / 2 }];
      var best = null;
      groups.forEach(function (g) {
        var hit = points.some(function (pt) {
          return pt.x >= g.x1 && pt.x <= g.x2 && pt.y >= g.y1 && pt.y <= g.y2;
        });
        if (!hit) return;
        if (!best || (g.x2 - g.x1) * (g.y2 - g.y1) < (best.x2 - best.x1) * (best.y2 - best.y1)) best = g;
      });
      return best ? best.id : null;
    }

    var ownerOfNote = {};
    notes.forEach(function (n) { ownerOfNote[n.id] = noteOwner(n); });
    var children = {};
    groups.forEach(function (g) {
      var pid = g.parentId || '';
      (children[pid] = children[pid] || []).push(g);
    });
    function directMessages(g) {
      var ids = g.msgIds || [];
      return st.messages.filter(function (m) { return ids.indexOf(m.id) >= 0; });
    }
    function itemsFor(groupId) {
      var items = [];
      if (groupId) {
        directMessages(byId[groupId]).forEach(function (m) { items.push({ y: m.y, msg: m }); });
      } else {
        st.messages.forEach(function (m) { if (!ownerOfMessage(st, m.id)) items.push({ y: m.y, msg: m }); });
      }
      (children[groupId || ''] || []).forEach(function (g) { items.push({ y: g.y1, group: g }); });
      notes.forEach(function (n) {
        if ((ownerOfNote[n.id] || '') === (groupId || '')) items.push({ y: n.y, note: n });
      });
      return items.sort(function (a, b) { return a.y - b.y; });
    }
    var itemMap = {};
    groups.forEach(function (g) { itemMap[g.id] = itemsFor(g.id); });
    itemMap[''] = itemsFor(null);

    var dividerTargets = {};
    groups.forEach(function (g) {
      var ms = directMessages(g).slice().sort(function (a, b) { return a.y - b.y; });
      (g.dividers || []).slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (d) {
        var target = null;
        for (var mi = 0; mi < ms.length; mi++) {
          if (ms[mi].y > d.y + 1) { target = ms[mi]; break; }
        }
        dividerTargets[d.id] = target ? target.id : null;
      });
    });

    var rects = st.rects || [];
    var rectBuckets = rects.map(function () { return { msgs: [], notes: [] }; });
    function rectIndexFor(y) {
      var candidates = [];
      rects.forEach(function (r, i) {
        if (y >= r.y1 && y <= r.y2) candidates.push(i);
      });
      var pool = candidates.length ? candidates : rects.map(function (r, i) { return i; });
      var best = -1;
      var dist = Infinity;
      pool.forEach(function (i) {
        var r = rects[i];
        var c = (r.y1 + r.y2) / 2;
        var d = Math.abs(c - y);
        if (d < dist) { dist = d; best = i; }
      });
      return best;
    }
    if (rects.length) {
      st.messages.forEach(function (m) {
        var ri = rectIndexFor(m.y);
        if (ri >= 0) rectBuckets[ri].msgs.push(m);
      });
      (st.notes || []).forEach(function (n) {
        var ri = rectIndexFor(n.y);
        if (ri >= 0) rectBuckets[ri].notes.push(n);
      });
    }

    function layoutGroupX(g) {
      var pad = groupPad(g);
      var x1 = Infinity, x2 = -Infinity;
      directMessages(g).forEach(function (m) {
        var a = participantById(st, m.from);
        var b = participantById(st, m.to);
        if (a) { x1 = Math.min(x1, a.x - pad.l); x2 = Math.max(x2, a.x + pad.r); }
        if (b) { x1 = Math.min(x1, b.x - pad.l); x2 = Math.max(x2, b.x + pad.r); }
      });
      (children[g.id] || []).forEach(function (cg) {
        x1 = Math.min(x1, cg.x1 - 16);
        x2 = Math.max(x2, cg.x2 + 16);
      });
      notes.forEach(function (n) {
        if (ownerOfNote[n.id] !== g.id) return;
        var nb = noteBox(st, n);
        x1 = Math.min(x1, nb.x - 16);
        x2 = Math.max(x2, nb.x + nb.w + 16);
      });
      if (!isFinite(x1)) {
        x1 = g.x1;
        x2 = g.x2;
      }
      g.x1 = Math.round(x1);
      g.x2 = Math.round(x2);
    }

    function layoutGroup(g, top) {
      var pad = groupPad(g);
      g.y1 = top;
      var cursor = top + pad.t;
      var lastBottom = cursor;
      var items = itemMap[g.id] || [];
      items.forEach(function (item) {
        if (item.msg) {
          item.msg.y = cursor;
          lastBottom = cursor;
          cursor += MSG_GAP;
        } else if (item.note) {
          item.note.y = cursor;
          var nh = noteBox(st, item.note).h;
          lastBottom = cursor + nh;
          cursor += noteSlots(item.note) * MSG_GAP;
        } else {
          layoutGroup(item.group, cursor);
          cursor = item.group.y2 + GROUP_GAP;
          lastBottom = item.group.y2;
        }
      });
      g.y2 = Math.round(Math.max(g.y1 + 80, lastBottom + pad.b));
      layoutGroupX(g);
      (g.dividers || []).forEach(function (d) {
        var targetId = dividerTargets[d.id];
        var target = targetId ? st.messages.find(function (m) { return m.id === targetId; }) : null;
        d.y = target ? target.y - 52 : g.y2 - 24;
      });
    }

    var rootCursor = 190;
    (itemMap[''] || []).forEach(function (item) {
      if (item.msg) {
        item.msg.y = rootCursor;
        rootCursor += MSG_GAP;
      } else if (item.note) {
        item.note.y = rootCursor;
        rootCursor += noteSlots(item.note) * MSG_GAP;
      } else {
        layoutGroup(item.group, rootCursor);
        rootCursor = item.group.y2 + GROUP_GAP;
      }
    });

    groups.forEach(function (g) { g.manual = false; });

    var lastBottom = -Infinity;
    rects.forEach(function (r, i) {
      var entry = rectBuckets[i];
      var ys = entry.msgs.map(function (m) { return m.y; }).concat(entry.notes.map(function (n) { return n.y + (n.h || 50); }));
      if (!ys.length) return;
      var top = Math.min.apply(null, ys) - 28;
      var bottom = Math.max.apply(null, ys) + 28;
      if (isFinite(lastBottom) && top < lastBottom + 8) top = lastBottom + 8;
      r.y1 = Math.round(top);
      r.y2 = Math.round(Math.max(bottom, top + 80));
      lastBottom = r.y2;
    });
  }

  function mermaid(st) {
    var idMap = new Map();
    var lines = ['sequenceDiagram'];
    if (st.autonumber !== false) lines.push('  autonumber');
    (st.participants || []).forEach(function (p, i) {
      var id = 'p' + (i + 1);
      idMap.set(p.id, id);
      lines.push('  participant ' + id + ' as ' + U.mermaidText(p.name));
    });

    var groups = st.groups || [];
    var sorted = sortedMessages(st);
    var groupOf = new Map();
    groups.forEach(function (g) {
      (g.msgIds || []).forEach(function (mid) { groupOf.set(mid, g.id); });
    });
    var children = {};
    groups.forEach(function (g) {
      var pid = g.parentId || '';
      (children[pid] = children[pid] || []).push(g);
    });

    function msgLine(m, indent) {
      var from = idMap.get(m.from);
      var to = idMap.get(m.to);
      if (!from || !to) return null;
      return '  '.repeat(indent) + from + (m.dashed ? '-->>' : '->>') + to + ': ' + U.mermaidText(m.text || global.I18n.t('消息'));
    }

    function noteLine(n, indent) {
      var ps = (n.participants || []).map(function (pid) { return idMap.get(pid); }).filter(Boolean);
      if (!ps.length) return null;
      var where = n.kind === 'left' ? 'left of ' + ps[0] : n.kind === 'right' ? 'right of ' + ps[0] : 'over ' + ps.join(',');
      return '  '.repeat(indent) + 'Note ' + where + ': ' + U.mermaidText(n.text || '备注');
    }

    function noteExportOwner(n) {
      var points = (n.participants || []).map(function (pid) {
        var p = st.participants.find(function (x) { return x.id === pid; });
        return p ? { x: p.x, y: n.y } : null;
      }).filter(Boolean);
      if (!points.length) {
        var b = noteBox(st, n);
        points = [{ x: b.x + b.w / 2, y: b.y + b.h / 2 }];
      }
      var best = null;
      (st.groups || []).forEach(function (g) {
        var hit = points.some(function (pt) {
          return pt.x >= g.x1 && pt.x <= g.x2 && pt.y >= g.y1 && pt.y <= g.y2;
        });
        if (!hit) return;
        if (!best || (g.x2 - g.x1) * (g.y2 - g.y1) < (best.x2 - best.x1) * (best.y2 - best.y1)) best = g;
      });
      return best ? best.id : null;
    }

    function emitGroup(g, indent, out) {
      var pad = '  '.repeat(indent);
      var legacyRect = legacyRectColor(g);
      var gType = groupType(g);
      var title = groupTitle(g);
      if (legacyRect) out.push(pad + 'rect ' + legacyRect);
      else out.push(pad + gType + (title ? ' ' + U.mermaidText(title) : ''));
      var divs = !legacyRect && canDivide(g) ? dividerY(g) : [];
      var divKeyword = gType === 'par' ? 'and' : 'else';
      var di = 0;
      var pushDivider = function (d) {
        var dt = dividerTitle(d);
        out.push(pad + divKeyword + (dt ? ' ' + U.mermaidText(dt) : ''));
      };
      var direct = sorted.filter(function (m) { return groupOf.get(m.id) === g.id; });
      var kids = (children[g.id] || []).slice().sort(function (a, b) { return a.y1 - b.y1; });
      var items = [];
      direct.forEach(function (m) { items.push({ y: m.y, msg: m }); });
      kids.forEach(function (child) { items.push({ y: child.y1, group: child }); });
      items.sort(function (a, b) { return a.y - b.y; });
      items.forEach(function (item) {
        while (di < divs.length && item.y > divs[di].y) {
          pushDivider(divs[di]);
          di++;
        }
        if (item.msg) {
          var line = msgLine(item.msg, indent + 1);
          if (line) out.push(line);
        } else if (item.note) {
          var nl = noteLine(item.note, indent + 1);
          if (nl) out.push(nl);
        } else {
          emitGroup(item.group, indent + 1, out);
        }
      });
      while (di < divs.length) {
        pushDivider(divs[di]);
        di++;
      }
      out.push(pad + 'end');
    }

    var roots = (children[''] || []).slice();
    var items = [];
    sorted.forEach(function (m) {
      if (!groupOf.get(m.id)) items.push({ y: m.y, msg: m });
    });
    roots.forEach(function (g) { items.push({ y: g.y1, group: g }); });
    (st.notes || []).forEach(function (n) {
      if (!noteExportOwner(n)) items.push({ y: n.y, note: n });
    });
    items.sort(function (a, b) { return a.y - b.y; });
    var rects = (st.rects || []).slice().sort(function (a, b) { return a.y1 - b.y1; });
    var openRects = [];
    items.forEach(function (item) {
      var endY = item.msg ? item.msg.y + (item.msg.from === item.msg.to ? Math.max(18, item.msg.h || 30) : 0)
        : item.note ? item.note.y + 50
        : item.group.y2;
      openRects.slice().forEach(function (r) {
        if (r.y2 < item.y - 0.5) {
          lines.push('  end');
          openRects.splice(openRects.indexOf(r), 1);
        }
      });
      rects.forEach(function (r) {
        if (openRects.indexOf(r) >= 0) return;
        if (r.y1 <= item.y + 0.5 && r.y2 >= endY - 0.5) {
          lines.push('  rect ' + rectExportColor(r));
          openRects.push(r);
        }
      });
      if (item.msg) {
        var line = msgLine(item.msg, 1);
        if (line) lines.push(line);
      } else if (item.note) {
        var nl = noteLine(item.note, 1);
        if (nl) lines.push(nl);
      } else {
        emitGroup(item.group, 1, lines);
      }
    });
    while (openRects.length) { lines.push('  end'); openRects.pop(); }

    return lines.join(String.fromCharCode(10));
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
        { id: 'sm-8', from: 'sp-gateway', to: 'sp-client', y: 620, text: '下单成功', dashed: true }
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
        },
        {
          id: 'sg-opt',
          text: '下单结果',
          type: 'opt',
          x1: 500,
          y1: 442,
          x2: 760,
          y2: 560,
          pad: { l: 90, r: 90, t: 30, b: 36 },
          dividers: [],
          msgIds: ['sm-6', 'sm-7']
        },
        {
          id: 'sg-loop',
          text: '返回客户端',
          type: 'loop',
          x1: 120,
          y1: 580,
          x2: 700,
          y2: 660,
          pad: { l: 90, r: 90, t: 38, b: 34 },
          dividers: [],
          msgIds: ['sm-8']
        }
      ],
      notes: [
        { id: 'sn-1', kind: 'over', participants: ['sp-gateway'], text: '统一鉴权与限流', y: 116, groupId: null }
      ],
      rects: [
        { id: 'sr-1', colorKey: 2, color: RECT_EXPORT_COLORS[2], x1: 96, y1: 130, x2: 900, y2: 680, z: 0, aboveGroups: false }
      ],
      autonumber: true,
      bottomExtra: 0,
      view: { x: 0, y: 0, k: 1 }
    };
  }

  function createEmpty() {
    return { participants: [], messages: [], groups: [], notes: [], rects: [], autonumber: true, bottomExtra: 0, view: { x: 0, y: 0, k: 1 } };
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
    createGroupAt: createGroupAt,
    createNoteAt: createNoteAt,
    createRectAt: createRectAt,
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
