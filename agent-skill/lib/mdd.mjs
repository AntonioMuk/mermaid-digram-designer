/*
 * Mermaid 图表设计器 .mdd 共享库
 *  - 在 Node.js 中加载设计器自带的解析/布局/导出引擎（lib/engine/ 为自动复制件）
 *  - .mdd 工程读取、结构校验、修复、视图适配与页面工具
 * 零 npm 依赖，要求 Node.js >= 18。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const TYPES = ['hierarchy', 'usecase', 'framework', 'dfd', 'sequence', 'flowchart', 'state', 'er', 'class'];
export const FILE_VERSION = 1;
export const FILE_KIND = 'mermaid-designer-project';
export const GROUP_TYPES = ['loop', 'alt', 'opt', 'par'];
export const ER_MARKERS = ['er-one', 'er-zero-one', 'er-one-many', 'er-zero-many'];
export const CLASS_MARKERS = ['none', 'triangle', 'diamond', 'diamond-hollow', 'arrow-open', 'circle'];

const ENGINE_FILES = [
  'util.js', 'i18n.js', 'render.js',
  'chart-hierarchy.js', 'chart-usecase.js', 'chart-dfd.js', 'chart-sequence.js',
  'chart-framework.js', 'chart-flowchart.js', 'chart-state.js', 'chart-er.js', 'chart-class.js',
  'mermaid.js'
];

const ENGINE_DIR = join(dirname(fileURLToPath(import.meta.url)), 'engine');
const REFERENCE_VIEW = { width: 1280, height: 800, padX: 56, padTop: 56, padBottom: 96 };

/* ---------------- 基础判断 ---------------- */

export function isObj(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export function isNum(value) {
  return typeof value === 'number' && Number.isFinite(value);
}
export function isStr(value) {
  return typeof value === 'string';
}
export function nonEmptyStr(value) {
  return isStr(value) && value.trim() !== '';
}
export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
function uid(prefix) {
  return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9);
}
function round(value, digits) {
  const p = Math.pow(10, digits || 0);
  return Math.round(value * p) / p;
}

/* ---------------- 引擎加载 ---------------- */

let cachedEngine = null;

function estimateTextWidth(text, font) {
  const match = /(\d+(?:\.\d+)?)px/.exec(String(font || ''));
  const size = match ? Number(match[1]) : 14;
  let width = 0;
  for (const ch of String(text)) {
    if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(ch)) width += size;
    else if (ch === ' ') width += size * 0.28;
    else width += size * 0.56;
  }
  return width;
}

function createCanvasStub() {
  return {
    getContext() {
      return {
        font: '14px sans-serif',
        measureText(text) {
          return { width: estimateTextWidth(text, this.font) };
        }
      };
    }
  };
}

/**
 * 加载设计器引擎（解析、自动布局、Mermaid 导出与节点尺寸计算）。
 * 引擎脚本在隔离的 vm 上下文中运行，只提供最小 DOM 桩。
 */
export function loadEngine() {
  if (cachedEngine) return cachedEngine;
  const missing = ENGINE_FILES.filter((name) => !existsSync(join(ENGINE_DIR, name)));
  if (missing.length) {
    throw new Error('设计器引擎副本缺失：' + missing.join(', ') + '。请在 agent-skill 目录运行 `node gen-pack.mjs` 重新生成。');
  }
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    document: {
      createElement(tag) {
        if (tag === 'canvas') return createCanvasStub();
        return {};
      },
      createElementNS() { return {}; },
      getElementById() { return null; }
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.localStorage = { getItem() { return null; }, setItem() {} };
  sandbox.navigator = { language: 'zh-CN' };
  vm.createContext(sandbox);
  for (const name of ENGINE_FILES) {
    const source = readFileSync(join(ENGINE_DIR, name), 'utf8');
    vm.runInContext(source, sandbox, { filename: 'engine/' + name });
  }
  cachedEngine = {
    sandbox,
    U: sandbox.U,
    I18n: sandbox.I18n,
    Render: sandbox.Render,
    Charts: sandbox.Charts,
    MermaidCodec: sandbox.MermaidCodec
  };
  return cachedEngine;
}

export function typeLabel(engine, type) {
  const chart = engine && engine.Charts && engine.Charts[type];
  if (chart && chart.name) return engine.I18n && typeof engine.I18n.t === 'function' ? engine.I18n.t(chart.name) : chart.name;
  return type;
}

export function chartOf(engine, type) {
  const chart = engine && engine.Charts && engine.Charts[type];
  if (!chart) throw new Error('未知图表类型：' + type + '（可用：' + TYPES.join('、') + '）');
  return chart;
}

export function defaultNodeKind(engine, type) {
  const chart = chartOf(engine, type);
  const preferred = {
    hierarchy: 'hier', usecase: 'usecase', framework: 'module', dfd: 'process',
    flowchart: 'process', state: 'state', er: 'entity', 'class': 'class'
  }[type];
  if (preferred && chart.nodeKinds && chart.nodeKinds[preferred]) return preferred;
  const kinds = Object.keys(chart.nodeKinds || {});
  const containerKinds = chart.containerKinds || {};
  return kinds.find((k) => !containerKinds[k]) || kinds[0] || 'process';
}

export function defaultEdgeKind(engine, type) {
  const chart = chartOf(engine, type);
  if (typeof chart.defaultEdge === 'function') {
    const kind = chart.defaultEdge();
    if (kind && chart.edgeKinds && chart.edgeKinds[kind]) return kind;
  }
  return Object.keys(chart.edgeKinds || {})[0] || 'flow';
}

export function isContainerKind(engine, type, kind) {
  const chart = chartOf(engine, type);
  return !!(chart.containerKinds && chart.containerKinds[kind]);
}

/* ---------------- 状态工具 ---------------- */

export function normalizeStateShape(type, raw) {
  const state = isObj(raw) ? raw : {};
  if (type === 'sequence') {
    for (const key of ['participants', 'messages', 'groups', 'notes', 'rects']) {
      if (!Array.isArray(state[key])) state[key] = [];
    }
    if (typeof state.autonumber !== 'boolean') state.autonumber = true;
    if (!isNum(state.bottomExtra)) state.bottomExtra = 0;
  } else {
    if (!Array.isArray(state.nodes)) state.nodes = [];
    if (!Array.isArray(state.edges)) state.edges = [];
  }
  if (!isObj(state.view) || !isNum(state.view.x) || !isNum(state.view.y) || !isNum(state.view.k) || state.view.k <= 0) {
    state.view = { x: 0, y: 0, k: 1 };
  }
  return state;
}

export function createEmptyState(engine, type) {
  const chart = chartOf(engine, type);
  return normalizeStateShape(type, clone(chart.createEmpty()));
}

export function makePage(engine, type, name, state, id) {
  return {
    id: id || uid('page'),
    name: nonEmptyStr(name) ? name : typeLabel(engine, type) + ' 1',
    state: normalizeStateShape(type, state || createEmptyState(engine, type))
  };
}

export function createProjectScaffold(engine, name) {
  const project = {
    version: FILE_VERSION,
    kind: FILE_KIND,
    name: nonEmptyStr(name) ? name : '未命名工程',
    savedAt: new Date().toISOString(),
    pages: {},
    active: { type: 'sequence', pageId: null },
    lastActive: {}
  };
  for (const type of TYPES) {
    const page = makePage(engine, type, typeLabel(engine, type) + ' 1', createEmptyState(engine, type));
    project.pages[type] = [page];
    project.lastActive[type] = page.id;
  }
  project.active = { type: 'sequence', pageId: project.pages.sequence[0].id };
  return project;
}

export function pageIdSet(project) {
  const ids = new Set();
  for (const type of TYPES) {
    for (const page of (project.pages && project.pages[type]) || []) {
      if (page && nonEmptyStr(page.id)) ids.add(page.id);
    }
  }
  return ids;
}

export function uniquePageName(existingNames, base) {
  const used = new Set(existingNames);
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(base + ' ' + i)) i++;
  return base + ' ' + i;
}

