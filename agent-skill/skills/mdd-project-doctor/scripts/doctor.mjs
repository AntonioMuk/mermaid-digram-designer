#!/usr/bin/env node
/*
 * doctor.mjs — 校验、修复并按需重排「Mermaid 图表设计器」.mdd 工程
 * 用法：
 *   node doctor.mjs project.mdd                 # 只校验
 *   node doctor.mjs project.mdd --fix           # 修复结构问题（仅在需要时重排受影响页面）
 *   node doctor.mjs project.mdd --fix --out fixed.mdd
 *   node doctor.mjs project.mdd --layout        # 强制自动布局（可配合 --type 限定图表类型）
 */
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  TYPES, loadEngine, readMddFile, writeMddFile, validateProject, fixProject, typeLabel
} from '../../../lib/mdd.mjs';

const USAGE = `用法：node doctor.mjs <project.mdd> [选项]

选项：
  --fix             修复可确定的结构问题（缺失字段、无效引用、重复 id、缺失/非法坐标等）
  --layout          强制运行设计器自动布局并重算视图（隐含修复；会覆盖手工坐标）
  --type <type>     配合 --layout 只重排指定图表类型（可用 key 或中文名）
  --out <file>      把修复结果写到另一个文件（默认原地写回；需配合 --fix 或 --layout）
  --backup          原地写回前把原文件复制为 <file>.bak
  --strict          存在提示（warning）也返回退出码 1
  --json            输出机器可读 JSON 结果
  -h, --help        显示帮助

退出码：0 通过（--fix 后无错误）；1 仍有错误或 --strict 下有提示；2 参数/读取错误。`;

function parseArgs(argv) {
  const args = { file: null, fix: false, layout: false, type: null, out: null, backup: false, strict: false, json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fix') args.fix = true;
    else if (a === '--layout') args.layout = true;
    else if (a === '--type') args.type = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--backup') args.backup = true;
    else if (a === '--strict') args.strict = true;
    else if (a === '--json') args.json = true;
    else if (a === '-h' || a === '--help') args.help = true;
    else if (!a.startsWith('--') && !args.file) args.file = a;
    else throw new Error('未知参数：' + a);
  }
  return args;
}

function resolveType(engine, input) {
  if (!input) return null;
  if (TYPES.includes(input)) return input;
  for (const type of TYPES) {
    if (typeLabel(engine, type) === input) return type;
  }
  throw new Error('未知图表类型：' + input + '（可用：' + TYPES.map((t) => t + '/' + typeLabel(engine, t)).join('、') + '）');
}

function printIssues(title, list) {
  if (!list.length) return;
  console.log(title + '（' + list.length + '）：');
  const limit = 40;
  list.slice(0, limit).forEach((e) => {
    console.log('  - [' + (e.path || '/') + '] (' + e.code + ') ' + e.message);
  });
  if (list.length > limit) console.log('  ...另有 ' + (list.length - limit) + ' 条，使用 --json 查看全部');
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
  const mutate = args.fix || args.layout;
  if (args.out && !mutate) {
    console.error('--out 需配合 --fix 或 --layout 使用');
    process.exit(2);
  }
  if (args.type && !args.layout) {
    console.error('--type 仅配合 --layout 使用');
    process.exit(2);
  }
  if (args.backup && !mutate) {
    console.error('--backup 仅配合 --fix 或 --layout 使用');
    process.exit(2);
  }

  let engine;
  let typeFilter = null;
  try {
    engine = loadEngine();
    typeFilter = resolveType(engine, args.type);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  let raw;
  try {
    raw = readMddFile(args.file);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }

  const before = validateProject(engine, raw);
  let report = before;
  let changes = [];
  let written = null;
  let backupPath = null;
  let projectName = raw && typeof raw === 'object' ? raw.name : null;

  if (mutate) {
    const fixed = fixProject(engine, raw, { layout: args.layout, type: typeFilter });
    const next = fixed.project;
    const after = validateProject(engine, next);
    changes = fixed.changes;
    report = after;
    projectName = next.name;
    const writeNeeded = args.layout || changes.length > 0 || !!args.out;
    if (writeNeeded) {
      const target = args.out || args.file;
      const samePath = resolve(target) === resolve(args.file);
      if (args.backup && samePath) {
        backupPath = args.file + '.bak';
        copyFileSync(args.file, backupPath);
      }
      writeMddFile(target, next);
      written = target;
    }
  }

  const ok = report.ok && !(args.strict && report.warnings.length);
  const result = {
    file: args.file,
    project: projectName,
    ok,
    strict: args.strict,
    before: { ok: before.ok, errors: before.errors.length, warnings: before.warnings.length },
    errors: report.errors,
    warnings: report.warnings,
    changes,
    written,
    backup: backupPath,
    layout: args.layout ? { type: typeFilter || 'all' } : null
  };

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log('文件：' + args.file);
    if (projectName) console.log('工程：' + projectName);
    console.log('校验结果：' + (report.ok ? '通过' : '未通过') + '（' + report.errors.length + ' 错误，' + report.warnings.length + ' 提示）'
      + (args.layout ? '；自动布局：' + (typeFilter ? typeLabel(engine, typeFilter) : '全部页面') : ''));
    printIssues('错误', report.errors);
    printIssues('提示', report.warnings);
    if (mutate) {
      if (changes.length) {
        console.log('已应用修复（' + changes.length + ' 项）：');
        changes.slice(0, 40).forEach((c) => console.log('  - [' + (c.path || '/') + '] ' + c.message));
        if (changes.length > 40) console.log('  ...另有 ' + (changes.length - 40) + ' 项');
      } else {
        console.log('未发现需要修复的结构问题。');
      }
      if (written) console.log('已写入：' + written + (backupPath ? '（原文件备份：' + backupPath + '）' : ''));
      else console.log('文件内容无变化，未写入。');
    } else if (report.warnings.length || report.errors.length) {
      console.log('可运行 --fix 修复结构问题；需要重新自动布局时加 --layout。');
    }
  }
  process.exit(ok ? 0 : 1);
}

main();
