#!/usr/bin/env node
// 生成 js/skill-pack.js：把整个 agent-skill 插件目录（含路由技能、子技能文档、脚本与设计器引擎副本）
// 嵌入为 global.SkillPack，供「Mermaid 图表设计器」帮助弹窗“保存 Skill 包到目录”使用。
// 同时把 js/ 下设计器核心脚本复制到 agent-skill/lib/engine/，供 Node 端脚本独立运行。
// 修改 agent-skill/ 或 js/ 核心脚本后运行：
//   node agent-skill/gen-pack.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const engineDir = join(here, 'lib', 'engine');

// 与设计器浏览器运行时一致的加载顺序（不含界面与多语言词典）
const ENGINE_FILES = [
  'util.js', 'i18n.js', 'render.js',
  'chart-hierarchy.js', 'chart-usecase.js', 'chart-dfd.js', 'chart-sequence.js',
  'chart-framework.js', 'chart-flowchart.js', 'chart-state.js', 'chart-er.js', 'chart-class.js',
  'mermaid.js'
];

const REQUIRED_FILES = [
  '.trae-plugin/plugin.json',
  'README.md',
  'lib/mdd.mjs',
  'skills/using-mermaid-designer/SKILL.md',
  'skills/mermaid-diagram-format/SKILL.md',
  'skills/mermaid-diagram-format/scripts/check.mjs',
  'skills/mdd-project-builder/SKILL.md',
  'skills/mdd-project-builder/scripts/build-mdd.mjs',
  'skills/mdd-project-reader/SKILL.md',
  'skills/mdd-project-reader/scripts/read-mdd.mjs',
  'skills/mdd-project-doctor/SKILL.md',
  'skills/mdd-project-doctor/scripts/doctor.mjs'
];

/* 1. 刷新设计器引擎副本 */
rmSync(engineDir, { recursive: true, force: true });
mkdirSync(engineDir, { recursive: true });
for (const name of ENGINE_FILES) {
  const src = join(root, 'js', name);
  if (!existsSync(src)) throw new Error('缺少设计器脚本：' + src);
  const code = readFileSync(src, 'utf8');
  const header = '/* 本文件由 agent-skill/gen-pack.mjs 从 js/' + name + ' 自动复制生成，请勿在此文件修改。 */\n';
  writeFileSync(join(engineDir, name), header + code, 'utf8');
}

/* 2. 收集插件文件树 */
const SKIP_NAMES = new Set(['gen-pack.mjs', '.DS_Store', 'Thumbs.db']);

function walk(dir, files) {
  const entries = readdirSync(dir).sort();
  for (const name of entries) {
    if (SKIP_NAMES.has(name)) continue;
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, files);
    } else if (stat.isFile()) {
      const rel = relative(here, full).split(sep).join('/');
      files.push({ path: rel, content: readFileSync(full, 'utf8') });
    }
  }
}

const missing = REQUIRED_FILES.filter((rel) => !existsSync(join(here, rel)));
if (missing.length) {
  console.error('缺少必要文件：\n  ' + missing.join('\n  '));
  process.exit(1);
}

const files = [];
walk(here, files);

const json = JSON.stringify(files, null, 2);
const header = [
  '/* 本文件由 agent-skill/gen-pack.mjs 生成，请勿手改。',
  ' * 修改 agent-skill 下的插件文件，或修改 js/ 下设计器核心脚本后，',
  ' * 运行 `node agent-skill/gen-pack.mjs` 重新生成。 */',
  ''
].join('\n');
const out = header + '(function (global) {\n  "use strict";\n  global.SkillPack = {\n    name: "mermaid-designer",\n    dirName: "mermaid-designer",\n    files: ' + json + '\n  };\n})(window);\n';
const target = join(root, 'js', 'skill-pack.js');
writeFileSync(target, out, 'utf8');
console.log('已同步设计器引擎副本：' + ENGINE_FILES.length + ' 个文件 -> agent-skill/lib/engine/');
console.log('已生成 ' + target + '（' + files.length + ' 个 Skill 文件）');