/* ---------------- 视图适配 ---------------- */

function sequenceNoteBounds(state, note) {
  const byId = new Map((state.participants || []).map((p) => [p.id, p]));
  const xs = (note.participants || []).map((id) => byId.get(id)).filter(Boolean).map((p) => p.x);
  const kind = note.kind || 'over';
  let width = isNum(note.w) && note.w > 0 ? Math.max(120, note.w) : 200;
  let x = 300;
  if (xs.length) {
    const minX = Math.min.apply(null, xs);
    const maxX = Math.max.apply(null, xs);
    if (kind === 'left') {
      width = isNum(note.w) && note.w > 0 ? Math.max(120, note.w) : 210;
      x = minX - width - 30;
    } else if (kind === 'right') {
      width = isNum(note.w) && note.w > 0 ? Math.max(120, note.w) : 210;
      x = minX + 30;
    } else {
      if (!(isNum(note.w) && note.w > 0)) width = Math.max(200, Math.min(460, maxX - minX + 120));
      x = (minX + maxX) / 2 - width / 2;
    }
  }
  const height = isNum(note.h) && note.h > 0 ? Math.max(38, note.h) : 58;
  return { x1: x, x2: x + width, y1: note.y, y2: note.y + height };
}

/** 计算覆盖整页内容的包围盒；无内容时返回 null。 */
export function stateBounds(type, state) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  function include(ax, ay, bx, by) {
    if (![ax, ay, bx, by].every(isNum)) return;
    x1 = Math.min(x1, Math.min(ax, bx));
    y1 = Math.min(y1, Math.min(ay, by));
    x2 = Math.max(x2, Math.max(ax, bx));
    y2 = Math.max(y2, Math.max(ay, by));
  }
  if (type === 'sequence') {
    if (!Array.isArray(state.participants)) return null;
    const hasContent = (state.participants.length || (state.messages || []).length || (state.groups || []).length);
    if (!hasContent) return null;
    (state.participants || []).forEach((p) => {
      if (isNum(p.x)) include(p.x - 92, 20, p.x + 92, 20);
    });
    (state.groups || []).forEach((g) => include(g.x1, g.y1, g.x2, g.y2));
    (state.notes || []).forEach((n) => {
      if (!isNum(n.y)) return;
      const b = sequenceNoteBounds(state, n);
      include(b.x1, b.y1, b.x2, b.y2);
    });
    (state.rects || []).forEach((r) => include(r.x1, r.y1, r.x2, r.y2));
    if (!Number.isFinite(x1)) (state.participants || []).forEach((p) => { if (isNum(p.x)) include(p.x - 92, 0, p.x + 92, 0); });
    const bottomExtra = isNum(state.bottomExtra) ? state.bottomExtra : 0;
    y2 = Math.max(y2, 320 + bottomExtra);
    (state.messages || []).forEach((m) => {
      if (!isNum(m.y)) return;
      const extra = m.from === m.to ? Math.max(18, isNum(m.h) ? m.h : 30) : 0;
      y2 = Math.max(y2, m.y + extra + 40);
    });
  } else {
    for (const n of state.nodes || []) {
      if (!isNum(n.x) || !isNum(n.y) || !isNum(n.w) || !isNum(n.h)) continue;
      include(n.x - n.w / 2, n.y - n.h / 2, n.x + n.w / 2, n.y + n.h / 2);
    }
    if (!Number.isFinite(x1)) return null;
  }
  if (!Number.isFinite(x1)) return null;
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** 参照设计器“适应画布”规则，按 1280×800 视口生成首次打开时的视图。 */
export function computeView(type, state) {
  const bb = stateBounds(type, state);
  if (!bb || bb.w <= 0 || bb.h <= 0) return { x: 0, y: 0, k: 1 };
  const { width: vw, height: vh, padX, padTop, padBottom } = REFERENCE_VIEW;
  const availW = vw - padX * 2;
  const availH = vh - padTop - padBottom;
  const k = Math.min(1.3, Math.max(0.2, Math.min(availW / bb.w, availH / bb.h)));
  const x = (vw - bb.w * k) / 2 - bb.x * k;
  const y = padTop + (availH - bb.h * k) / 2 - bb.y * k;
  return { x: round(x, 2), y: round(y, 2), k: round(k, 4) };
}

/* ---------------- 读取与写入 ---------------- */

export function readMddFile(filePath) {
  const text = readFileSync(filePath, 'utf8');
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new Error('文件不是有效的 JSON：' + filePath + '（' + e.message + '）');
  }
}

