---
name: mdd-project-builder
description: 生成或扩充「Mermaid 图表设计器」的 .mdd 工程文件。当用户要求创建 .mdd、把一张或多张 Mermaid 图写入工程文件、在 final-harness.mdd 等已有工程中新增或替换页面、一次生成多种图表类型的多页工程时使用。
---

# .mdd 工程生成与追加

本技能把 Mermaid 代码或画布状态编译为设计器可直接打开的 `.mdd` 工程。构建脚本直接调用设计器同源的解析与自动排列引擎：生成原生节点尺寸、容器归属、坐标、连线与视图，不需要 AI 手算坐标。

## 工作流程

1. **确认目标**：目标 `.mdd` 路径、工程名、每个页面的图表类型与页名；判断是新建、追加还是替换。
2. **保护现有内容**：目标文件已存在时，先用 `read-mdd.mjs` 了解现有页面（或至少确认文件存在）；默认只允许通过 `--merge`（spec 合并）或 `--add`（单页追加）修改，`--force` 仅在用户明确要求重建时使用。
3. **准备 Mermaid**：每页按 `mermaid-diagram-format` 规范编写，可先运行其 `check.mjs` 自检。前四类 `flowchart` 语法必须显式写 `type`。
4. **编写 spec 或使用 `--add`**：见下方 schema。
5. **执行构建脚本**：检查输出中的页面与校验结果；错误时按提示修正 type 或 Mermaid 后重跑。
6. **验收**：运行 `doctor.mjs <out.mdd>` 确认 0 错误，再用 `read-mdd.mjs <out.mdd> --brief`（或 `--page`）确认页面和内容；向用户报告文件路径、页面清单与校验结果。

脚本路径相对插件根目录 `<plugin>`（当前仓库中为 `agent-skill/`）：

```bash
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --help
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs <out.mdd>
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs <out.mdd> --brief
```

## 方式一：spec 文件（多页、多类型）

spec 是 JSON 文件，字段：

```json
{
  "name": "final-harness",
  "active": { "type": "framework", "page": "架构总览" },
  "pages": [
    {
      "type": "framework",
      "name": "架构总览",
      "mermaid": "flowchart TB\n  subgraph L1[\"接入层 Surfaces\"]\n    n1[\"CLI / headless\"]\n    n2[\"Web UI\"]\n  end\n  subgraph L2[\"能力层\"]\n    n3[\"LLM 适配\"]\n  end\n  n1 --> n3\n  n2 --> n3"
    },
    {
      "type": "sequence",
      "name": "启动时序",
      "mermaid": "sequenceDiagram\n  autonumber\n  participant p1 as 客户端\n  participant p2 as 网关\n  p1->>p2: 启动会话\n  p2-->>p1: 会话就绪"
    },
    {
      "type": "er",
      "name": "会话模型",
      "state": { "direction": "LR", "nodes": [], "edges": [], "view": { "x": 0, "y": 0, "k": 1 } },
      "layout": true
    }
  ]
}
```

字段规则：

| 字段 | 说明 |
| --- | --- |
| `name` | 工程名；新建时必填建议提供，合并时省略则保留原工程名 |
| `active` | 可选，`{ type, page }`；`page` 可写页名或页面 id；省略时合并保留原当前页、新建取第一个写入页 |
| `pages[]` | 必填非空数组，按顺序处理 |
| `pages[].type` | 图表类型 key（见路由技能速查表）。使用 `state` 时必填；使用 `mermaid` 时可省略，由首行关键字自动识别；`flowchart` 语法前四类必须显式写出 |
| `pages[].name` | 页名，可选；省略时自动命名为「类型名 1」「类型名 2」…；同一类型下不可重复 |
| `pages[].mermaid` | 标准化 Mermaid 文本；与 `state` 二选一 |
| `pages[].state` | 直接提供画布状态对象（结构见 `references/mdd-schema.md`）；与 `mermaid` 二选一；默认保留所给坐标，`"layout": true` 时重新自动布局 |
| `pages[].layout` | 仅对 `state` 生效：`true` 运行设计器自动布局；默认 `false` 保留原坐标 |

未知字段会报错（防止拼写错误被静默忽略）。`mermaid` 页面总会执行设计器导入时的自动布局。

```bash
# 新建工程（目标已存在时会拒绝）
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --spec project.spec.json --out final-harness.mdd

# 合并进已有工程：同类型同页名原地替换内容（保留页面 id 与位置），其余页面保持不变
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --spec patch.spec.json --out final-harness.mdd --merge

# 只有明确要求重建时才覆盖
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --spec project.spec.json --out final-harness.mdd --force
```

## 方式二：`--add` 追加单页

适合只增加或替换一张图。目标文件不存在时会新建工程（其余类型保留空白页）。

