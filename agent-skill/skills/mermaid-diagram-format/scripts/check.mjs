#!/usr/bin/env node
/*
 * check.mjs — Mermaid 格式校验器（供 AI Agent 调用）
 *
 * 零依赖、跨平台（Node.js >= 14，ESM）。用于校验生成的 Mermaid 代码是否符合
 * 「Mermaid 图表设计器」所能导入的格式（九类图表：层次图、用例图、框架图、
 * 数据流图、时序图、流程图、状态机、实体关系图、类图）。
 *
 * 用法：
 *   node check.mjs diagram.md              # 自动识别类型并校验
 *   node check.mjs --type class a.mmd      # 指定类型校验
 *   node check.mjs --json diagram.md       # 机器可读 JSON 输出
 *   cat diagram.md | node check.mjs -      # 从标准输入读取
 *
 * 退出码：0 表示通过；1 表示存在错误（warnings 不影响退出码）。
 */
import { readFileSync } from 'node:fs';
import { stdin as processStdin } from 'node:process';

const SUPPORTED = {
  hierarchy: '层次图（flowchart TD）',
  usecase: '用例图（flowchart LR）',
  framework: '框架图（flowchart TB + subgraph）',
  dfd: '数据流图（flowchart LR）',
  sequence: '时序图（sequenceDiagram）',
  flowchart: '流程图（flowchart）',
  state: '状态机（stateDiagram-v2）',
  er: '实体关系图（erDiagram）',
  class: '类图（classDiagram）'
};

const UNSUPPORTED = /^(gantt|pie|journey|mindmap|timeline|quadrantChart|xychart-beta|sankey-beta|gitGraph|kanban|architecture-beta|block-beta|zenuml|c4|requirementDiagram)\b/i;

/* ---------------- 工具函数 ---------------- */

function stripFence(raw) {
  let text = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');
  // 去掉 frontmatter（文件开头的 --- ... ---）
  text = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
  // 去掉 ```mermaid ... ``` 围栏，保留内部内容
  text = text.replace(/```+\s*mermaid\b[^\n]*\n/gi, '').replace(/```+/g, '');
  // 去掉 %%{init:...}%% 与 %% 注释行
  text = text.replace(/%%\{[^]*?%%/g, '');
  text = text.split('\n').map(function (l) {
    return /^\s*%%/.test(l) ? '' : l;
  }).join('\n');
  return text.trim();
}

function linesOf(text) {
  return text.split('\n').map(function (l) { return l.replace(/\s+$/, ''); });
}

function firstKeyword(lines) {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('%%')) continue;
    if (line.startsWith('---')) continue;
    return line;
  }
  return '';
}

