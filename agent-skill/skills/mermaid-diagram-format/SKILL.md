---
name: mermaid-diagram-format
description: 生成符合「Mermaid 图表设计器」可导入格式的 Mermaid 图表，并在输出前用校验脚本检查。当用户要求画层次图、用例图、框架图、数据流图、时序图、流程图、状态机、实体关系图、类图，或要求“生成 mermaid”“导出 mermaid 代码”“按设计器格式输出图表”时使用。
license: MIT
metadata:
  author: mermaid-digram-designer
  version: "2.0"
---

# Mermaid 图表设计器格式规范

本技能让 AI 生成「Mermaid 图表设计器」能直接导入编辑的 Mermaid 代码。该设计器支持九类图表，导入时按首行关键字识别类型，并要求代码符合对应语法；不符合会提示切换类型或无法导入。

如果需要把图表写入 `.mdd` 工程文件，完成本技能后交给 `mdd-project-builder`：它会把每页 Mermaid 代码解析成设计器原生画布状态并自动布局。

## 核心规则（务必遵守）

1. **首行必须是类型关键字**：`sequenceDiagram` / `stateDiagram-v2` / `erDiagram` / `classDiagram` / `flowchart <方向>`（或 `graph <方向>`）。
2. **不支持的类型直接拒绝**：`gantt`、`pie`、`journey`、`mindmap`、`timeline`、`gitGraph`、`kanban`、`architecture-beta`、`block-beta`、`zenuml`、`c4`、`requirementDiagram` 等无法导入。若用户要画这类图，请说明该设计器不支持。
3. **节点文本引号与转义**：文本一律放在双引号 `"..."` 内；文本中的 `"` 写成 `'`，`|` 写成 `/`，换行写成空格（设计器导出时即如此转义）。
4. **节点 ID**：用简短英文/数字 ID（如 `n1`、`A`、`CUSTOMER`），ID 与文本分离；不要用中文作 ID。
5. **缩进**：子图/分组内内容缩进两个空格；`subgraph ... end`、`state X { ... }`、`class X { ... }`、实体 `{ ... }`、时序分组 `loop ... end` 必须成对出现。
6. **先校验再输出**：把图表写入文件后，调用本技能目录下的 `scripts/check.mjs` 检查；退出码为 1 时先修正再输出。
7. **分层/用例/框架/数据流的选择**：这四类在 Mermaid 里都写成 `flowchart`，设计器需要显式类型才能正确归类——树形矩形层级用「层次图」，参与者 `(["…"])` 用「用例图」，`subgraph` 层包模块用「框架图」，处理 `(("…"))` + 存储 `[("…")]` 用「数据流图」。仅写 Mermaid 代码时可按结构选择语法；写入 `.mdd` 时必须在 spec 的 `type` 中写 `hierarchy` / `usecase` / `framework` / `dfd`。

## 校验脚本

```bash
node <plugin>/skills/mermaid-diagram-format/scripts/check.mjs diagram.md           # 自动识别类型
node <plugin>/skills/mermaid-diagram-format/scripts/check.mjs --type class a.mmd  # 指定类型
node <plugin>/skills/mermaid-diagram-format/scripts/check.mjs --json diagram.md    # JSON 输出（供程序读取）
```

校验脚本零依赖（仅需 Node.js ≥ 14），跨平台可运行。输出含行号的错误/提示；退出码 `0` 表示通过，`1` 表示有错误。`<plugin>` 为本插件根目录（当前仓库中为 `agent-skill/`）。

## 九类图表格式

### 1. 层次图（flowchart TD）

树形层级，节点为矩形，边为箭头。设计器类型 key：`hierarchy`。

```mermaid
flowchart TD
  n1["客户端"]
  n2["API 网关"]
  n3["订单服务"]
  n1 --> n2
  n2 -->|下单| n3
```

### 2. 用例图（flowchart LR）

参与者用 `(["名称"])`，用例用 `(("名称"))`；关联 `---`，泛化 `==>`，包含/扩展 `-.->|«include»|` / `-.->|«extend»|`。设计器类型 key：`usecase`（系统边界只在画布中存在，不随 Mermaid 导出）。

```mermaid
flowchart LR
  n1(["用户"])
  n2(("登录"))
  n3(("查看订单"))
  n1 --- n2
  n2 -.->|«include»| n3
```

### 3. 框架图（flowchart TB + subgraph）

层用 `subgraph L1["层名"] ... end` 嵌套，模块为矩形节点，调用 `-->`，数据流 `-.->`。设计器类型 key：`framework`。

```mermaid
flowchart TB
  subgraph L1["接入层"]
    n1["API 网关"]
  end
  subgraph L2["服务层"]
    n2["订单服务"]
  end
  n1 --> n2
```

