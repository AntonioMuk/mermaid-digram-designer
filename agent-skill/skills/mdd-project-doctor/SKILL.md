---
name: mdd-project-doctor
description: 校验、修复并重排「Mermaid 图表设计器」的 .mdd 工程文件。当用户要求检查 .mdd 是否有效、.mdd 打不开或页面异常、修复工程结构、清理悬空连线/重复 id、按图表类型重新自动布局时使用。
---

# .mdd 工程校验、修复与重排

脚本把 `.mdd` 当作设计器工程做结构校验，并按固定规则修复可确定的问题；可选调用设计器自动排列引擎重排坐标。用于生成后的验收、手工改过 JSON 后的排错、以及用户要求“整理/重排”的场景。

## 命令

```bash
# 只校验（不改文件）
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd

# 修复结构问题并原地写回；仅有缺失/非法坐标的页面会自动重排
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --fix

# 修复到新文件，保留原文件不动
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --fix --out fixed.mdd

# 原地修复前备份为 final-harness.mdd.bak
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --fix --backup

# 强制重新自动布局；可用 --type 限定某类图表
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --layout
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --layout --type framework
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --layout --type 框架图 --out laid-out.mdd

# 机器可读结果；--strict 让提示也算失败
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --json
node <plugin>/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd --strict
```

退出码：`0` 无错误（`--strict` 时还要求 0 提示）；`1` 仍有错误或 `--strict` 下有提示；`2` 参数或读取错误。

## 校验内容

**错误（会阻断正确加载）**

- 顶层不是对象、`kind` 不是 `mermaid-designer-project`、缺少 `pages`
- 页面不是对象、缺少 `id` / `name` / `state`、页面 id 全局重复
- 缺少必要数组：非时序图缺 `nodes`/`edges`；时序图缺 `participants`/`messages`/`groups`
- 节点/连线缺少 id 或重复、节点类型或连线类型不在所属图表允许范围、节点缺少有效坐标或尺寸、连线起点/终点不存在
- 节点 `containerId` 指向不存在的节点或形成环
- 时序图：参与者 id/名称/横坐标缺失或重复、消息起点/终点不存在或缺少 y、分组类型非法/范围无效/父级不存在或成环、便签缺少 y、阶段框坐标无效
- ER 实体 `fields` 非法；类图 `attributes`/`methods` 不是字符串数组；状态机备注 `noteOf`、类图 `noteFor` 指向不存在的节点

**提示（不影响加载，但值得关注）**

- 缺少图表类型数组、缺少 `active` / `lastActive` 或指向不存在页面、视图状态缺失或无效
- 同一类型下页名重复、未知图表类型 key
- 连线类型以外的字段异常、ER 关系 marker 或类图 marker 取值不在允许范围
- 布局诊断：节点重叠（排除容器与其后代的包含关系）、时序图参与者横坐标未递增
- 序号/文本字段类型不符合预期

## `--fix` 修复规则

只做确定性修复，不改写内容语义：

- 补全 `kind`、`version`、`name`、`savedAt`；补建缺失的图表类型数组与空白页；保留未识别的额外字段与未知类型数据。
- 修复页面和节点的缺失/重复 id、缺失名称与重复页名（追加序号）、缺失节点文本（取该类型默认文本）；重置无效 `containerId`（悬空、指向非容器、自引用、成环）。
- 清理无效连线：悬空起点/终点直接移除；无效连线类型回退为该图表默认连线类型；补全连线文本。
- ER 实体字段补全类型/名称/keys 数组；类图成员统一为字符串数组；移除悬空 `noteOf`/`noteFor`。
- 时序图：移除引用不存在参与者的消息和失去全部参与者的便签；重排缺失泳道坐标的参与者（间距 210）；补齐分组类型、msgIds、分割线、父级成环清理；移除无效阶段框；缺失范围/坐标的页面标记重排。
- 坐标缺失或非法的页面才触发自动布局；其余页面坐标保持原样。`--layout` 才会强制重排指定范围（未给 `--type` 时为全部页面），并重算每个重排页面的视图。
- 每个页面的视图无效时会按内容重新计算；修复完成后写回并再次校验。

`--fix` 不会：

- 猜测或改写节点文本、页名、关系标签来“美化”内容；
- 删除未知图表类型的额外数据；
- 在未给 `--layout` 时重排已有合法坐标的页面。

## 工作方式

1. 先不带参数校验，阅读错误与提示；如需机器处理加 `--json`。
2. 结构问题运行 `--fix`；如要保留原文件同时输出结果，用 `--fix --out`；原地修复且担心回退时加 `--backup`。
3. 只有用户要求“重新排版/自动排列/布局乱了”或确认要覆盖手工坐标时，才运行 `--layout`（可配 `--type` 只重排一类图表）。
4. 修复后用 `mdd-project-reader` 查看摘要确认关键页面；仍有错误时按错误路径定位内容，不要反复运行同一命令。
5. 向用户报告修复前后的错误/提示数量、写入路径、应用了哪些类型的修复、是否执行了自动布局。

字段语义与各类型画布状态结构见 `references/mdd-schema.md`。
