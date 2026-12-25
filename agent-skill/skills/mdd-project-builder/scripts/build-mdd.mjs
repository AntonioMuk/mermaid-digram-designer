#!/usr/bin/env node
/*
 * build-mdd.mjs — 生成或扩充「Mermaid 图表设计器」的 .mdd 工程文件
 * 用法：
 *   node build-mdd.mjs --spec spec.json --out project.mdd [--merge] [--force]
 *   node build-mdd.mjs --out project.mdd --add --type framework --name "架构总览" --file arch.mmd [--replace]
 *   node build-mdd.mjs --out project.mdd --add --type sequence --name "启动流程" --mermaid "sequenceDiagram\n..."
 */
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import {
  TYPES, loadEngine, chartOf, clone, createEmptyState, createProjectScaffold, isObj, nonEmptyStr,
  normalizeStateShape, computeView, readMddFile, writeMddFile, validateProject, pageIdSet, typeLabel
} from '../../../lib/mdd.mjs';

const USAGE = `用法：
  node build-mdd.mjs --spec <spec.json> --out <project.mdd> [--merge] [--force] [--json]
  node build-mdd.mjs --out <project.mdd> --add [--type <type>] [--name <页名>] (--file <file.mmd> | --mermaid <文本>) [--replace] [--json]

选项：
  --spec <file>     项目规格 JSON（见 skills/mdd-project-builder/SKILL.md）
  --out <file>      目标 .mdd 文件路径（必填）
  --merge           把 spec 页面合并进已存在的 .mdd；同类型同名页面原地替换，其余页面保持不变
  --force           允许覆盖已存在的 .mdd（新建工程时）
  --add             向 .mdd 追加单个页面（目标不存在时新建工程）
  --type <type>     图表类型：${TYPES.join(' / ')}
  --name <name>     --add 时为页面名；--spec 时为工程名（覆盖 spec.name）
  --project-name <name>  --add 新建工程时指定工程名（默认取 .mdd 文件名）
  --file <file>     从文件读取 Mermaid 代码
  --mermaid <text>  直接提供 Mermaid 代码文本
  --replace         --add 时若同类型同名页面已存在，原地替换其内容
  --json            输出机器可读 JSON 结果
  -h, --help        显示帮助`;

function parseArgs(argv) {
  const args = { spec: null, out: null, merge: false, force: false, add: false, type: null, name: null, projectName: null, file: null, mermaid: null, replace: false, json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--spec') args.spec = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--merge') args.merge = true;
    else if (a === '--force') args.force = true;
    else if (a === '--add') args.add = true;
    else if (a === '--type') args.type = argv[++i];
    else if (a === '--name') args.name = argv[++i];
    else if (a === '--project-name') args.projectName = argv[++i];
    else if (a === '--file') args.file = argv[++i];
    else if (a === '--mermaid') args.mermaid = argv[++i];
    else if (a === '--replace') args.replace = true;
    else if (a === '--json') args.json = true;
    else if (a === '-h' || a === '--help') args.help = true;
    else throw new Error('未知参数：' + a);
  }
  return args;
}

function fail(message) {
  const err = new Error(message);
  err.userFacing = true;
  return err;
}

function resolveType(engine, explicitType, mermaidText) {
  if (explicitType) {
    if (!TYPES.includes(explicitType)) {
      throw fail('不支持的 type「' + explicitType + '」。可用：' + TYPES.join('、'));
    }
    return explicitType;
  }
  const detected = engine.MermaidCodec.detectType(mermaidText);
  if (!detected) {
    throw fail('无法从 Mermaid 代码首个关键字识别图表类型；请用 --type / spec 的 type 字段显式指定。');
  }
  return detected;
}

function stateFromMermaid(engine, type, mermaidText, labelForError) {
  let state;
  try {
    state = engine.MermaidCodec.fromText(type, mermaidText);
  } catch (e) {
    let msg = '解析 Mermaid 失败：' + e.message;
    if (e.detectedType && e.detectedType !== type) {
      msg += '\n提示：代码识别为 ' + typeLabel(engine, e.detectedType) + '（type = ' + e.detectedType + '），请改用该 type。';
    } else if (/与当前选中的/.test(e.message || '') && TYPES.includes(type)) {
      msg += '\n提示：当前 type = ' + type + '。分层/用例/框架/数据流都使用 flowchart 语法，需按节点形状与结构选择正确的 type。';
    }
    throw fail(labelForError + '：' + msg);
  }
  return normalizeStateShape(type, clone(state));
}