### 4. 数据流图（flowchart LR）

外部实体 `["名称"]`，处理过程 `(("名称"))`，数据存储 `[("名称")]`，分组 `subgraph`，数据流 `-->|标签|`。设计器类型 key：`dfd`。

```mermaid
flowchart LR
  n1["客户"]
  n2(("下单处理"))
  n3[("订单表")]
  n1 -->|提交订单| n2
  n2 -->|写入| n3
```

### 5. 时序图（sequenceDiagram）

设计器类型 key：`sequence`。

```mermaid
sequenceDiagram
  autonumber
  participant p1 as 客户端
  participant p2 as 服务端
  p1->>p2: 请求
  p2-->>p1: 响应
  Note over p1,p2: 说明
  loop 重试
    p1->>p2: 重发
  end
```

要点：`participant 别名 as 显示名`；同步消息 `->>`，异步/返回 `-->>`；自调用 `A->>A:`；分组 `loop`/`alt`/`opt`/`par`（`alt` 用 `else`，`par` 用 `and` 分隔）；便签 `Note over A,B:`、`Note left of A:`、`Note right of A:`；阶段框 `rect rgb(…) ... end`。

### 6. 流程图（flowchart TD/LR/RL/BT）

设计器类型 key：`flowchart`。节点形状（文本放引号内）：

| 形状 | 写法 | 形状 | 写法 |
| --- | --- | --- | --- |
| 矩形/处理 | `id["文本"]` | 圆角/起止 | `id(["文本"])` |
| 判断 | `id{"文本"}` | 数据库/存储 | `id[("文本")]` |
| 圆形 | `id(("文本"))` | 子流程 | `id[["文本"]]` |
| 六边形 | `id{{"文本"}}` | 平行四边形/输入输出 | `id[/"文本"/]` |

连线：实线 `-->`、无箭头 `---`、虚线 `-.->`、粗线 `==>`、隐形 `~~~`；标签 `-->|标签|`；可链式 `a --> b --> c`。子图 `subgraph X["标题"] ... end`。样式 `style`、`classDef`、`class`、`linkStyle`、`click` 均可保留。

```mermaid
flowchart TD
  n1(["开始"])
  n2{"是否通过"}
  n3["处理"]
  n4(["结束"])
  n1 --> n2
  n2 -->|是| n3
  n2 -->|否| n4
  n3 --> n4
```

### 7. 状态机（stateDiagram-v2）

设计器类型 key：`state`。

```mermaid
stateDiagram-v2
  [*] --> 待支付
  待支付 --> 已支付 : 付款成功
  待支付 --> 已取消 : 取消
  已支付 --> [*]
  已取消 --> [*]
```

要点：起始/结束 `[*]`；普通状态 `state "名称" as 别名` 或直接 `名称`；迁移 `A --> B : 标签`；复合状态 `state 复合 { ... }`；并发 `--`；选择 `state x <<choice>>`、分叉 `<<fork>>`、汇合 `<<join>>`；备注 `note left/right of 状态 : 文本`。

### 8. 实体关系图（erDiagram）

设计器类型 key：`er`。

```mermaid
erDiagram
  CUSTOMER {
    string id PK
    string name "客户姓名"
  }
  ORDER ||--o{ LINE_ITEM : 包含
  CUSTOMER ||--o{ ORDER : 下单
```

要点：实体用 `实体名 { 类型 字段名 键 注释 }`（无字段时只写实体名）；键为 `PK`/`FK`/`UK`，字段注释放行尾引号内；关系基数：`||`（恰好一）、`o|`（零或一）、`|{`（一或多）、`o{`（零或多）；实线 `--`、虚线 `..`；关系标签 `: 标签`。

### 9. 类图（classDiagram）

设计器类型 key：`class`。

```mermaid
classDiagram
  direction LR
  class Animal {
    <<interface>>
    +String name
    +eat() void
  }
  class Dog {
    +bark() void
  }
  Dog --|> Animal : 继承
```

要点：`class 类名 { ... }` 内写 `<<interface>>`/`<<abstract>>` 注解、属性、方法；命名空间 `namespace 名称 { ... }`；关系：继承 `--|>`、实现 `..|>`、组合 `*--`、聚合 `o--`、关联 `-->`、依赖 `..>`、双向 `--`；多重度写在关系两端引号内 `A "1" -- "*" B`；备注 `note for 类名 "文本"`。

## 后续交接

- 需要写入或更新 `.mdd` 工程：使用 `mdd-project-builder`，不要手写 `.mdd` JSON。
- 需要校验已有 `.mdd` 或修复排版：使用 `mdd-project-doctor`。
- 需要查看 `.mdd` 内容或导出其中某页的 Mermaid：使用 `mdd-project-reader`。
