#!/usr/bin/env node
// 生成 js/skill-pack.js：把本包内文件内容嵌入为 global.SkillPack，
// 供「Mermaid 图表设计器」的帮助弹窗“保存 Skill 包到目录”功能使用。
// 修改 SKILL.md / scripts/check.mjs / README.md 后运行：
//   node agent-skill/gen-pack.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const files = [
  { path: 'SKILL.md', file: join(here, 'SKILL.md') },
  { path: 'scripts/check.mjs', file: join(here, 'scripts', 'check.mjs') },
  { path: 'README.md', file: join(here, 'README.md') }
];
const list = files.map(function (f) {
  return { path: f.path, content: readFileSync(f.file, 'utf8') };
});
const json = JSON.stringify(list, null, 2);

const header = [
  '/* 本文件由 agent-skill/gen-pack.mjs 生成，请勿手改。',
  ' * 修改 agent-skill 下的 SKILL.md / scripts/check.mjs / README.md 后，',
  ' * 运行 `node agent-skill/gen-pack.mjs` 重新生成。 */',
  ''
].join('\n');

const out = header + '(function (global) {\n  "use strict";\n  global.SkillPack = {\n    name: "mermaid-designer-format",\n    dirName: "mermaid-designer-format",\n    files: ' + json + '\n  };\n})(window);\n';

const target = join(root, 'js', 'skill-pack.js');
writeFileSync(target, out, 'utf8');
console.log('已生成 ' + target + '（' + list.length + ' 个文件）');