export function writeMddFile(filePath, project) {
  const text = JSON.stringify(project, null, 2) + '\n';
  const dir = dirname(filePath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const tmp = join(dir, '.' + basename(filePath) + '.' + process.pid + '.tmp');
  writeFileSync(tmp, text, 'utf8');
  renameSync(tmp, filePath);
}

/* ---------------- 校验 ---------------- */

function issue(list, path, code, message) {
  list.push({ path, code, message });
}

function checkView(view, path, errors, warnings) {
  if (!isObj(view)) {
    issue(warnings, path, 'view.missing', '缺少视图状态 view，打开时会重置为 {x:0, y:0, k:1}');
    return;
  }
  if (!isNum(view.x) || !isNum(view.y) || !isNum(view.k) || view.k <= 0) {
    issue(warnings, path + '.view', 'view.invalid', '视图状态无效（x/y 需为有限数字，k 需为正数）');
  }
}

function checkStateCore(engine, type, state, path, errors, warnings) {
  const chart = chartOf(engine, type);
  if (type === 'sequence') {
    for (const key of ['participants', 'messages', 'groups']) {
      if (!Array.isArray(state[key])) issue(errors, path + '.' + key, 'state.array', '缺少必要数组 ' + key);
    }
    for (const key of ['notes', 'rects']) {
      if (state[key] !== undefined && !Array.isArray(state[key])) issue(warnings, path + '.' + key, 'state.array', key + ' 应为数组');
    }
    if (state.autonumber !== undefined && typeof state.autonumber !== 'boolean') {
      issue(warnings, path + '.autonumber', 'state.boolean', 'autonumber 应为布尔值');
    }
    if (state.bottomExtra !== undefined && !isNum(state.bottomExtra)) {
      issue(warnings, path + '.bottomExtra', 'state.number', 'bottomExtra 应为有限数字');
    }
    if (!Array.isArray(state.participants) || !Array.isArray(state.messages) || !Array.isArray(state.groups)) return;
    checkSequence(engine, state, path, errors, warnings);
  } else {
    for (const key of ['nodes', 'edges']) {
      if (!Array.isArray(state[key])) issue(errors, path + '.' + key, 'state.array', '缺少必要数组 ' + key);
    }
    if (!Array.isArray(state.nodes) || !Array.isArray(state.edges)) {
      checkView(state.view, path, errors, warnings);
      return;
    }
    // 类型相关的节点明细检查
    if (type === 'er') {
      for (const n of state.nodes) {
        if (!isObj(n) || n.kind !== 'entity') continue;
        if (n.fields === undefined) continue;
        if (!Array.isArray(n.fields)) {
          issue(errors, path, 'er.fields', '实体 ' + (n.id || '?') + ' 的 fields 应为数组');
          continue;
        }
        n.fields.forEach((f, i) => {
          const fpath = path + '.nodes[' + (n.id || '?') + '].fields[' + i + ']';
          if (!isObj(f)) issue(errors, fpath, 'er.field', '字段应为对象');
          else {
            if (!isStr(f.type)) issue(warnings, fpath + '.type', 'er.field.type', '字段类型应为字符串');
            if (!isStr(f.name)) issue(warnings, fpath + '.name', 'er.field.name', '字段名应为字符串');
            if (f.keys !== undefined && !Array.isArray(f.keys)) issue(warnings, fpath + '.keys', 'er.field.keys', '字段 keys 应为数组');
            if (f.comment !== undefined && !isStr(f.comment)) issue(warnings, fpath + '.comment', 'er.field.comment', '字段注释应为字符串');
          }
        });
      }
    }
    if (type === 'class') {
      for (const n of state.nodes) {
        if (!isObj(n)) continue;
        for (const key of ['attributes', 'methods']) {
          if (n[key] === undefined) continue;
          if (!Array.isArray(n[key]) || n[key].some((v) => !isStr(v))) {
            issue(errors, path + '.nodes[' + (n.id || '?') + '].' + key, 'class.list', '类成员 ' + key + ' 应为字符串数组');
          }
        }
        if (n.annotation !== undefined && !isStr(n.annotation)) {
          issue(warnings, path + '.nodes[' + (n.id || '?') + '].annotation', 'class.annotation', 'annotation 应为字符串');
        }
      }
    }
    checkGraph(engine, type, state, path, errors, warnings);
  }
  checkView(state.view, path, errors, warnings);
}

function checkSequence(engine, state, path, errors, warnings) {
  const pids = new Set();
  const participantX = [];
  state.participants.forEach((p, i) => {
    const pp = path + '.participants[' + i + ']';
    if (!isObj(p)) { issue(errors, pp, 'seq.participant', '参与者应为对象'); return; }
    if (!nonEmptyStr(p.id)) issue(errors, pp + '.id', 'seq.participant.id', '参与者缺少 id');
    else if (pids.has(p.id)) issue(errors, pp + '.id', 'seq.participant.duplicate', '参与者 id 重复：' + p.id);
    else pids.add(p.id);
    if (!nonEmptyStr(p.name)) issue(errors, pp + '.name', 'seq.participant.name', '参与者缺少 name');
    if (!isNum(p.x)) issue(errors, pp + '.x', 'seq.participant.x', '参与者缺少有效横坐标 x');
    else participantX.push(p.x);
  });
  for (let i = 1; i < participantX.length; i++) {
    if (participantX[i] <= participantX[i - 1]) {
      issue(warnings, path + '.participants', 'seq.participant.order', '参与者横坐标未按从左到右递增排列');
      break;
    }
  }

  const mids = new Set();
  state.messages.forEach((m, i) => {
    const mp = path + '.messages[' + i + ']';
    if (!isObj(m)) { issue(errors, mp, 'seq.message', '消息应为对象'); return; }
    if (!nonEmptyStr(m.id)) issue(errors, mp + '.id', 'seq.message.id', '消息缺少 id');
    else if (mids.has(m.id)) issue(errors, mp + '.id', 'seq.message.duplicate', '消息 id 重复：' + m.id);
    else mids.add(m.id);
    if (!pids.has(m.from)) issue(errors, mp + '.from', 'seq.message.from', '消息起点参与者不存在：' + m.from);
    if (!pids.has(m.to)) issue(errors, mp + '.to', 'seq.message.to', '消息终点参与者不存在：' + m.to);
    if (!isNum(m.y)) issue(errors, mp + '.y', 'seq.message.y', '消息缺少有效纵坐标 y');
    if (!isStr(m.text)) issue(warnings, mp + '.text', 'seq.message.text', '消息文本应为字符串');
    if (m.dashed !== undefined && typeof m.dashed !== 'boolean') issue(warnings, mp + '.dashed', 'seq.message.dashed', 'dashed 应为布尔值');
    if (m.h !== undefined && !isNum(m.h)) issue(warnings, mp + '.h', 'seq.message.h', '自调用高度 h 应为有限数字');
  });

  const gids = new Set();
  state.groups.forEach((g, i) => {
    const gp = path + '.groups[' + i + ']';
    if (!isObj(g)) { issue(errors, gp, 'seq.group', '分组应为对象'); return; }
    if (!nonEmptyStr(g.id)) issue(errors, gp + '.id', 'seq.group.id', '分组缺少 id');
    else if (gids.has(g.id)) issue(errors, gp + '.id', 'seq.group.duplicate', '分组 id 重复：' + g.id);
    else gids.add(g.id);
    if (!GROUP_TYPES.includes(g.type)) issue(warnings, gp + '.type', 'seq.group.type', '分组类型应为 loop/alt/opt/par，当前：' + g.type);
    for (const key of ['x1', 'y1', 'x2', 'y2']) {
      if (!isNum(g[key])) issue(errors, gp + '.' + key, 'seq.group.geom', '分组 ' + (g.id || '?') + ' 的 ' + key + ' 不是有限数字');
    }
    if (isNum(g.x1) && isNum(g.x2) && g.x2 <= g.x1) issue(errors, gp, 'seq.group.geom', '分组 ' + (g.id || '?') + ' 横向范围无效');
    if (isNum(g.y1) && isNum(g.y2) && g.y2 <= g.y1) issue(errors, gp, 'seq.group.geom', '分组 ' + (g.id || '?') + ' 纵向范围无效');
    if (!Array.isArray(g.msgIds)) issue(warnings, gp + '.msgIds', 'seq.group.msgIds', '分组 msgIds 应为数组');
    else g.msgIds.forEach((mid) => {
      if (!mids.has(mid)) issue(warnings, gp + '.msgIds', 'seq.group.msgRef', '分组引用了不存在的消息：' + mid);
    });
    if (g.dividers !== undefined) {
      if (!Array.isArray(g.dividers)) issue(warnings, gp + '.dividers', 'seq.group.dividers', 'dividers 应为数组');
      else g.dividers.forEach((d, di) => {
        if (!isObj(d)) issue(warnings, gp + '.dividers[' + di + ']', 'seq.divider', '分割线应为对象');
        else {
          if (!nonEmptyStr(d.id)) issue(warnings, gp + '.dividers[' + di + '].id', 'seq.divider.id', '分割线缺少 id');
          if (!isNum(d.y)) issue(warnings, gp + '.dividers[' + di + '].y', 'seq.divider.y', '分割线缺少有效 y');
        }
      });
    }
    if (g.parentId !== undefined && g.parentId !== null) {
      if (!gids.has(g.parentId) && !state.groups.some((x) => isObj(x) && x.id === g.parentId)) {
        issue(errors, gp + '.parentId', 'seq.group.parent', '分组父级不存在：' + g.parentId);
      }
      if (g.parentId === g.id) issue(errors, gp + '.parentId', 'seq.group.parent', '分组不能以自身为父级');
    }
  });
  // 分组父级环检查
  const groupMap = new Map(state.groups.filter(isObj).map((g) => [g.id, g]));
  for (const g of groupMap.values()) {
    let cur = g;
    const seen = new Set([g.id]);
    let guard = 0;
    while (cur && cur.parentId && guard++ < state.groups.length + 2) {
      if (seen.has(cur.parentId)) {
        issue(errors, path + '.groups', 'seq.group.cycle', '分组父子关系存在环：' + g.id);
        break;
      }
      seen.add(cur.parentId);
      cur = groupMap.get(cur.parentId);
    }
  }

  const nids = new Set();
  (state.notes || []).forEach((n, i) => {
    const np = path + '.notes[' + i + ']';
    if (!isObj(n)) { issue(warnings, np, 'seq.note', '便签应为对象'); return; }
    if (!nonEmptyStr(n.id)) issue(warnings, np + '.id', 'seq.note.id', '便签缺少 id');
    else if (nids.has(n.id)) issue(warnings, np + '.id', 'seq.note.duplicate', '便签 id 重复：' + n.id);
    else nids.add(n.id);
    if (!['over', 'left', 'right'].includes(n.kind)) issue(warnings, np + '.kind', 'seq.note.kind', '便签 kind 应为 over/left/right');
    if (!Array.isArray(n.participants) || !n.participants.length) issue(warnings, np + '.participants', 'seq.note.participants', '便签缺少参与者');
    else n.participants.forEach((pid) => {
      if (!pids.has(pid)) issue(warnings, np + '.participants', 'seq.note.participant', '便签引用了不存在的参与者：' + pid);
    });
    if (!isNum(n.y)) issue(errors, np + '.y', 'seq.note.y', '便签缺少有效 y');
    if (!isStr(n.text)) issue(warnings, np + '.text', 'seq.note.text', '便签文本应为字符串');
  });

  const rids = new Set();
  (state.rects || []).forEach((r, i) => {
    const rp = path + '.rects[' + i + ']';
    if (!isObj(r)) { issue(warnings, rp, 'seq.rect', '阶段框应为对象'); return; }
    if (!nonEmptyStr(r.id)) issue(warnings, rp + '.id', 'seq.rect.id', '阶段框缺少 id');
    else if (rids.has(r.id)) issue(warnings, rp + '.id', 'seq.rect.duplicate', '阶段框 id 重复：' + r.id);
    else rids.add(r.id);
    for (const key of ['x1', 'y1', 'x2', 'y2']) {
      if (!isNum(r[key])) issue(errors, rp + '.' + key, 'seq.rect.geom', '阶段框 ' + (r.id || '?') + ' 的 ' + key + ' 不是有限数字');
    }
    if (isNum(r.x1) && isNum(r.x2) && r.x2 <= r.x1) issue(warnings, rp, 'seq.rect.geom', '阶段框 ' + (r.id || '?') + ' 横向范围无效');
    if (isNum(r.y1) && isNum(r.y2) && r.y2 <= r.y1) issue(warnings, rp, 'seq.rect.geom', '阶段框 ' + (r.id || '?') + ' 纵向范围无效');
    if (r.colorKey !== undefined && !(Number.isInteger(r.colorKey) && r.colorKey >= 0 && r.colorKey <= 4)) {
      issue(warnings, rp + '.colorKey', 'seq.rect.colorKey', 'colorKey 应为 0–4 的整数');
    }
  });
}

function checkGraph(engine, type, state, path, errors, warnings) {
  const chart = chartOf(engine, type);
  const nodeKinds = chart.nodeKinds || {};
  const edgeKinds = chart.edgeKinds || {};
  const containerKinds = chart.containerKinds || {};
  const nodeIds = new Map();

  state.nodes.forEach((n, i) => {
    const np = path + '.nodes[' + i + ']';
    if (!isObj(n)) { issue(errors, np, 'node.object', '节点应为对象'); return; }
    if (!nonEmptyStr(n.id)) issue(errors, np + '.id', 'node.id', '节点缺少 id');
    else if (nodeIds.has(n.id)) issue(errors, np + '.id', 'node.duplicate', '节点 id 重复：' + n.id);
    else nodeIds.set(n.id, n);
    if (!nodeKinds[n.kind]) issue(errors, np + '.kind', 'node.kind', '节点类型不受支持：' + n.kind + '（' + type + '）');
    if (!isNum(n.x) || !isNum(n.y)) issue(errors, np, 'node.position', '节点 ' + (n.id || '?') + ' 缺少有效坐标 x/y');
    if (!isNum(n.w) || !isNum(n.h) || n.w <= 0 || n.h <= 0) issue(errors, np, 'node.size', '节点 ' + (n.id || '?') + ' 缺少有效尺寸 w/h');
    if (!isStr(n.text)) issue(warnings, np + '.text', 'node.text', '节点文本应为字符串');
    if (n.containerId !== undefined && n.containerId !== null && !nonEmptyStr(n.containerId)) {
      issue(warnings, np + '.containerId', 'node.containerId', 'containerId 应为字符串或 null');
    }
  });

  // 容器引用与环检查
  for (const [id, n] of nodeIds) {
    if (!n.containerId) continue;
    const parent = nodeIds.get(n.containerId);
    if (!parent) {
      issue(errors, path + '.nodes[' + id + '].containerId', 'node.container.missing', '节点 ' + id + ' 的父容器不存在：' + n.containerId);
      continue;
    }
    if (!containerKinds[parent.kind]) {
      issue(warnings, path + '.nodes[' + id + '].containerId', 'node.container.kind', '节点 ' + id + ' 的 containerId 指向非容器节点 ' + parent.id + '（' + parent.kind + '）');
    }
    const seen = new Set([id]);
    let cur = n;
    let guard = 0;
    while (cur && cur.containerId && guard++ < nodeIds.size + 2) {
      if (seen.has(cur.containerId)) {
        issue(errors, path + '.nodes[' + id + '].containerId', 'node.container.cycle', '节点容器关系存在环：' + id);
        break;
      }
      seen.add(cur.containerId);
      cur = nodeIds.get(cur.containerId);
    }
  }

  // 类型特有引用检查
  if (type === 'state') {
    for (const n of state.nodes) {
      if (!isObj(n)) continue;
      if (n.noteOf !== undefined && n.noteOf !== null && !nodeIds.has(n.noteOf)) {
        issue(errors, path + '.nodes[' + (n.id || '?') + '].noteOf', 'state.noteFor', '备注指向的状态不存在：' + n.noteOf);
      }
    }
  }
  if (type === 'class') {
    for (const n of state.nodes) {
      if (!isObj(n)) continue;
      if (n.noteFor !== undefined && n.noteFor !== null && !nodeIds.has(n.noteFor)) {
        issue(errors, path + '.nodes[' + (n.id || '?') + '].noteFor', 'class.noteFor', '类备注指向的节点不存在：' + n.noteFor);
      }
    }
  }

  const edgeIds = new Map();
  state.edges.forEach((e, i) => {
    const ep = path + '.edges[' + i + ']';
    if (!isObj(e)) { issue(errors, ep, 'edge.object', '连线应为对象'); return; }
    if (!nonEmptyStr(e.id)) issue(errors, ep + '.id', 'edge.id', '连线缺少 id');
    else if (edgeIds.has(e.id)) issue(errors, ep + '.id', 'edge.duplicate', '连线 id 重复：' + e.id);
    else edgeIds.set(e.id, e);
    if (!nodeIds.has(e.from)) issue(errors, ep + '.from', 'edge.from', '连线起点不存在：' + e.from);
    if (!nodeIds.has(e.to)) issue(errors, ep + '.to', 'edge.to', '连线终点不存在：' + e.to);
    if (!edgeKinds[e.kind]) issue(errors, ep + '.kind', 'edge.kind', '连线类型不受支持：' + e.kind + '（' + type + '）');
    if (!isStr(e.text)) issue(warnings, ep + '.text', 'edge.text', '连线文本应为字符串');
    if (e.dashed !== undefined && typeof e.dashed !== 'boolean') issue(warnings, ep + '.dashed', 'edge.dashed', 'dashed 应为布尔值');
    if (type === 'er') {
      for (const key of ['markerStart', 'markerEnd']) {
        if (e[key] !== undefined && e[key] !== null && !ER_MARKERS.includes(e[key])) {
          issue(warnings, ep + '.' + key, 'er.marker', key + ' 取值不在允许范围：' + e[key]);
        }
      }
    }
    if (type === 'class') {
      for (const key of ['markerStart', 'markerEnd']) {
        if (e[key] !== undefined && e[key] !== null && !CLASS_MARKERS.includes(e[key])) {
          issue(warnings, ep + '.' + key, 'class.marker', key + ' 取值不在允许范围：' + e[key]);
        }
      }
    }
  });

  // 布局诊断：排除容器与其后代后的节点重叠、子节点越界
  if (nodeIds.size) {
    const list = state.nodes.filter((n) => isObj(n) && isNum(n.x) && isNum(n.y) && isNum(n.w) && isNum(n.h) && n.w > 0 && n.h > 0);
    const isAncestor = (ancestorId, id) => {
      let cur = nodeIds.get(id);
      let guard = 0;
      while (cur && cur.containerId && guard++ < nodeIds.size + 2) {
        if (cur.containerId === ancestorId) return true;
        cur = nodeIds.get(cur.containerId);
      }
      return false;
    };
    let overlaps = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (isContainerKind(engine, type, a.kind) && isAncestor(a.id, b.id)) continue;
        if (isContainerKind(engine, type, b.kind) && isAncestor(b.id, a.id)) continue;
        const overlap = (a.x - a.w / 2 < b.x + b.w / 2 - 0.5) && (b.x - b.w / 2 < a.x + a.w / 2 - 0.5) &&
          (a.y - a.h / 2 < b.y + b.h / 2 - 0.5) && (b.y - b.h / 2 < a.y + a.h / 2 - 0.5);
        if (overlap) {
          overlaps++;
          if (overlaps <= 8) issue(warnings, path + '.nodes', 'layout.overlap', '节点重叠：' + a.id + ' 与 ' + b.id);
        }
      }
    }
    if (overlaps > 8) issue(warnings, path + '.nodes', 'layout.overlap', '另有 ' + (overlaps - 8) + ' 处节点重叠未逐条列出');
  }
}

