#!/usr/bin/env node
/*
 * read-mdd.mjs — 读取并解释「Mermaid 图表设计器」.mdd 工程文件（只读）
 * 用法：
 *   node read-mdd.mjs <project.mdd>                 # 可读摘要（节点层级、连线、时序、字段等）
 *   node read-mdd.mjs <project.mdd> --json          # 结构化 JSON（含完整 state）
 *   node read-mdd.mjs <project.mdd> --mermaid       # 每页导出为 Mermaid 代码块
 *   node read-mdd.mjs <project.mdd> --type framework --page 架构总览 --coords
 */
import { loadEngine, readMddFile, validateProject, TYPES, isObj, isNum, typeLabel } from '../../../lib/mdd.mjs';

const USAGE = `用法：node read-mdd.mjs <project.mdd> [选项]

选项：
  --json            输出机器可读 JSON（包含每页完整 state 与校验问题）
  --mermaid         输出每页的 Mermaid 代码块（需设计器引擎导出；与 --json 同用时写入 JSON 的 mermaid 字段）
  --brief           只输出工程信息与每页计数
  --coords          在文本摘要中显示节点坐标与尺寸
  --type <type>     只显示指定图表类型（可用 key 或中文名，如 framework / 框架图）
  --page <名称|id>  只显示指定画布页（可配合 --type）
  -h, --help        显示帮助

退出码：0 读取成功（即使存在校验提示）；2 参数或文件错误。`;

function parseArgs(argv) {
  const args = { file: null, json: false, mermaid: false, brief: false, coords: false, type: null, page: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--mermaid') args.mermaid = true;
    else if (a === '--brief') args.brief = true;
    else if (a === '--coords') args.coords = true;
    else if (a === '--type') args.type = argv[++i];
    else if (a === '--page') args.page = argv[++i];
    else if (a === '-h' || a === '--help') args.help = true;
    else if (!a.startsWith('--') && !args.file) args.file = a;
    else throw new Error('未知参数：' + a);
  }
  return args;
}

function cleanText(value) {
  return String(value == null ? '' : value).replace(/\r?\n/g, ' / ');
}

function resolveTypeFilter(engine, input) {
  if (!input) return null;
  if (TYPES.includes(input)) return input;
  for (const type of TYPES) {
    if (typeLabel(engine, type) === input) return type;
  }
  throw new Error('未知图表类型：' + input + '（可用：' + TYPES.map((t) => t + '/' + typeLabel(engine, t)).join('、') + '）');
}

function pageCounts(type, state) {
  if (type === 'sequence') {
    return {
      participants: (state.participants || []).length,
      messages: (state.messages || []).length,
      groups: (state.groups || []).length,
      notes: (state.notes || []).length,
      rects: (state.rects || []).length
    };
  }
  return { nodes: (state.nodes || []).length, edges: (state.edges || []).length };
}

function countText(type, counts) {
  if (type === 'sequence') {
    return counts.participants + ' 参与者 / ' + counts.messages + ' 消息 / ' + counts.groups + ' 分组 / ' +
      counts.notes + ' 便签 / ' + counts.rects + ' 阶段框';
  }
  return counts.nodes + ' 节点 / ' + counts.edges + ' 连线';
}

function exportMermaid(engine, type, state) {
  try {
    return engine.MermaidCodec.toText(type, state);
  } catch (e) {
    return null;
  }
}