function detectType(text) {
  const kw = firstKeyword(linesOf(text)).replace(/[{:].*$/, '');
  if (/^sequenceDiagram$/i.test(kw)) return 'sequence';
  if (/^stateDiagram(-v2)?$/i.test(kw)) return 'state';
  if (/^erDiagram$/i.test(kw)) return 'er';
  if (/^classDiagram$/i.test(kw)) return 'class';
  if (/^(flowchart|graph)\b/i.test(kw)) return 'flowchart';
  return null;
}

/* ---------------- 校验结果收集 ---------------- */

class Report {
  constructor(type) {
    this.type = type;
    this.errors = [];
    this.warnings = [];
  }
  error(line, message) { this.errors.push({ line, message }); }
  warn(line, message) { this.warnings.push({ line, message }); }
}

/* ---------------- 通用：结构平衡（subgraph / end 等） ---------------- */

// 在指定行区间内做「开/闭关键字」配对；返回未闭合的开关键字列表
function balancedBlocks(lines, openRe, closeRe, report, openLabel, closeLabel, startAt) {
  const stack = [];
  for (let i = startAt; i < lines.length; i++) {
    const raw = lines[i];
    const t = raw.trim();
    if (openRe.test(t)) {
      stack.push({ line: i + 1, text: t });
    } else if (closeRe.test(t)) {
      if (!stack.length) {
        report.error(i + 1, `多余的 \`${closeLabel}\`，没有对应的 \`${openLabel}\``);
      } else {
        stack.pop();
      }
    }
  }
  stack.forEach(function (o) {
    report.error(o.line, `\`${o.text.trim()}\` 缺少对应的 \`${closeLabel}\``);
  });
  return stack.length === 0;
}

/* ---------------- 各类型校验器 ---------------- */

// flowchart 系（层次图/用例图/框架图/数据流图共用）
const FLOW_SHAPE_OPEN = ['[["', '(["', '[("', '(("', '((("', '{{', '[[', '[(', '((', '[/', '[\\', '([', '[', '(', '{', '>'];
const FLOW_SHAPE_CLOSE = ['"]]', '"])', '")]', '"))', '")))', '}}', ']]', ')]', '))', '/]', '\\]', '])', ']', ')', '}', ']'];

function checkFlow(lines, report) {
  const head = firstKeyword(lines);
  const m = /^(flowchart|graph)\s+([A-Za-z]+)?/i.exec(head.trim());
  if (!m) {
    report.error(1, `首行应以 \`flowchart <方向>\` 开头（当前：\`${head}\`）`);
    return;
  }
  const dir = (m[2] || '').toUpperCase();
  if (dir && !/^(TD|TB|BT|LR|RL)$/.test(dir)) {
    report.warn(1, `方向 \`${dir}\` 不在常用范围（TD/TB/BT/LR/RL）`);
  }
  if (!dir) report.warn(1, '未指定方向，建议写 `flowchart TD` 或 `flowchart LR`');

  balancedBlocks(lines, /^\s*subgraph\s+\S/i, /^\s*end\s*$/i, report, 'subgraph', 'end', 1);

  const edgeRe = /(?:<-->|<-\.->|<==>|-->|--x|--o|---|==>|-\.->|-\.-|===|~~~|--)/;
  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i];
    const t = raw.trim();
    if (!t || t.startsWith('%%')) continue;
    // 指令类，跳过
    if (/^(subgraph\s|end\s*$|style\s|classDef\s|class\s|linkStyle\s|click\s|direction\s)/i.test(t)) continue;
    // 形状简写（无括号文本节点）
    if (/^\s*[A-Za-z0-9_][\w.-]*\s*$/.test(t)) continue;
    // @{ shape: ... } 新式形状
    if (/[A-Za-z0-9_][\w.-]*\s*@\{\s*shape\s*:/i.test(t)) continue;

    if (edgeRe.test(t)) {
      // 连线：校验箭头/连接符是否成对出现（宽松：只提醒明显残缺）
      if (/^(?:(?:-->|--x|--o|-->|---|==>|-\.->|~~~|<-->|<==>|<-\.->)\s*\|?[^|]*\|?\s*)$/i.test(t)) {
        report.warn(i + 1, `连线疑似不完整：\`${t}\``);
      }
      continue;
    }

    // 否则视为节点声明，检查括号是否成对
    const body = t.replace(/^[A-Za-z0-9_][\w.-]*\s*/, '');
    if (!body) continue;
    const open = FLOW_SHAPE_OPEN.find(function (o) { return body.startsWith(o); });
    if (!open) {
      report.warn(i + 1, `无法识别的节点写法：\`${t}\``);
      continue;
    }
    const close = FLOW_SHAPE_CLOSE[FLOW_SHAPE_OPEN.indexOf(open)];
    const endIdx = body.length - close.length;
    if (!body.endsWith(close) && endIdx < 0) {
      report.warn(i + 1, `节点括号未闭合：\`${t}\``);
    }
  }
}