```bash
# 从文件读取 Mermaid
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --out final-harness.mdd --add \
  --type framework --name "架构总览" --file arch.mmd

# 直接传 Mermaid 文本；sequence / state / er / class 可省略 --type 自动识别
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --out final-harness.mdd --add \
  --name "启动时序" --mermaid "sequenceDiagram\n  participant p1 as 客户端\n  participant p2 as 网关\n  p1->>p2: 请求"

# 同类型同名页面已存在时必须加 --replace 才会替换内容（保留 id 与位置）
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --out final-harness.mdd --add \
  --type usecase --name "用户中心" --file uc.mmd --replace

# 新建工程时指定工程名（默认取 .mdd 文件名）
node <plugin>/skills/mdd-project-builder/scripts/build-mdd.mjs --out new.mdd --add \
  --project-name "我的系统" --type flowchart --name "下单流程" --file flow.mmd
```

`--add` 成功后会把当前页切到新页面并写入 `lastActive`。

## 类型选择速查

| 需求 | 写法 | type |
| --- | --- | --- |
| 树形层级 | `flowchart TD`，矩形节点与树边 | `hierarchy` |
| 用例图 | `flowchart LR`，`(["参与者"])` 与 `(("用例"))`，`-.->\|«include»\|` | `usecase` |
| 框架图 | `flowchart TB`，`subgraph` 表示层，层内矩形模块 | `framework` |
| 数据流图 | `flowchart LR`，处理 `(("…"))`，存储 `[("…")]` | `dfd` |
| 通用流程图 | `flowchart TD/LR/RL/BT`，判断、起止、子图等 | `flowchart` |
| 时序图 | `sequenceDiagram` | `sequence` |
| 状态机 | `stateDiagram-v2` | `state` |
| 实体关系图 | `erDiagram` | `er` |
| 类图 | `classDiagram` | `class` |

提示：

- 用例图的「系统边界」只存在于画布状态中，Mermaid 导入无法创建边界；需要边界时请用 `state` 页面或由用户在画布中补画。
- 层次图 / 用例图 / 框架图 / 数据流图都从 `flowchart` 语法解析；type 写错会得到错误的节点类型或解析报错，按报错中的「识别为 …」提示修正。
- 不支持的类型（`gantt`、`pie`、`mindmap`、`timeline`、`gitGraph` 等）不要写入 spec；告诉用户设计器不支持。

## 布局与视图

- `mermaid` 页面使用设计器各类型的自动排列：层次图按树分层、用例图边界网格与参与者左右排布、框架图按层堆叠并统一模块尺寸、数据流图分组网格 + 力导向、时序图按泳道与消息顺序排布分组、流程图/状态机按有向层级排布、ER 图与类图按分组网格排布。
- 每个页面写入后都会按 1280×800 参考视口计算 `view`，用户首次打开即可看到完整内容，无需手动「适应画布」。
- 生成结果写盘前会运行完整结构校验；有错误时不会写入任何文件。
- 需要手工布局时：先用 `read-mdd.mjs --json` 取出页面 `state`，修改坐标后放回 spec 的 `state`（默认 `layout: false` 保留坐标）；后续要重新自动排版用 `doctor.mjs --layout`。

## 安全与保留规则

- `--merge` / `--add` 只改目标页面：其他图表类型、其他画布页、页面顺序、页面 id 全部保留；替换已有页面时只替换 `state`。
- 合并或追加前会校验现有文件；如果现有 `.mdd` 已有结构错误，脚本会拒绝修改并列出错误，此时先运行 `doctor.mjs --fix` 再重试。
- 不使用 `--force` 覆盖已有工程，除非用户明确说“重建/覆盖整个工程”。
- 写入采用临时文件 + 原子重命名，避免写一半留下损坏文件。

## 常见错误

| 现象 | 处理 |
| --- | --- |
| `解析 Mermaid 失败：识别到的是一张「…」，与当前选中的「…」不匹配` | 按错误提示或报错中的识别类型修改 spec 的 `type` / `--type` |
| `无法从 Mermaid 代码首个关键字识别图表类型` | 补上首行类型关键字，或显式指定 `type` |
| `目标文件已存在` | 追加/合并用 `--merge` 或 `--add`；只有确认重建才用 `--force` |
| `页面已存在：… / …` | 需要覆盖该页内容时加 `--replace`，否则换页名 |
| `生成结果未通过校验，未写入文件` | 按列出的字段路径修正 spec 的 `state`；通常来自手写状态缺少必要数组或字段 |
| `spec 含有未知字段` / `未知字段` | 只保留 `type`、`name`、`mermaid`、`state`、`layout` |

完整字段语义与九类图表状态结构见 `references/mdd-schema.md`。
