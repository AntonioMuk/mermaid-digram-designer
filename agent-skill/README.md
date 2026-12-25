# Mermaid Designer Skill Plugin

面向 AI Agent 的「[Mermaid 图表设计器](..)」插件（Superpowers 风格）：一个路由技能加 4 个子技能，既能生成设计器可导入的标准化 Mermaid 图表，也能直接生成、读取、校验和修复设计器的 `.mdd` 工程文件（多图表类型、多画布页、原生画布状态与自动布局）。

## 目录结构

```
agent-skill/
├── .trae-plugin/
│   └── plugin.json                         # 插件清单（skills 指向 ./skills/）
├── README.md
├── gen-pack.mjs                            # 同步引擎副本并生成 js/skill-pack.js
├── references/
│   └── mdd-schema.md                       # .mdd 工程与九类画布状态完整字段参考
├── lib/
│   ├── mdd.mjs                             # 共享库：引擎加载、.mdd 校验/修复/视图适配
│   └── engine/                             # 设计器核心脚本的自动复制件（gen-pack.mjs 生成）
└── skills/
    ├── using-mermaid-designer/
    │   └── SKILL.md                        # 路由技能：按任务选择子技能
    ├── mermaid-diagram-format/
    │   ├── SKILL.md                        # 标准化 Mermaid 图表绘制规范（九类）
    │   └── scripts/check.mjs               # 零依赖 Mermaid 格式校验器
    ├── mdd-project-builder/
    │   ├── SKILL.md                        # .mdd 生成与追加（spec / --add）
    │   └── scripts/build-mdd.mjs
    ├── mdd-project-reader/
    │   ├── SKILL.md                        # .mdd 读取、摘要、Mermaid 导出
    │   └── scripts/read-mdd.mjs
    └── mdd-project-doctor/
        ├── SKILL.md                        # .mdd 校验、修复、重新布局
        └── scripts/doctor.mjs
```

## 四个子技能

| 子技能 | 作用 | 核心脚本 |
| --- | --- | --- |
| `mermaid-diagram-format` | 按九类图表规范生成可导入设计器的 Mermaid 代码并校验 | `check.mjs` |
| `mdd-project-builder` | 从 Mermaid 或多页 spec 生成 `.mdd`；向已有 `.mdd` 追加/替换页面 | `build-mdd.mjs` |
| `mdd-project-reader` | 读取 `.mdd`：摘要、JSON、导出每页 Mermaid | `read-mdd.mjs` |
| `mdd-project-doctor` | 校验 `.mdd` 结构；确定性修复；按类型自动重排 | `doctor.mjs` |

路由技能 `using-mermaid-designer` 负责根据请求选择子技能与串联流程，规则见 `skills/using-mermaid-designer/SKILL.md`。

## 安装

插件内的 `mdd-project-builder` / `mdd-project-reader` / `mdd-project-doctor` 共享 `lib/mdd.mjs` 与 `lib/engine/`，必须保留整个目录结构：

- **设计器内导出**：打开设计器 →「使用帮助」→「保存 Skill 包到目录」，会生成完整插件目录 `mermaid-designer/`（含 `.trae-plugin/plugin.json`、`skills/`、`lib/`、`references/`）。
- **手动安装**：把整个 `agent-skill/` 目录复制到所用 Agent 的插件目录（如 `~/.trae-cn/plugins/mermaid-designer/`），保持内部结构不变；支持插件清单的 Agent 会通过 `.trae-plugin/plugin.json` 的 `skills: "./skills/"` 自动发现全部子技能。
- 若所用 Agent 只支持单技能目录，也请把整个目录作为一个插件根放入，再加载 `skills/using-mermaid-designer/SKILL.md`，不要单独复制某个子技能文件夹（会缺少 `lib/`）。

## 快速使用

脚本均在插件根目录下执行，只需要 Node.js 18+（`check.mjs` 仅需 Node.js 14+），无 npm 依赖：

```bash
# 1. 校验 Mermaid 格式
node skills/mermaid-diagram-format/scripts/check.mjs diagram.md --json

# 2. 把多张图写入 .mdd（新建 / 合并）
node skills/mdd-project-builder/scripts/build-mdd.mjs --spec project.spec.json --out final-harness.mdd
node skills/mdd-project-builder/scripts/build-mdd.mjs --spec patch.spec.json --out final-harness.mdd --merge

# 2b. 追加或替换单页
node skills/mdd-project-builder/scripts/build-mdd.mjs --out final-harness.mdd --add \
  --type framework --name "架构总览" --file arch.mmd

# 3. 读取工程
node skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --brief
node skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --type framework
node skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --mermaid
node skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --json

# 4. 校验与修复
node skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd
node skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --fix --backup
node skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --layout --type framework
```

每个脚本都支持 `--help` 查看完整参数。

## 实现说明

- `.mdd` 生成不是手拼坐标：`build-mdd.mjs` 在 Node.js 的 `vm` 上下文中加载设计器同源的 `js/` 解析、自动布局与导出引擎（`lib/engine/` 自动复制件），因此生成的节点尺寸、容器层级、布局和 Mermaid 导出与设计器导入/导出行为一致。
- `lib/mdd.mjs` 统一提供结构校验、确定性修复、视图适配与读写；四个技能脚本共用，不重复实现。
- 引擎副本 `lib/engine/` 与嵌入包 `../js/skill-pack.js` 都是生成产物，请勿手改。

## 维护

修改 `agent-skill/` 内文件或设计器 `js/` 下核心脚本后运行：

```bash
node agent-skill/gen-pack.mjs
```

它会刷新 `agent-skill/lib/engine/` 下的 13 个引擎复制件，并把整个插件目录重新嵌入 `js/skill-pack.js`（供设计器帮助弹窗导出）。