function buildPageFromItem(engine, item, index, usedNamesByType, warnings) {
  const label = '第 ' + (index + 1) + ' 页' + (item && item.name ? '「' + item.name + '」' : '');
  if (!isObj(item)) throw fail(label + ' 不是对象');
  const allowed = ['type', 'name', 'mermaid', 'state', 'layout'];
  for (const key of Object.keys(item)) {
    if (!allowed.includes(key)) throw fail(label + ' 含有未知字段「' + key + '」；允许字段：' + allowed.join('、'));
  }
  if (item.name !== undefined && !nonEmptyStr(item.name)) throw fail(label + ' 的 name 应为非空字符串');
  const hasMermaid = item.mermaid !== undefined;
  const hasState = item.state !== undefined;
  if (hasMermaid === hasState) throw fail(label + ' 必须且只能提供 mermaid 或 state 其中一个');
  let type;
  let state;
  if (hasMermaid) {
    if (!nonEmptyStr(item.mermaid)) throw fail(label + ' 的 mermaid 应为非空字符串');
    type = resolveType(engine, item.type, item.mermaid);
    if (item.layout !== undefined) warnings.push(label + ' 使用 mermaid 时忽略 layout 字段（解析后总会执行自动布局）。');
    state = stateFromMermaid(engine, type, item.mermaid, label);
    state.view = computeView(type, state);
  } else {
    if (!item.type) throw fail(label + ' 使用 state 时必须显式提供 type');
    if (!TYPES.includes(item.type)) throw fail(label + ' 的 type 不受支持：' + item.type);
    if (!isObj(item.state)) throw fail(label + ' 的 state 应为对象');
    type = item.type;
    state = normalizeStateShape(type, clone(item.state));
    if (item.layout === true) {
      try {
        const chart = chartOf(engine, type);
        if (typeof chart.autoLayout === 'function') chart.autoLayout(state);
      } catch (e) {
        throw fail(label + ' 自动布局失败：' + e.message);
      }
    }
    state.view = computeView(type, state);
    if (item.layout === undefined) warnings.push(label + ' 使用 state 且未设置 layout=true，已保留原始坐标。');
  }
  const baseLabel = typeLabel(engine, type);
  const used = usedNamesByType.get(type) || new Set();
  let pageName;
  if (item.name !== undefined) {
    pageName = item.name;
    if (used.has(pageName)) throw fail(label + ' 的页名在 ' + type + ' 类型下重复：' + pageName);
  } else {
    let i = 1;
    while (used.has(baseLabel + ' ' + i)) i++;
    pageName = baseLabel + ' ' + i;
  }
  used.add(pageName);
  usedNamesByType.set(type, used);
  return { type, name: pageName, state };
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
  if (!args.out) {
    console.error('缺少 --out <project.mdd>\n\n' + USAGE);
    process.exit(2);
  }
  if (args.add && args.spec) {
    console.error('--add 与 --spec 不能同时使用');
    process.exit(2);
  }
  if (!args.add && !args.spec) {
    console.error('需要 --spec <file> 或 --add\n\n' + USAGE);
    process.exit(2);
  }
  if (args.add && (!!args.file === (args.mermaid !== null))) {
    console.error('--add 需要且只能提供 --file 或 --mermaid 其中一个');
    process.exit(2);
  }
  if (args.merge && args.force) {
    console.error('--merge 与 --force 不能同时使用');
    process.exit(2);
  }
  if (args.replace && !args.add) {
    console.error('--replace 仅用于 --add');
    process.exit(2);
  }

  const engine = loadEngine();
  const outPath = args.out;
  const exists = existsSync(outPath);
  const warnings = [];
  const actions = [];
  let project = null;
  let createdFresh = false;

  try {
    if (args.spec) {
      const specText = readFileSync(args.spec, 'utf8').replace(/^\uFEFF/, '');
      let spec;
      try { spec = JSON.parse(specText); } catch (e) { throw fail('spec 不是有效 JSON：' + e.message); }
      if (!isObj(spec)) throw fail('spec 顶层应为对象');
      for (const key of Object.keys(spec)) {
        if (!['name', 'active', 'pages'].includes(key)) throw fail('spec 含有未知字段「' + key + '」；允许字段：name、active、pages');
      }
      if (!Array.isArray(spec.pages) || !spec.pages.length) throw fail('spec.pages 应为非空数组');
      const projectName = args.name || spec.name;
      if (exists && args.merge) {
        const existing = readMddFile(outPath);
        const check = validateProject(engine, existing);
        if (!check.ok) {
          throw fail('现有 .mdd 校验未通过，拒绝合并。请先运行 doctor.mjs --fix <file> 或修复以下错误：\n' + check.errors.map((e) => '  [' + (e.path || '/') + '] ' + e.message).join('\n'));
        }
        project = clone(existing);
        if (!isObj(project.lastActive)) project.lastActive = {};
        for (const type of TYPES) {
          if (!Array.isArray(project.pages[type])) project.pages[type] = [];
        }
      } else {
        if (exists && !args.force) {
          throw fail('目标文件已存在：' + outPath + '\n请使用 --merge 合并页面，或使用 --force 覆盖重建。');
        }
        if (exists && args.force) warnings.push('已按 --force 覆盖现有文件：' + outPath);
        const fallbackName = projectName || basename(outPath).replace(/\.mdd$/i, '');
        project = createProjectScaffold(engine, fallbackName);
        createdFresh = true;
      }
      if (nonEmptyStr(projectName)) project.name = projectName;

      // 同一个 spec 内按实际类型检查页名冲突，再构建目标类型页面集
      const providedTypes = new Set();
      const specPagesByType = new Map();
      const usedNamesByType = new Map();
      spec.pages.forEach((item, i) => {
        const built = buildPageFromItem(engine, item, i, usedNamesByType, warnings);
        if (!specPagesByType.has(built.type)) specPagesByType.set(built.type, []);
        specPagesByType.get(built.type).push(built);
        providedTypes.add(built.type);
      });

      const allIds = pageIdSet(project);
      const newId = (prefix) => {
        let id;
        do { id = prefix + '-' + Math.random().toString(36).slice(2, 9); } while (allIds.has(id));
        allIds.add(id);
        return id;
      };

      for (const [type, pages] of specPagesByType) {
        if (!args.merge) {
          project.pages[type] = [];
        }
        for (const built of pages) {
          const list = project.pages[type];
          const existingIndex = list.findIndex((p) => p && p.name === built.name);
          if (existingIndex >= 0) {
            const page = list[existingIndex];
            page.state = built.state;
            actions.push({ action: 'replace', type, name: page.name, pageId: page.id });
            project.lastActive[type] = page.id;
          } else {
            const page = { id: newId('page'), name: built.name, state: built.state };
            list.push(page);
            actions.push({ action: 'add', type, name: page.name, pageId: page.id });
            project.lastActive[type] = page.id;
          }
        }
      }

      // 补齐未提供类型的 lastActive；新建工程时保留 scaffold 空白页
      for (const type of TYPES) {
        if (!providedTypes.has(type)) {
          if (!Array.isArray(project.pages[type]) || !project.pages[type].length) {
            project.pages[type] = [{ id: newId('page'), name: typeLabel(engine, type) + ' 1', state: createEmptyState(engine, type) }];
          }
        }
        if (!project.lastActive || !project.lastActive[type]) {
          if (!project.lastActive) project.lastActive = {};
          project.lastActive[type] = project.pages[type][0].id;
        }
      }

      // active 解析
      const existingActiveOk = isObj(project.active) && TYPES.includes(project.active.type) &&
        Array.isArray(project.pages[project.active.type]) &&
        project.pages[project.active.type].some((p) => p && p.id === project.active.pageId);
      if (spec.active !== undefined) {
        if (!isObj(spec.active) || !TYPES.includes(spec.active.type)) {
          throw fail('spec.active 应为 { type, page }，type 需为受支持类型');
        }
        const list = project.pages[spec.active.type] || [];
        let page = null;
        if (nonEmptyStr(spec.active.page)) {
          page = list.find((p) => p && (p.name === spec.active.page || p.id === spec.active.page));
          if (!page) throw fail('spec.active.page 未找到匹配页面：' + spec.active.type + ' / ' + spec.active.page);
        } else {
          page = list[0] || null;
        }
        if (!page) throw fail('spec.active 指向的图表类型没有页面：' + spec.active.type);
        project.active = { type: spec.active.type, pageId: page.id };
      } else if (!args.merge || !existingActiveOk) {
        const firstAction = actions[0];
        if (firstAction) {
          const page = project.pages[firstAction.type].find((p) => p && p.id === firstAction.pageId);
          project.active = { type: firstAction.type, pageId: page ? page.id : project.pages[firstAction.type][0].id };
        } else {
          project.active = { type: 'sequence', pageId: project.lastActive.sequence };
        }
      }
      createdFresh = false;
    } else {
      // --add 单页模式
      const mermaidText = args.file !== null ? readFileSync(args.file, 'utf8') : args.mermaid;
      if (!nonEmptyStr(mermaidText)) throw fail('Mermaid 代码为空');
      const type = resolveType(engine, args.type, mermaidText);
      const pageName = args.name || (typeLabel(engine, type) + ' 1');
      if (exists) {
        const existing = readMddFile(outPath);
        const check = validateProject(engine, existing);
        if (!check.ok) {
          throw fail('现有 .mdd 校验未通过，拒绝追加。请先运行 doctor.mjs --fix <file> 或修复以下错误：\n' + check.errors.map((e) => '  [' + (e.path || '/') + '] ' + e.message).join('\n'));
        }
        project = clone(existing);
        for (const t of TYPES) if (!Array.isArray(project.pages[t])) project.pages[t] = [];
      } else {
        project = createProjectScaffold(engine, nonEmptyStr(args.projectName) ? args.projectName : basename(outPath).replace(/\.mdd$/i, ''));
        createdFresh = true;
      }
      const state = stateFromMermaid(engine, type, mermaidText, '页面「' + pageName + '」');
      state.view = computeView(type, state);
      const allIds = pageIdSet(project);
      const newId = (prefix) => {
        let id;
        do { id = prefix + '-' + Math.random().toString(36).slice(2, 9); } while (allIds.has(id));
        allIds.add(id);
        return id;
      };
      if (createdFresh) {
        project.pages[type] = [];
      }
      const list = project.pages[type];
      const existingIndex = list.findIndex((p) => p && p.name === pageName);
      let page;
      if (existingIndex >= 0) {
        if (!args.replace) {
          throw fail('页面已存在：' + type + ' / ' + pageName + '。如需替换内容请加 --replace，或换一个 --name。');
        }
        page = list[existingIndex];
        page.state = state;
        actions.push({ action: 'replace', type, name: page.name, pageId: page.id });
      } else {
        page = { id: newId('page'), name: pageName, state };
        list.push(page);
        actions.push({ action: 'add', type, name: page.name, pageId: page.id });
      }
      if (!isObj(project.lastActive)) project.lastActive = {};
      project.lastActive[type] = page.id;
      project.active = { type, pageId: page.id };
    }

    // 写盘前校验
    project.savedAt = new Date().toISOString();
    const report = validateProject(engine, project);
    if (!report.ok) {
      const detail = report.errors.slice(0, 12).map((e) => '  [' + (e.path || '/') + '] ' + e.message).join('\n');
      const more = report.errors.length > 12 ? '\n  ...另有 ' + (report.errors.length - 12) + ' 个错误' : '';
      throw fail('生成结果未通过校验，未写入文件：\n' + detail + more);
    }
    writeMddFile(outPath, project);

    const result = {
      ok: true,
      out: outPath,
      project: project.name,
      savedAt: project.savedAt,
      actions: actions.map((a) => ({ action: a.action, type: a.type, label: typeLabel(engine, a.type), name: a.name, pageId: a.pageId })),
      pages: Object.fromEntries(TYPES.map((t) => [t, project.pages[t].length])),
      active: { type: project.active.type, pageId: project.active.pageId },
      warnings: warnings.concat(report.warnings.map((w) => (w.path ? '[' + w.path + '] ' : '') + w.message)),
      errors: []
    };
    if (args.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log('已写入：' + outPath);
      console.log('工程：' + project.name + '（' + TYPES.reduce((n, t) => n + project.pages[t].length, 0) + ' 页，覆盖 ' + TYPES.length + ' 类图表）');
      actions.forEach((a) => {
        console.log('  ' + (a.action === 'replace' ? '~ 替换' : '+ 新增') + ' ' + typeLabel(engine, a.type) + ' / ' + a.name + ' (' + a.pageId + ')');
      });
      console.log('校验：通过（0 错误，' + result.warnings.length + ' 提示）');
      if (result.warnings.length) {
        result.warnings.slice(0, 6).forEach((w) => console.log('  提示：' + w));
        if (result.warnings.length > 6) console.log('  ...另有 ' + (result.warnings.length - 6) + ' 条提示，运行 doctor.mjs 查看全部');
      }
    }
  } catch (e) {
    if (args.json) {
      console.log(JSON.stringify({ ok: false, error: e.message }, null, 2));
    } else {
      console.error(e.message);
    }
    process.exit(e.userFacing ? 1 : 2);
  }
}

main();