/**
 * 校验 .mdd 工程结构。返回 { ok, errors, warnings }，错误阻断设计器正确加载。
 */
export function validateProject(engine, data, options = {}) {
  const errors = [];
  const warnings = [];
  if (!isObj(data)) {
    issue(errors, '', 'project.type', '.mdd 顶层应为 JSON 对象');
    return { ok: false, errors, warnings };
  }
  if (data.kind !== FILE_KIND) {
    issue(errors, 'kind', 'project.kind', 'kind 应为 "' + FILE_KIND + '"，当前：' + JSON.stringify(data.kind));
  }
  if (data.version !== FILE_VERSION) {
    issue(warnings, 'version', 'project.version', 'version 应为 ' + FILE_VERSION + '，当前：' + JSON.stringify(data.version));
  }
  if (!nonEmptyStr(data.name)) issue(warnings, 'name', 'project.name', '工程名称应为非空字符串');
  if (!isStr(data.savedAt) || Number.isNaN(Date.parse(data.savedAt))) {
    issue(warnings, 'savedAt', 'project.savedAt', 'savedAt 应为 ISO 时间字符串');
  }
  if (!isObj(data.pages)) {
    issue(errors, 'pages', 'project.pages', '缺少 pages 对象');
    return { ok: false, errors, warnings };
  }
  for (const key of Object.keys(data.pages)) {
    if (!TYPES.includes(key)) issue(warnings, 'pages.' + key, 'pages.unknownType', '未知图表类型 ' + key + '，设计器不会读取');
  }
  const allPageIds = new Map();
  for (const type of TYPES) {
    const list = data.pages[type];
    if (!Array.isArray(list)) {
      issue(warnings, 'pages.' + type, 'pages.missingType', '缺少图表类型页面数组 pages.' + type + '（打开时会自动补空白页）');
      continue;
    }
    if (!list.length) issue(warnings, 'pages.' + type, 'pages.emptyType', '图表类型 ' + type + ' 没有画布页（打开时会自动补空白页）');
    const names = new Set();
    list.forEach((page, i) => {
      const pp = 'pages.' + type + '[' + i + ']';
      if (!isObj(page)) { issue(errors, pp, 'page.object', '画布页应为对象'); return; }
      if (!nonEmptyStr(page.id)) issue(errors, pp + '.id', 'page.id', '画布页缺少 id');
      else if (allPageIds.has(page.id)) issue(errors, pp + '.id', 'page.duplicate', '画布页 id 重复：' + page.id + '（另见 ' + allPageIds.get(page.id) + '）');
      else allPageIds.set(page.id, pp);
      if (!nonEmptyStr(page.name)) issue(errors, pp + '.name', 'page.name', '画布页缺少名称');
      else if (names.has(page.name)) issue(warnings, pp + '.name', 'page.name.duplicate', '同一图表类型下页名重复：' + page.name);
      else names.add(page.name);
      if (!isObj(page.state)) {
        issue(errors, pp + '.state', 'page.state', '画布页缺少 state 对象');
        return;
      }
      checkStateCore(engine, type, page.state, pp + '.state', errors, warnings);
    });
  }

  const pagesAvailable = TYPES.filter((t) => Array.isArray(data.pages[t]) && data.pages[t].length);
  if (data.active !== undefined) {
    if (!isObj(data.active) || !TYPES.includes(data.active.type)) {
      issue(warnings, 'active', 'project.active', 'active 结构无效（需包含 type 与 pageId）');
    } else {
      const list = data.pages[data.active.type];
      if (Array.isArray(list) && !list.some((p) => isObj(p) && p.id === data.active.pageId)) {
        issue(warnings, 'active.pageId', 'project.active.page', 'active.pageId 不存在于对应类型页面中：' + data.active.pageId);
      }
    }
  } else {
    issue(warnings, 'active', 'project.active', '缺少 active 字段，打开时会回退到默认页');
  }
  if (data.lastActive !== undefined) {
    if (!isObj(data.lastActive)) issue(warnings, 'lastActive', 'project.lastActive', 'lastActive 应为对象');
    else {
      for (const type of TYPES) {
        const remembered = data.lastActive[type];
        const list = data.pages[type];
        if (remembered === undefined) continue;
        if (!Array.isArray(list) || !list.some((p) => isObj(p) && p.id === remembered)) {
          issue(warnings, 'lastActive.' + type, 'project.lastActive.page', 'lastActive.' + type + ' 指向不存在的画布页：' + remembered);
        }
      }
    }
  } else {
    issue(warnings, 'lastActive', 'project.lastActive', '缺少 lastActive 字段');
  }
  if (!errors.length && !pagesAvailable.length) {
    issue(errors, 'pages', 'project.noPages', '没有任何可用画布页');
  }
  return { ok: errors.length === 0, errors, warnings };
}