function summarizeGraph(engine, type, state, args, out) {
  const nodes = Array.isArray(state.nodes) ? state.nodes : [];
  const edges = Array.isArray(state.edges) ? state.edges : [];
  const nodeById = new Map();
  const textCount = new Map();
  nodes.forEach((n) => {
    if (!isObj(n)) return;
    nodeById.set(n.id, n);
    const t = cleanText(n.text);
    if (t) textCount.set(t, (textCount.get(t) || 0) + 1);
  });
  const labelOf = (id, withId) => {
    const n = nodeById.get(id);
    if (!n) return '?' + id;
    const t = cleanText(n.text);
    if (!t) return id || '(空)';
    return (withId || textCount.get(t) > 1) ? t + ' (' + id + ')' : t;
  };
  const coordText = (n) => args.coords
    ? ' @(' + n.x + ',' + n.y + ') ' + n.w + '×' + n.h
    : '';
  const extraOf = (n) => {
    const parts = [];
    if (type === 'state' && n.noteOf) parts.push('指向 ' + labelOf(n.noteOf));
    if (type === 'class' && n.noteFor) parts.push('指向 ' + labelOf(n.noteFor));
    if (type === 'class' && n.annotation) parts.push('<<' + n.annotation + '>>');
    return parts.length ? ' {' + parts.join('；') + '}' : '';
  };

  // 容器层级
  const children = new Map();
  nodes.forEach((n) => {
    if (!isObj(n)) return;
    let pid = n.containerId && nodeById.has(n.containerId) ? n.containerId : null;
    // 防止环导致无限递归
    if (pid === n.id) pid = null;
    const key = pid || '';
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(n);
  });

  out.push('- 节点层级：');
  if (!nodes.length) out.push('  （无节点）');
  const printed = new Set();
  const walk = (parentKey, depth) => {
    const list = (children.get(parentKey) || []).filter((n) => !printed.has(n.id));
    list.forEach((n) => {
      printed.add(n.id);
      const pad = '  '.repeat(depth + 1);
      out.push(pad + '- [' + n.kind + '] ' + (cleanText(n.text) || '(空)') + ' (' + n.id + ')' + extraOf(n) + coordText(n));
      if (type === 'er' && n.kind === 'entity' && Array.isArray(n.fields) && n.fields.length) {
        const fieldText = n.fields.map((f) => {
          if (!isObj(f)) return '?';
          let s = (f.type || 'string') + ' ' + (f.name || '?');
          if (Array.isArray(f.keys) && f.keys.length) s += ' ' + f.keys.join('/');
          else if (typeof f.keys === 'string' && f.keys) s += ' ' + f.keys;
          if (f.comment) s += ' "' + f.comment + '"';
          return s;
        }).join('；');
        out.push(pad + '  字段：' + fieldText);
      }
      if (type === 'class' && n.kind === 'class') {
        if (Array.isArray(n.attributes) && n.attributes.length) out.push(pad + '  属性：' + n.attributes.join('；'));
        if (Array.isArray(n.methods) && n.methods.length) out.push(pad + '  方法：' + n.methods.join('；'));
      }
      walk(n.id, depth + 1);
    });
  };
  walk('', 0);
  nodes.forEach((n) => {
    if (isObj(n) && !printed.has(n.id)) {
      // 处于容器环中的节点：降级为根节点输出，避免丢失
      out.push('  - [' + n.kind + '] ' + (cleanText(n.text) || '(空)') + ' (' + n.id + ')');
    }
  });

  out.push('- 连线：');
  if (!edges.length) out.push('  （无连线）');
  edges.forEach((e) => {
    if (!isObj(e)) return;
    const label = e.text ? '「' + cleanText(e.text) + '」' : '';
    let style = '';
    if (type === 'er') {
      style = ' [' + (e.cardLeft || '||') + (e.dashed ? '..' : '--') + (e.cardRight || '||') + ']';
    } else if (type === 'class') {
      const s = e.markerStart || 'none';
      const t = e.markerEnd || 'none';
      const d = !!e.dashed;
      let rel = null;
      if (s === 'none' && t === 'triangle' && !d) rel = '继承';
      else if (s === 'triangle' && t === 'none' && !d) rel = '继承(反向)';
      else if (s === 'none' && t === 'triangle' && d) rel = '实现';
      else if (s === 'triangle' && t === 'none' && d) rel = '实现(反向)';
      else if (s === 'diamond' && t === 'none' && !d) rel = '组合(起点)';
      else if (s === 'diamond-hollow' && t === 'none' && !d) rel = '聚合(起点)';
      else if (s === 'none' && t === 'arrow-open' && !d) rel = '关联';
      else if (s === 'arrow-open' && t === 'arrow-open' && !d) rel = '双向关联';
      else if (s === 'none' && t === 'none' && !d) rel = '链接';
      else if (s === 'none' && t === 'arrow-open' && d) rel = '依赖';
      else if (s === 'none' && t === 'none' && d) rel = '虚线链接';
      else if (s === 'triangle' && t === 'triangle' && !d) rel = '双向继承';
      if (!rel) rel = (d ? '..' : '--') + ' ' + s + '/' + t;
      style = ' [' + (e.multStart ? '"' + e.multStart + '" ' : '') + rel + (e.multEnd ? ' "' + e.multEnd + '"' : '') + ']';
    } else {
      style = ' [' + e.kind + (e.dashed || e.kind === 'dotted' ? ', 虚线' : '') + ']';
    }
    out.push('  - ' + labelOf(e.from) + ' → ' + labelOf(e.to) + style + (label ? ' ' + label : ''));
  });
}