function checkSequence(lines, report) {
  const head = firstKeyword(lines);
  if (!/^sequenceDiagram$/i.test(head)) {
    report.error(1, `首行应为 \`sequenceDiagram\`（当前：\`${head}\`）`);
    return;
  }
  const openRe = /^\s*(loop|alt|opt|par|critical|break|rect)\b/i;
  const closeRe = /^\s*end\s*$/i;
  balancedBlocks(lines, openRe, closeRe, report, 'loop/alt/opt/par/rect', 'end', 1);

  const ARROW = /(?:-->>|->>|-->|->|--x|-\)|-\)\)|-x\))/;
  for (let i = 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t || t.startsWith('%%')) continue;
    if (/^(participant|actor|autonumber|Note|note|loop|alt|opt|par|critical|break|rect|end|else|and|title)\b/i.test(t)) continue;
    if (ARROW.test(t)) {
      // 消息应为 `from箭头to: 文本`（箭头两侧可有可无空格）
      const ok = /^(\S+?)\s*(?:-->>|->>|-->|->|--x|-\)|-\)\)|-x\))\s*(\S+?)\s*:/.test(t);
      if (!ok) report.warn(i + 1, `消息写法疑似不完整：\`${t}\``);
      continue;
    }
    // 其它行（如 Note 多行内容）忽略
  }
}

function checkState(lines, report) {
  const head = firstKeyword(lines);
  if (!/^stateDiagram(-v2)?$/i.test(head)) {
    report.error(1, `首行应为 \`stateDiagram-v2\`（当前：\`${head}\`）`);
    return;
  }
  // 复合状态花括号配对
  const stack = [];
  for (let i = 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t || t.startsWith('%%')) continue;
    const opens = (t.match(/{/g) || []).length;
    const closes = (t.match(/}/g) || []).length;
    if (/^\s*state\s+/.test(t) && /\{\s*$/.test(t)) stack.push(i + 1);
    if (/\}\s*$/.test(t) && !/\{\s*$/.test(t)) {
      if (!stack.length) report.error(i + 1, `多余的 \`}\`，没有对应的复合状态`);
      else stack.pop();
    }
  }
  stack.forEach(function (ln) { report.error(ln, '复合状态缺少对应的 `}`'); });
}

function checkEr(lines, report) {
  const head = firstKeyword(lines);
  if (!/^erDiagram$/i.test(head)) {
    report.error(1, `首行应为 \`erDiagram\`（当前：\`${head}\`）`);
    return;
  }
  const relRe = /(?:--|\.\.)/;
  const cardRe = /^[|o}{][o|]?--[o|][|o}{]?$/; // 简化基数检查（宽松）
  let entityCount = 0;
  for (let i = 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t || t.startsWith('%%')) continue;
    if (/^(direction|style|click|subgraph|end)\b/i.test(t)) continue;
    if (/\{\s*$/.test(t)) { entityCount++; continue; }
    if (/^\}\s*$/.test(t)) continue;
    if (/\btotal\b/i.test(t)) continue; // mermaid erDiagram 特殊属性
    if (relRe.test(t)) {
      // 关系行：应有左右两个实体与基数
      const seg = t.split(/:(.+)/)[0];
      const parts = seg.trim().split(/\s+/);
      if (parts.length < 3) report.warn(i + 1, `关系写法疑似不完整：\`${t}\``);
      continue;
    }
    // 实体首行（无字段）
    if (/^"?[A-Za-z0-9_][A-Za-z0-9_ -]*"?$/.test(t) || /^"[^"]+"$/.test(t)) { entityCount++; continue; }
  }
  if (!entityCount) report.warn(1, '未识别到实体，请用 `实体名 { ... }` 声明实体');
}

