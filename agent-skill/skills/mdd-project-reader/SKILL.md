---
name: mdd-project-reader
description: 读取并解释「Mermaid 图表设计器」.mdd 工程文件。当用户询问 .mdd 里有哪些图、某一页画了什么、导出 .mdd 中某页的 Mermaid 代码、读取工程结构以便继续编辑，或修改 .mdd 前需要先理解现有内容时使用。
---

# .mdd 工程读取与解释

脚本只读解析 `.mdd`，不改动文件：把九类图表、多画布页的工程转成人类和 AI 都能读懂的摘要，或导出为 Mermaid 代码 / 结构化 JSON。

## 常用命令

```bash
# 可读摘要：工程信息 + 每页节点层级、连线、字段、消息、分组、便签、阶段框
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd

# 只看工程与每页计数（大文件先看概览）
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --brief

# 按图表类型 / 页名 / 页面 id 过滤
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --type framework
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --page 架构总览 --coords

# 导出每页 Mermaid 代码（围栏代码块，可直接粘贴或交给 mermaid-diagram-format 校验）
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --mermaid
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --type sequence --mermaid

# 结构化 JSON：包含工程元信息、校验问题、每页完整 state（--mermaid 时附 mermaid 字符串）
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --json
node <plugin>/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --page 架构总览 --json --mermaid
```

`<plugin>` 为插件根目录（当前仓库中为 `agent-skill/`）。`--type` 接受类型 key（如 `framework`）或中文名（如 `框架图`）。

## 输出说明

| 选项 | 内容 |
| --- | --- |
| 默认 | 工程名、文件、保存时间、当前页、九类页面统计、校验概况；每页节点按容器层级缩进列出（含 kind、文本、id、字段/属性/方法），再列出连线（起点 → 终点、类型、标签）；时序图列出参与者、按时间排序的消息、分组及直接包含的消息、便签、阶段框 |
| `--brief` | 只列工程信息与每个页面的类型、页名、页面 id、元素计数，适合先判断读哪一页 |
| `--coords` | 在摘要中附带节点坐标尺寸、时序消息 y 坐标、页面视图参数 |
| `--mermaid` | 每个页面输出 `## 类型 / 页名 (id)` 与 ```` ```mermaid ```` 代码块；无法导出的页面会给出提示 |
| `--json` | 输出 `{ file, project, issues, pages[] }`；`pages[].state` 是对应图表类型的完整画布状态，`pages[].counts` 为计数，`pages[].active` 标记当前页 |
| `--page` / `--type` | 过滤输出；多个条件同时使用时取交集；无匹配页面返回退出码 2 并列出所有页面 |

摘要顶部会显示校验概况；存在结构错误时列出前几条并提示运行 `doctor.mjs`。读取本身不会修复文件。

## 使用方式

1. 大工程先用 `--brief` 看九类页面与计数，确定目标类型与页名。
2. 用 `--type` / `--page` 阅读目标页详细内容。
3. 需要把图表拿到别处渲染或审查：用 `--mermaid` 或 `--json --mermaid` 导出代码。
4. 需要修改工程：
   - 改文字、加页、替换整页内容 → 用 `mdd-project-builder`（`--spec --merge` 或 `--add [--replace]`）；
   - 修结构错误或重新自动布局 → 用 `mdd-project-doctor`。
5. JSON 中的 `pages[].state` 可以直接作为 builder spec 里 `state` 字段的底稿，改完后 `"layout": false` 保留坐标、`"layout": true` 重新自动布局。

## 注意

- 摘要中对换行文本用 ` / ` 折叠显示；JSON 保留原始换行。
- 用例图的系统边界存在于 `state.nodes`（kind 为 `boundary`）但不会出现在导出的 Mermaid 里，这是设计器的预期行为。
- 时序图消息索引按 y 排序编号；分组 `msgIds` 引用的是直接归属该组的消息。
- 节点 id、页面 id 在 JSON 中完整保留，可用作后续修改与校验的定位依据。
- 页面状态字段的完整语义见 `references/mdd-schema.md`。