function summarizeSequence(state, out) {
  const participants = Array.isArray(state.participants) ? state.participants : [];
  const messages = Array.isArray(state.messages) ? state.messages : [];
  const groups = Array.isArray(state.groups) ? state.groups : [];
  const notes = Array.isArray(state.notes) ? state.notes : [];
  const rects = Array.isArray(state.rects) ? state.rects : [];
  const pById = new Map(participants.filter(isObj).map((p) => [p.id, p]));
  const pName = (id) => {
    const p = pById.get(id);
    return p ? cleanText(p.name || p.id) : '?' + id;
  };
  const sortedMsgs = messages.filter(isObj).slice().sort((a, b) => (a.y || 0) - (b.y || 0));
  const msgIndex = new Map(sortedMsgs.map((m, i) => [m.id, i + 1]));
  const msgRef = (id) => {
    const idx = msgIndex.get(id);
    return idx ? '#' + idx : '?' + id;
  };

  out.push('- 参与者（' + participants.length + '）：' + (participants.length
    ? participants.filter(isObj).map((p) => cleanText(p.name) + ' (' + p.id + ')').join('、')
    : '（无）'));
  out.push('- 消息（按 y 排序，' + sortedMsgs.length + ' 条）：');
  if (!sortedMsgs.length) out.push('  （无消息）');
  sortedMsgs.forEach((m, i) => {
    const self = m.from === m.to;
    const extra = [];
    if (m.dashed) extra.push('虚线/返回');
    if (self) extra.push('自调用' + (isNum(m.h) ? ', 高度 ' + m.h : ''));
    extra.push('y=' + m.y);
    out.push('  ' + (i + 1) + '. ' + pName(m.from) + (self ? ' ↺ ' : ' → ') + pName(m.to) + '：' + cleanText(m.text || '(空)') + ' [' + extra.join(', ') + ']');
  });
  out.push('- 分组（' + groups.length + ' 个）：');
  if (!groups.length) out.push('  （无分组）');
  groups.filter(isObj).forEach((g) => {
    const refs = (Array.isArray(g.msgIds) ? g.msgIds : []).map(msgRef).join('、') || '无';
    const divs = (Array.isArray(g.dividers) ? g.dividers : []).filter(isObj)
      .map((d) => 'y=' + d.y + '「' + cleanText(d.text || '') + '」').join('、');
    let line = '  - [' + (g.type || '?') + '] ' + cleanText(g.text || '') + ' (' + g.id + ')：x ' + g.x1 + '–' + g.x2 + '，y ' + g.y1 + '–' + g.y2 + '；直接包含消息 ' + refs;
    if (divs) line += '；分割线：' + divs;
    if (g.parentId) line += '；父分组 ' + g.parentId;
    out.push(line);
  });
  out.push('- 便签（' + notes.length + ' 个）：');
  if (!notes.length) out.push('  （无便签）');
  notes.filter(isObj).forEach((n) => {
    const ps = (Array.isArray(n.participants) ? n.participants : []).map(pName).join('、') || '无参与者';
    out.push('  - [' + (n.kind || 'over') + '] ' + ps + '：' + cleanText(n.text || '') + ' (y=' + n.y + (n.h ? ', h=' + n.h : '') + ')');
  });
  out.push('- 阶段框（' + rects.length + ' 个）：');
  if (!rects.length) out.push('  （无阶段框）');
  rects.filter(isObj).forEach((r) => {
    out.push('  - ' + (r.color || 'rgb(...)') + '：x ' + r.x1 + '–' + r.x2 + '，y ' + r.y1 + '–' + r.y2 + (r.colorKey !== undefined ? '，colorKey=' + r.colorKey : ''));
  });
}