function checkClass(lines, report) {
  const head = firstKeyword(lines);
  if (!/^classDiagram$/i.test(head)) {
    report.error(1, `首行应为 \`classDiagram\`（当前：\`${head}\`）`);
    return;
  }
  balancedBlocks(lines, /^\s*(class|namespace)\s+\S.*\{\s*$/i, /^\s*}\s*$/i, report, 'class/namespace', '}', 1);

  const relRe = /(?:--\|>|<\|--|\*--|--\*|o--|--o|\.\.\|>|<\|\.\.|\.\.>|--|\.\.|\(\)--|--\(\))/;
  for (let i = 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t || t.startsWith('%%')) continue;
    if (/^(direction|style|click|class|namespace|note|classDef)\b/i.test(t)) continue;
    if (/^[A-Za-z0-9_][\w.-]*\s*\{\s*$/.test(t) || /^\}\s*$/.test(t)) continue;
    if (/^<<.+>>$/.test(t)) continue;
    if (/^[+~#-]\s*.+/.test(t)) continue; // 属性/方法
    if (relRe.test(t)) {
      const seg = t.split(/:(.+)/)[0];
      const parts = seg.trim().split(/\s+/);
      if (parts.length < 3) report.warn(i + 1, `关系写法疑似不完整：\`${t}\``);
      continue;
    }
    if (/^"?[A-Za-z0-9_][\w.]*"?$/.test(t)) continue; // 裸类名
  }
}

/* ---------------- 主流程 ---------------- */

function validate(text, forcedType) {
  const stripped = stripFence(text);
  if (!stripped) {
    return { ok: false, type: null, errors: [{ line: 1, message: '内容为空，请提供 Mermaid 代码' }], warnings: [] };
  }
  const lines = linesOf(stripped);
  const head = firstKeyword(lines);

  if (UNSUPPORTED.test(head)) {
    const kw = head.replace(/[{:].*$/, '');
    return {
      ok: false,
      type: null,
      errors: [{ line: 1, message: `不支持的图表类型「${kw}」。当前支持：${Object.values(SUPPORTED).join('、')}` }],
      warnings: []
    };
  }

  const detected = detectType(stripped);
  const type = forcedType || detected;
  if (!type) {
    return {
      ok: false,
      type: null,
      errors: [{ line: 1, message: `无法识别图表类型。请以 sequenceDiagram / stateDiagram-v2 / erDiagram / classDiagram / flowchart TD 开头` }],
      warnings: []
    };
  }
  if (!SUPPORTED[type]) {
    return { ok: false, type, errors: [{ line: 1, message: `不支持的图表类型「${type}」` }], warnings: [] };
  }

  const report = new Report(type);
  if (type === 'flowchart' || type === 'hierarchy' || type === 'usecase' || type === 'framework' || type === 'dfd') {
    checkFlow(lines, report);
  } else if (type === 'sequence') {
    checkSequence(lines, report);
  } else if (type === 'state') {
    checkState(lines, report);
  } else if (type === 'er') {
    checkEr(lines, report);
  } else if (type === 'class') {
    checkClass(lines, report);
  }

  if (forcedType && forcedType !== detected) {
    report.warn(1, `指定类型为「${forcedType}」，但代码识别为「${detected}」`);
  }

  return {
    ok: report.errors.length === 0,
    type,
    errors: report.errors,
    warnings: report.warnings
  };
}

/* ---------------- CLI ---------------- */

function parseArgs(argv) {
  const args = { type: null, json: false, file: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--type') { args.type = argv[++i]; }
    else if (a === '--json') { args.json = true; }
    else if (a === '-') { args.file = '-'; }
    else if (!a.startsWith('--') && !args.file) { args.file = a; }
  }
  return args;
}

async function readInput(file) {
  if (!file || file === '-') {
    const chunks = [];
    for await (const c of processStdin) chunks.push(c);
    return Buffer.concat(chunks).toString('utf8');
  }
  return readFileSync(file, 'utf8');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let text;
  try {
    text = await readInput(args.file);
  } catch (e) {
    console.error(`读取失败：${e.message}`);
    process.exit(2);
  }
  const result = validate(text, args.type);

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.ok ? 0 : 1);
  }

  const typeLabel = result.type ? SUPPORTED[result.type] || result.type : '未知';
  console.log(`图表类型：${typeLabel}`);
  if (result.errors.length) {
    console.log(`\n✗ 发现 ${result.errors.length} 个错误：`);
    result.errors.forEach(function (e) { console.log(`  [${e.line}] ${e.message}`); });
  }
  if (result.warnings.length) {
    console.log(`\n⚠ ${result.warnings.length} 个提示：`);
    result.warnings.forEach(function (w) { console.log(`  [${w.line}] ${w.message}`); });
  }
  if (result.ok) {
    console.log('\n✓ 校验通过');
  } else {
    console.log('\n✗ 校验未通过');
  }
  process.exit(result.ok ? 0 : 1);
}

main();
