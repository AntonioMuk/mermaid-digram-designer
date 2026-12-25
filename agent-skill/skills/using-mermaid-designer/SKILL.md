---
name: using-mermaid-designer
description: 当任务涉及 Mermaid 图表、Mermaid 图表设计器或 .mdd 工程文件时使用——在生成、校验、写入、读取、修复或重排图表之前，先用本技能路由到对应子技能。
---

# Mermaid 图表设计器技能路由

本插件把「Mermaid 图表设计器」可用的图表规范与 `.mdd` 工程读写能力拆成 4 个子技能。收到与 Mermaid 图表或 `.mdd` 文件相关的请求后，先按下表选出一个子技能，再加载并严格按该子技能执行。

## 子技能路由

| 用户需求 | 子技能 | 交付物 |
| --- | --- | --- |
| 画图、补图、给一段 Mermaid 代码、要求可导入设计器的标准 Mermaid | `mermaid-diagram-format` | 通过校验的 Mermaid 代码或 `.mmd` 文件 |
| 新建 `.mdd`；把一张或多张 Mermaid/画布状态写入 `.mdd`；向已有 `.mdd` 追加或替换页面 | `mdd-project-builder` | 设计器可直接打开的 `.mdd` 文件 |
| 看看 `.mdd` 里有什么、解释工程结构、导出某页 Mermaid、读取 JSON 以继续编辑 | `mdd-project-reader` | 可读摘要 / 结构化 JSON / Mermaid 代码 |
| `.mdd` 打不开、怀疑结构损坏、校验、自动修复、按类型重新布局 | `mdd-project-doctor` | 校验报告与修复后的 `.mdd` |

组合场景按顺序串联：

- 「把这些图存进 `xxx.mdd`」：`mermaid-diagram-format` 定稿每页代码 → `mdd-project-builder` 写入 → `mdd-project-doctor` 校验 → `mdd-project-reader` 摘录确认。
- 「修改已有 `.mdd` 里的某页」：`mdd-project-reader` 先读懂现有内容 → `mdd-project-builder --add --replace` 或 `--spec --merge` 原地更新 → `mdd-project-doctor` 校验。
- 「`.mdd` 坏了/排版乱了」：`mdd-project-doctor` 先校验，必要时 `--fix` 或 `--layout`，再用 `mdd-project-reader` 确认。

## 调用方式

- 有 Skill 工具时：直接调用对应子技能名（如 `mermaid-diagram-format`）。
- 无 Skill 工具时：读取本插件下 `skills/<子技能名>/SKILL.md` 并按其执行。
- 下文的 `<plugin>` 指本插件根目录（包含 `.trae-plugin/plugin.json`、`skills/`、`lib/` 的目录）。在当前仓库中 `<plugin>` 为 `agent-skill/`。
- 所有脚本只需 Node.js 18+，无 npm 依赖。

## 图表类型速查

| type | 中文名 | Mermaid 首行 | 结构特征 |
| --- | --- | --- | --- |
| `hierarchy` | 层次图 | `flowchart TD` | 树形层级，矩形节点 |
| `usecase` | 用例图 | `flowchart LR` | 参与者 `(["…"])`、用例 `(("…"))` |
| `framework` | 框架图 | `flowchart TB` + `subgraph` | 层（subgraph）内放模块 |
| `dfd` | 数据流图 | `flowchart LR` | 处理 `(("…"))`、存储 `[("…")]` |
| `sequence` | 时序图 | `sequenceDiagram` | 生命线、消息、分组、便签、阶段框 |
| `flowchart` | 流程图 | `flowchart TD/LR/RL/BT` | 通用流程节点与子图 |
| `state` | 状态机 | `stateDiagram-v2` | 状态、迁移、复合状态、备注 |
| `er` | 实体关系图 | `erDiagram` | 实体字段与关系基数 |
| `class` | 类图 | `classDiagram` | 类、成员、命名空间与关系 |

前四类都使用 `flowchart` 语法，仅凭代码无法可靠区分，写入 `.mdd` 时必须在 spec 或 `--type` 中显式指定 `hierarchy` / `usecase` / `framework` / `dfd`。

不支持的类型：`gantt`、`pie`、`journey`、`mindmap`、`timeline`、`gitGraph`、`kanban`、`architecture-beta`、`block-beta`、`zenuml`、`c4`、`requirementDiagram`、`quadrantChart`、`xychart-beta`、`sankey-beta`。遇到这类请求要直接说明设计器不支持，不要硬改成其他类型。

## 统一规则

1. **先读后写**：修改已有 `.mdd` 前先用 `read-mdd.mjs` 读懂结构；禁止静默覆盖用户文件，合并用 `--merge`，追加用 `--add`，覆盖只在用户明确要求时用 `--force`。
2. **校验闭环**：Mermaid 文本用 `skills/mermaid-diagram-format/scripts/check.mjs` 校验；任何 `.mdd` 生成/修改后用 `skills/mdd-project-doctor/scripts/doctor.mjs` 校验到 0 错误；最后用 `read-mdd.mjs --brief` 或 `--page` 摘要确认页面与内容。
3. **不编造内容**：不臆造页面、字段、节点文本；用户没给的内容保持空白页或留空文本，无法确认的信息向用户提问。
4. **保持现有工作**：向已有 `.mdd` 增加或替换页面时，保留其他图表类型、其他画布页、页面 id 与手工坐标；不要顺带重排未涉及的页面。
5. **对外报告**：说明写入的文件路径、涉及的图表类型与页面名、校验结果；读取任务报告工程名、页面清单与关键内容。

## 详细参考

- 九类图表的 Mermaid 语法与转义规则：`skills/mermaid-diagram-format/SKILL.md`
- `.mdd` 文件与九类画布状态字段：`references/mdd-schema.md`
- 构建、读取、校验脚本参数：对应子技能的 `SKILL.md` 或执行脚本时加 `--help`