function buildResult(engine, file, data, args, filteredPages) {
  const report = validateProject(engine, data);
  const active = isObj(data.active) ? data.active : null;
  const pages = filteredPages.map(({ type, page }) => {
    const state = isObj(page.state) ? page.state : {};
    const counts = pageCounts(type, state);
    const item = {
      type,
      typeLabel: typeLabel(engine, type),
      id: page.id,
      name: page.name,
      active: !!(active && active.type === type && active.pageId === page.id),
      counts,
      view: state.view,
      state
    };
    if (args.mermaid) item.mermaid = exportMermaid(engine, type, state);
    return item;
  });
  return {
    file,
    project: {
      version: data.version,
      kind: data.kind,
      name: data.name,
      savedAt: data.savedAt,
      active: data.active,
      lastActive: data.lastActive
    },
    issues: { ok: report.ok, errors: report.errors, warnings: report.warnings },
    pages
  };
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message + '\n\n' + USAGE);
    process.exit(2);
  }
  if (args.help) {
    console.log(USAGE);
    process.exit(0);
  }
  if (!args.file) {
    console.error('缺少 .mdd 文件路径\n\n' + USAGE);
    process.exit(2);
  }
  const engine = loadEngine();
  let data;
  try {
    data = readMddFile(args.file);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  if (!isObj(data) || !isObj(data.pages)) {
    console.error('文件不是 Mermaid 图表设计器工程：缺少 pages 对象。');
    process.exit(2);
  }
  let typeFilter;
  try {
    typeFilter = resolveTypeFilter(engine, args.type);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }

  const allPages = [];
  for (const type of TYPES) {
    const list = Array.isArray(data.pages[type]) ? data.pages[type] : [];
    list.forEach((page) => {
      if (isObj(page)) allPages.push({ type, page });
    });
  }
  const filtered = allPages.filter(({ type, page }) => {
    if (typeFilter && type !== typeFilter) return false;
    if (args.page && page.name !== args.page && page.id !== args.page) return false;
    return true;
  });
  if (!filtered.length) {
    const available = allPages.map(({ type, page }) => typeLabel(engine, type) + ' / ' + page.name + ' (' + page.id + ')').join('\n  ');
    console.error('未找到匹配的画布页。现有页面：\n  ' + (available || '（无）'));
    process.exit(2);
  }

  if (args.json) {
    const result = buildResult(engine, args.file, data, args, filtered);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (args.mermaid) {
    console.log('# ' + (data.name || '未命名工程'));
    filtered.forEach(({ type, page }) => {
      const code = exportMermaid(engine, type, page.state || {});
      console.log('\n## ' + typeLabel(engine, type) + ' / ' + page.name + ' (' + page.id + ')\n');
      if (code == null) console.log('（该页无法导出 Mermaid，请运行 doctor.mjs 检查页面状态）');
      else console.log('```mermaid\n' + code + '\n```');
    });
    return;
  }

  const report = validateProject(engine, data);
  const lines = [];
  lines.push('工程：' + (data.name || '未命名工程'));
  lines.push('文件：' + args.file);
  lines.push('保存时间：' + (data.savedAt || '（未记录）'));
  if (isObj(data.active)) {
    const activePage = allPages.find(({ type, page }) => type === data.active.type && page.id === data.active.pageId);
    lines.push('当前页：' + (TYPES.includes(data.active.type) ? typeLabel(engine, data.active.type) : data.active.type) + ' / ' +
      (activePage ? activePage.page.name : '（未知页面 ' + data.active.pageId + '）'));
  }
  const summaryParts = [];
  for (const type of TYPES) {
    const list = Array.isArray(data.pages[type]) ? data.pages[type].filter(isObj) : [];
    const totalItems = list.reduce((sum, p) => {
      const st = isObj(p.state) ? p.state : {};
      const c = pageCounts(type, st);
      return sum + (type === 'sequence' ? c.messages : c.nodes);
    }, 0);
    const unit = type === 'sequence' ? '消息' : '节点';
    summaryParts.push(typeLabel(engine, type) + ' ' + list.length + ' 页/' + totalItems + unit);
  }
  lines.push('页面统计：' + summaryParts.join(' · '));
  lines.push('校验：' + (report.ok ? '通过' : '存在 ' + report.errors.length + ' 个错误') + '（' + report.warnings.length + ' 条提示）');
  if (report.errors.length) {
    report.errors.slice(0, 5).forEach((e) => lines.push('  错误 [' + (e.path || '/') + '] ' + e.message));
    if (report.errors.length > 5) lines.push('  ...另有 ' + (report.errors.length - 5) + ' 个错误');
    lines.push('  运行 doctor.mjs 可查看全部问题并修复结构问题');
  }
  lines.push('');

  if (args.brief) {
    filtered.forEach(({ type, page }) => {
      const state = isObj(page.state) ? page.state : {};
      const counts = pageCounts(type, state);
      const activeMark = isObj(data.active) && data.active.type === type && data.active.pageId === page.id ? ' [当前页]' : '';
      lines.push('- ' + typeLabel(engine, type) + ' / ' + page.name + ' (' + page.id + ')' + activeMark + '：' + countText(type, counts));
    });
    console.log(lines.join('\n'));
    return;
  }

  let currentType = null;
  filtered.forEach(({ type, page }) => {
    if (type !== currentType) {
      currentType = type;
      lines.push('## ' + typeLabel(engine, type) + ' (' + type + ')');
    }
    const state = isObj(page.state) ? page.state : {};
    const counts = pageCounts(type, state);
    const activeMark = isObj(data.active) && data.active.type === type && data.active.pageId === page.id ? ' [当前页]' : '';
    lines.push('### ' + page.name + ' (' + page.id + ')' + activeMark);
    lines.push('- 内容：' + countText(type, counts));
    if (state.view && args.coords) {
      lines.push('- 视图：x=' + Number(state.view.x).toFixed(2) + ', y=' + Number(state.view.y).toFixed(2) + ', k=' + Number(state.view.k).toFixed(3));
    }
    if (type === 'sequence') summarizeSequence(state, lines);
    else summarizeGraph(engine, type, state, args, lines);
    lines.push('');
  });
  console.log(lines.join('\n').replace(/\n+$/, ''));
}

main();