/* ---------------- 修复 ---------------- */

function uniqueIdFactory(used) {
  return function (prefix) {
    let id;
    do { id = uid(prefix); } while (used.has(id));
    used.add(id);
    return id;
  };
}

function sanitizePageName(name) {
  return String(name == null ? '' : name).replace(/[<>:"\\|?*\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim() || '未命名';
}

/**
 * 修复 .mdd 结构问题并可选重新自动布局。
 * options.layout=true 时强制重排；options.type 只对指定图表类型重排（配合 layout）。
 * 返回 { project, changes }，changes 为每项修复说明。
 */
export function fixProject(engine, raw, options = {}) {
  const changes = [];
  const note = (path, message) => changes.push({ path, message });
  const forcedLayoutType = options.layout && options.type && TYPES.includes(options.type) ? options.type : null;
  const forcedLayoutAll = !!options.layout && !forcedLayoutType;

  const data = isObj(raw) ? clone(raw) : {};
  if (!isObj(raw)) note('', '顶层不是对象，已重置为空工程');
  if (data.kind !== FILE_KIND) { data.kind = FILE_KIND; note('kind', '已修正 kind 为 ' + FILE_KIND); }
  if (data.version !== FILE_VERSION) { data.version = FILE_VERSION; note('version', '已修正 version 为 ' + FILE_VERSION); }
  if (!nonEmptyStr(data.name)) { data.name = '未命名工程'; note('name', '已补全工程名称'); }
  if (!isStr(data.savedAt) || Number.isNaN(Date.parse(data.savedAt))) {
    data.savedAt = new Date().toISOString();
    note('savedAt', '已补全 savedAt');
  }
  if (!isObj(data.pages)) { data.pages = {}; note('pages', '缺少 pages 对象，已补建'); }

  const allPageIds = new Set();
  for (const type of TYPES) {
    for (const page of Array.isArray(data.pages[type]) ? data.pages[type] : []) {
      if (isObj(page) && nonEmptyStr(page.id)) allPageIds.add(page.id);
    }
  }
  const newPageId = uniqueIdFactory(allPageIds);

  for (const type of TYPES) {
    if (!Array.isArray(data.pages[type])) {
      data.pages[type] = [];
      note('pages.' + type, '已补建图表类型数组');
    }
    let list = data.pages[type];
    const cleaned = [];
    list.forEach((page, index) => {
      const pp = 'pages.' + type + '[' + index + ']';
      if (!isObj(page)) { note(pp, '已移除无效画布页（非对象）'); return; }
      cleaned.push(page);
    });
    list = cleaned;
    const names = new Set();
    list.forEach((page, index) => {
      const pp = 'pages.' + type + '[index]'.replace('index', String(index));
      if (!nonEmptyStr(page.id)) {
        page.id = newPageId('page');
        note(pp + '.id', '已补全画布页 id：' + page.id);
      }
      if (!nonEmptyStr(page.name)) {
        page.name = typeLabel(engine, type) + ' ' + (index + 1);
        note(pp + '.name', '已补全画布页名称：' + page.name);
      } else {
        page.name = sanitizePageName(page.name);
      }
      if (names.has(page.name)) {
        page.name = uniquePageName([...names], page.name);
        note(pp + '.name', '页名重复，已改用：' + page.name);
      }
      names.add(page.name);

      if (!isObj(page.state)) {
        page.state = createEmptyState(engine, type);
        note(pp + '.state', '画布状态无效，已替换为空状态');
        return;
      }
      const state = page.state;
      let needsLayout = false;

      if (type === 'sequence') {
        needsLayout = fixSequenceState(engine, state, pp + '.state', note, forcedLayoutAll || forcedLayoutType === type);
      } else {
        needsLayout = fixGraphState(engine, type, state, pp + '.state', note, forcedLayoutAll || forcedLayoutType === type);
      }

      if (needsLayout || forcedLayoutAll || forcedLayoutType === type) {
        try {
          const chart = chartOf(engine, type);
          if (typeof chart.autoLayout === 'function') {
            chart.autoLayout(state);
            note(pp + '.state', '已重新自动布局');
          }
        } catch (e) {
          note(pp + '.state', '自动布局失败：' + e.message);
        }
        state.view = computeView(type, state);
        note(pp + '.state.view', '已按内容重新计算视图');
      } else if (!isObj(state.view) || !isNum(state.view.x) || !isNum(state.view.y) || !isNum(state.view.k) || state.view.k <= 0) {
        state.view = computeView(type, state);
        note(pp + '.state.view', '已补全视图状态');
      }
    });
    if (!list.length) {
      const page = makePage(engine, type, typeLabel(engine, type) + ' 1', createEmptyState(engine, type), newPageId('page'));
      list.push(page);
      note('pages.' + type, '缺少画布页，已补空白页');
    }
    data.pages[type] = list;
  }

  // 重新核对全工程页面 id 唯一性（保留首次出现的 id）
  const seenIds = new Set();
  for (const type of TYPES) {
    for (const page of data.pages[type]) {
      if (seenIds.has(page.id)) {
        const old = page.id;
        page.id = newPageId('page');
        note('pages.' + type, '画布页 id 重复（' + old + '），已重新分配：' + page.id);
      }
      seenIds.add(page.id);
    }
  }

  // lastActive 与 active
  if (!isObj(data.lastActive)) { data.lastActive = {}; note('lastActive', '已补建 lastActive'); }
  for (const type of TYPES) {
    const list = data.pages[type];
    const remembered = data.lastActive[type];
    if (!list.some((p) => p.id === remembered)) {
      data.lastActive[type] = list[0].id;
      note('lastActive.' + type, '已修正为该类型首个画布页：' + list[0].id);
    }
  }
  if (!isObj(data.active) || !TYPES.includes(data.active.type) || !data.pages[data.active.type].some((p) => p.id === data.active.pageId)) {
    const fallbackType = isObj(data.active) && TYPES.includes(data.active.type) ? data.active.type : 'sequence';
    data.active = { type: fallbackType, pageId: data.lastActive[fallbackType] || data.pages[fallbackType][0].id };
    note('active', '已修正当前画布页为 ' + data.active.type + ' / ' + data.active.pageId);
  }
  return { project: data, changes };
}

function fixGraphState(engine, type, state, path, note, forceLayout) {
  const chart = chartOf(engine, type);
  const containerKinds = chart.containerKinds || {};
  let needsLayout = forceLayout;
  for (const key of ['nodes', 'edges']) {
    if (!Array.isArray(state[key])) {
      state[key] = [];
      note(path + '.' + key, '已补建空数组 ' + key);
    }
  }
  if (!Array.isArray(state.nodes)) state.nodes = [];
  if (!Array.isArray(state.edges)) state.edges = [];

  const usedNodeIds = new Set();
  state.nodes.forEach((n) => { if (isObj(n) && nonEmptyStr(n.id)) usedNodeIds.add(n.id); });
  const newNodeId = uniqueIdFactory(usedNodeIds);

  const keptNodes = [];
  const nodeIndex = new Map();
  state.nodes.forEach((rawNode, index) => {
    const np = path + '.nodes[' + index + ']';
    if (!isObj(rawNode)) { note(np, '已移除无效节点（非对象）'); return; }
    const n = rawNode;
    if (!nonEmptyStr(n.id)) {
      n.id = newNodeId('n');
      note(np + '.id', '已补全节点 id：' + n.id);
    } else if (nodeIndex.has(n.id)) {
      const old = n.id;
      n.id = newNodeId('n');
      note(np + '.id', '节点 id 重复（' + old + '），已重新分配：' + n.id);
    }
    nodeIndex.set(n.id, n);

    if (!chart.nodeKinds[n.kind]) {
      const fallback = defaultNodeKind(engine, type);
      note(np + '.kind', '节点类型无效（' + n.kind + '），已改为 ' + fallback);
      n.kind = fallback;
    }
    const cfg = chart.nodeKinds[n.kind] || {};
    if (!isStr(n.text)) {
      n.text = cfg.defaultText || '';
      note(np + '.text', '已补全节点文本');
    }
    if (!isNum(n.x) || !isNum(n.y)) {
      n.x = 0;
      n.y = 0;
      needsLayout = true;
      note(np, '节点缺少有效坐标，已标记自动布局');
    }
    if (!isNum(n.w) || n.w <= 0) {
      n.w = cfg.w || 140;
      note(np + '.w', '已补全节点宽度');
      needsLayout = true;
    }
    if (!isNum(n.h) || n.h <= 0) {
      n.h = cfg.h || 60;
      note(np + '.h', '已补全节点高度');
      needsLayout = true;
    }

    if (type === 'er' && n.kind === 'entity') {
      if (n.fields === undefined) n.fields = [];
      if (!Array.isArray(n.fields)) { n.fields = []; note(np + '.fields', '字段列表无效，已重置为空数组'); }
      n.fields = n.fields.filter(isObj).map((f, fi) => {
        if (!isStr(f.type)) { f.type = 'string'; note(np + '.fields[' + fi + '].type', '已补全字段类型'); }
        if (!isStr(f.name)) { f.name = 'field'; note(np + '.fields[' + fi + '].name', '已补全字段名'); }
        if (!Array.isArray(f.keys)) { f.keys = []; note(np + '.fields[' + fi + '].keys', '已补全 keys 数组'); }
        if (f.comment !== undefined && !isStr(f.comment)) { f.comment = ''; }
        return f;
      });
    }
    if (type === 'class') {
      for (const key of ['attributes', 'methods']) {
        if (n[key] === undefined) continue;
        if (!Array.isArray(n[key]) || n[key].some((v) => !isStr(v))) {
          n[key] = Array.isArray(n[key]) ? n[key].map((v) => String(v)) : [];
          note(np + '.' + key, '已规范为字符串数组');
        }
      }
      if (n.annotation !== undefined && !isStr(n.annotation)) { delete n.annotation; note(np + '.annotation', '已移除无效注解'); }
    }
    keptNodes.push(n);
  });
  state.nodes = keptNodes;
  const byId = new Map(state.nodes.map((n) => [n.id, n]));

  // 清理容器引用：悬空、指向非容器、自引用与环
  for (const n of state.nodes) {
    if (!n.containerId) { if (n.containerId === null) delete n.containerId; continue; }
    const parent = byId.get(n.containerId);
    if (!parent) { delete n.containerId; note(path + '.nodes[' + n.id + '].containerId', '已移除指向不存在节点的容器引用'); continue; }
    if (parent.id === n.id) { delete n.containerId; note(path + '.nodes[' + n.id + '].containerId', '已移除自引用容器'); continue; }
    if (!containerKinds[parent.kind]) {
      delete n.containerId;
      note(path + '.nodes[' + n.id + '].containerId', '已移除指向非容器节点的引用：' + parent.id);
    }
  }
  for (const n of state.nodes) {
    if (!n.containerId) continue;
    const seen = new Set([n.id]);
    let cur = n;
    let broken = false;
    let guard = 0;
    while (cur && cur.containerId && guard++ < state.nodes.length + 2) {
      if (seen.has(cur.containerId)) { broken = true; break; }
      seen.add(cur.containerId);
      cur = byId.get(cur.containerId);
    }
    if (broken) {
      note(path + '.nodes[' + n.id + '].containerId', '容器引用成环，已断开');
      delete n.containerId;
    }
  }

  // 类型特有引用
  if (type === 'state') {
    for (const n of state.nodes) {
      if (n.noteOf !== undefined && n.noteOf !== null && !byId.has(n.noteOf)) {
        delete n.noteOf;
        note(path + '.nodes[' + n.id + '].noteOf', '已移除悬空的备注指向：' + n.noteOf);
      }
    }
  }
  if (type === 'class') {
    for (const n of state.nodes) {
      if (n.noteFor !== undefined && n.noteFor !== null && !byId.has(n.noteFor)) {
        delete n.noteFor;
        note(path + '.nodes[' + n.id + '].noteFor', '已移除悬空的备注指向：' + n.noteFor);
      }
    }
  }

  // 连线
  const usedEdgeIds = new Set();
  state.edges.forEach((e) => { if (isObj(e) && nonEmptyStr(e.id)) usedEdgeIds.add(e.id); });
  const newEdgeId = uniqueIdFactory(usedEdgeIds);
  const keptEdges = [];
  state.edges.forEach((rawEdge, index) => {
    const ep = path + '.edges[' + index + ']';
    if (!isObj(rawEdge)) { note(ep, '已移除无效连线（非对象）'); return; }
    const e = rawEdge;
    if (!nonEmptyStr(e.id)) {
      e.id = newEdgeId('e');
      note(ep + '.id', '已补全连线 id：' + e.id);
    } else if (keptEdges.some((x) => x.id === e.id)) {
      const old = e.id;
      e.id = newEdgeId('e');
      note(ep + '.id', '连线 id 重复（' + old + '），已重新分配：' + e.id);
    }
    if (!byId.has(e.from) || !byId.has(e.to)) {
      note(ep, '已移除悬空连线（' + e.from + ' → ' + e.to + '）');
      return;
    }
    if (!chart.edgeKinds || !chart.edgeKinds[e.kind]) {
      const fallback = defaultEdgeKind(engine, type);
      note(ep + '.kind', '连线类型无效（' + e.kind + '），已改为 ' + fallback);
      e.kind = fallback;
    }
    if (!isStr(e.text)) {
      e.text = '';
      note(ep + '.text', '已补全连线文本');
    }
    if (e.dashed !== undefined && typeof e.dashed !== 'boolean') e.dashed = !!e.dashed;
    keptEdges.push(e);
  });
  state.edges = keptEdges;
  return needsLayout;
}

function fixSequenceState(engine, state, path, note, forceLayout) {
  let needsLayout = forceLayout;
  for (const key of ['participants', 'messages', 'groups', 'notes', 'rects']) {
    if (!Array.isArray(state[key])) {
      state[key] = [];
      note(path + '.' + key, '已补建空数组 ' + key);
    }
  }
  if (typeof state.autonumber !== 'boolean') { state.autonumber = state.autonumber !== false; }
  if (!isNum(state.bottomExtra)) state.bottomExtra = 0;

  // 参与者
  const usedPids = new Set();
  state.participants.forEach((p) => { if (isObj(p) && nonEmptyStr(p.id)) usedPids.add(p.id); });
  const newPid = uniqueIdFactory(usedPids);
  const keptParts = [];
  let laneDirty = false;
  state.participants.forEach((rawP, index) => {
    const pp = path + '.participants[' + index + ']';
    if (!isObj(rawP)) { note(pp, '已移除无效参与者（非对象）'); return; }
    const p = rawP;
    if (!nonEmptyStr(p.id)) { p.id = newPid('p'); note(pp + '.id', '已补全参与者 id：' + p.id); }
    else if (keptParts.some((x) => x.id === p.id)) { const old = p.id; p.id = newPid('p'); note(pp + '.id', '参与者 id 重复（' + old + '），已重新分配：' + p.id); }
    if (!nonEmptyStr(p.name)) { p.name = '参与者'; note(pp + '.name', '已补全参与者名称'); }
    if (!isNum(p.x)) { p.x = 0; laneDirty = true; note(pp + '.x', '参与者缺少有效 x，已标记重新排布泳道'); }
    keptParts.push(p);
  });
  state.participants = keptParts;
  if (laneDirty || forceLayout) {
    state.participants.forEach((p, i) => { if (laneDirty) p.x = 176 + i * 210; });
    if (laneDirty) note(path + '.participants', '已按 210 间距重排参与者泳道');
  }
  const pids = new Set(state.participants.map((p) => p.id));

  // 消息
  const usedMids = new Set();
  state.messages.forEach((m) => { if (isObj(m) && nonEmptyStr(m.id)) usedMids.add(m.id); });
  const newMid = uniqueIdFactory(usedMids);
  const keptMsgs = [];
  state.messages.forEach((rawM, index) => {
    const mp = path + '.messages[' + index + ']';
    if (!isObj(rawM)) { note(mp, '已移除无效消息（非对象）'); return; }
    const m = rawM;
    if (!nonEmptyStr(m.id)) { m.id = newMid('m'); note(mp + '.id', '已补全消息 id：' + m.id); }
    else if (keptMsgs.some((x) => x.id === m.id)) { const old = m.id; m.id = newMid('m'); note(mp + '.id', '消息 id 重复（' + old + '），已重新分配：' + m.id); }
    if (!pids.has(m.from) || !pids.has(m.to)) {
      note(mp, '已移除参与者不存在或悬空的消息（' + m.from + ' → ' + m.to + '）');
      return;
    }
    if (!isStr(m.text)) { m.text = ''; note(mp + '.text', '已补全消息文本'); }
    if (m.dashed !== undefined && typeof m.dashed !== 'boolean') m.dashed = !!m.dashed;
    if (!isNum(m.y)) { m.y = 0; needsLayout = true; note(mp + '.y', '消息缺少有效 y，已标记自动布局'); }
    if (m.h !== undefined && !isNum(m.h)) delete m.h;
    keptMsgs.push(m);
  });
  state.messages = keptMsgs;
  const mids = new Set(state.messages.map((m) => m.id));

  // 分组
  const usedGids = new Set();
  state.groups.forEach((g) => { if (isObj(g) && nonEmptyStr(g.id)) usedGids.add(g.id); });
  const newGid = uniqueIdFactory(usedGids);
  const keptGroups = [];
  state.groups.forEach((rawG, index) => {
    const gp = path + '.groups[' + index + ']';
    if (!isObj(rawG)) { note(gp, '已移除无效分组（非对象）'); return; }
    const g = rawG;
    if (!nonEmptyStr(g.id)) { g.id = newGid('g'); note(gp + '.id', '已补全分组 id：' + g.id); }
    else if (keptGroups.some((x) => x.id === g.id)) { const old = g.id; g.id = newGid('g'); note(gp + '.id', '分组 id 重复（' + old + '），已重新分配：' + g.id); }
    if (!GROUP_TYPES.includes(g.type)) {
      const inferred = /^\s*(loop|alt|opt|par)\b/i.exec(String(g.text || ''));
      g.type = inferred ? inferred[1].toLowerCase() : 'alt';
      note(gp + '.type', '分组类型无效，已改为 ' + g.type);
      needsLayout = true;
    }
    if (!Array.isArray(g.msgIds)) { g.msgIds = []; note(gp + '.msgIds', '已补建 msgIds 数组'); }
    g.msgIds = g.msgIds.filter((mid) => mids.has(mid));
    if (!Array.isArray(g.dividers)) g.dividers = [];
    g.dividers = g.dividers.filter(isObj).map((d) => {
      if (!nonEmptyStr(d.id)) d.id = uid('div');
      if (!isStr(d.text)) d.text = '';
      if (!isNum(d.y)) { d.y = 0; needsLayout = true; }
      return d;
    });
    if (!isObj(g.pad)) g.pad = { l: 100, r: 100, t: 54, b: 42 };
    if (!isNum(g.x1) || !isNum(g.y1) || !isNum(g.x2) || !isNum(g.y2) || g.x2 <= g.x1 || g.y2 <= g.y1) {
      g.x1 = 0; g.y1 = 0; g.x2 = 0; g.y2 = 0;
      needsLayout = true;
      note(gp, '分组范围无效，已标记自动布局');
    }
    if (g.parentId === g.id) { g.parentId = null; note(gp + '.parentId', '分组不能以自身为父级，已清除'); }
    keptGroups.push(g);
  });
  state.groups = keptGroups;
  const gids = new Set(state.groups.map((g) => g.id));
  for (const g of state.groups) {
    if (!g.parentId) { if (g.parentId === null) delete g.parentId; continue; }
    if (!gids.has(g.parentId)) { note(path + '.groups[' + g.id + '].parentId', '已移除悬空父分组：' + g.parentId); delete g.parentId; continue; }
  }
  const gmap = new Map(state.groups.map((g) => [g.id, g]));
  for (const g of state.groups) {
    if (!g.parentId) continue;
    const seen = new Set([g.id]);
    let cur = g;
    let guard = 0;
    while (cur && cur.parentId && guard++ < state.groups.length + 2) {
      if (seen.has(cur.parentId)) {
        note(path + '.groups[' + g.id + '].parentId', '分组父子关系成环，已断开');
        delete g.parentId;
        break;
      }
      seen.add(cur.parentId);
      cur = gmap.get(cur.parentId);
    }
  }
  // 既没有直接消息也没有子分组的空分组无法计算范围，移除
  let pruned = true;
  while (pruned) {
    pruned = false;
    const parentIds = new Set(state.groups.map((g) => g.parentId).filter(Boolean));
    const next = state.groups.filter((g) => {
      const keep = (Array.isArray(g.msgIds) && g.msgIds.length > 0) || parentIds.has(g.id);
      if (!keep) {
        note(path + '.groups[' + g.id + ']', '分组不含任何有效消息与子分组，已移除');
        needsLayout = true;
      }
      return keep;
    });
    if (next.length !== state.groups.length) pruned = true;
    state.groups = next;
  }

  // 便签
  const usedNids = new Set();
  (state.notes || []).forEach((n) => { if (isObj(n) && nonEmptyStr(n.id)) usedNids.add(n.id); });
  const newNid = uniqueIdFactory(usedNids);
  const keptNotes = [];
  (state.notes || []).forEach((rawN, index) => {
    const np = path + '.notes[' + index + ']';
    if (!isObj(rawN)) { note(np, '已移除无效便签（非对象）'); return; }
    const n = rawN;
    if (!nonEmptyStr(n.id)) { n.id = newNid('note'); note(np + '.id', '已补全便签 id：' + n.id); }
    else if (keptNotes.some((x) => x.id === n.id)) { const old = n.id; n.id = newNid('note'); note(np + '.id', '便签 id 重复（' + old + '），已重新分配：' + n.id); }
    if (!['over', 'left', 'right'].includes(n.kind)) { n.kind = 'over'; note(np + '.kind', '便签类型无效，已改为 over'); }
    if (!Array.isArray(n.participants)) n.participants = [];
    n.participants = n.participants.filter((pid) => pids.has(pid));
    if (!n.participants.length) {
      note(np, '便签没有有效参与者，已移除');
      return;
    }
    if (!isStr(n.text)) n.text = '';
    if (!isNum(n.y)) { n.y = 0; needsLayout = true; note(np + '.y', '便签缺少有效 y，已标记自动布局'); }
    keptNotes.push(n);
  });
  state.notes = keptNotes;

  // 阶段框
  const usedRids = new Set();
  (state.rects || []).forEach((r) => { if (isObj(r) && nonEmptyStr(r.id)) usedRids.add(r.id); });
  const newRid = uniqueIdFactory(usedRids);
  const keptRects = [];
  (state.rects || []).forEach((rawR, index) => {
    const rp = path + '.rects[' + index + ']';
    if (!isObj(rawR)) { note(rp, '已移除无效阶段框（非对象）'); return; }
    const r = rawR;
    if (![r.x1, r.y1, r.x2, r.y2].every(isNum) || r.x2 <= r.x1 || r.y2 <= r.y1) {
      note(rp, '阶段框坐标无效，已移除');
      return;
    }
    if (!nonEmptyStr(r.id)) { r.id = newRid('rect'); note(rp + '.id', '已补全阶段框 id：' + r.id); }
    else if (keptRects.some((x) => x.id === r.id)) { const old = r.id; r.id = newRid('rect'); note(rp + '.id', '阶段框 id 重复（' + old + '），已重新分配：' + r.id); }
    if (!Number.isInteger(r.colorKey) || r.colorKey < 0 || r.colorKey > 4) r.colorKey = 0;
    if (!isNum(r.z)) r.z = 0;
    keptRects.push(r);
  });
  state.rects = keptRects;

  return needsLayout;
}
