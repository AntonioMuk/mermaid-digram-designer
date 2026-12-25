# .mdd 工程格式参考

`.mdd` 是「Mermaid 图表设计器」的工程文件，内容为 UTF-8 JSON。一个工程包含九类图表，每类图表有若干画布页；每页保存该图表类型的完整画布状态（节点/边或时序元素、坐标尺寸、视图）。设计器打开工程时按 `pages./<type>` 读取，忽略未知类型；某类型缺数组或缺页面时会自动补空白页。

AI 一般不需要手写本文件的坐标：用 `mdd-project-builder` 从 Mermaid 或多页 spec 生成，用 `mdd-project-reader` 读取，用 `mdd-project-doctor` 校验修复。

## 1. 顶层结构

```json
{
  "version": 1,
  "kind": "mermaid-designer-project",
  "name": "final-harness",
  "savedAt": "2026-12-25T06:09:33.434Z",
  "pages": {
    "hierarchy": [ /* Page[] */ ],
    "usecase": [ /* Page[] */ ],
    "framework": [ /* Page[] */ ],
    "dfd": [ /* Page[] */ ],
    "sequence": [ /* Page[] */ ],
    "flowchart": [ /* Page[] */ ],
    "state": [ /* Page[] */ ],
    "er": [ /* Page[] */ ],
    "class": [ /* Page[] */ ]
  },
  "active": { "type": "framework", "pageId": "page-o6ib9d2" },
  "lastActive": {
    "hierarchy": "page-2eek5bf",
    "usecase": "page-nza6jiz",
    "framework": "page-o6ib9d2",
    "dfd": "page-4yv8a5y",
    "sequence": "page-j924v4m",
    "flowchart": "page-9qcfw9t",
    "state": "page-3j5f0xc",
    "er": "page-dwumr93",
    "class": "page-6pure36"
  }
}
```

| 字段 | 说明 |
| --- | --- |
| `version` | 固定 `1` |
| `kind` | 固定 `"mermaid-designer-project"` |
| `name` | 工程名 |
| `savedAt` | ISO 时间字符串 |
| `pages` | 以九类图表 key 为键的页面数组；同一类型可多页 |
| `active` | 当前打开的图表类型与页面 id，`pageId` 必须存在于该类型页面中 |
| `lastActive` | 每类图表上次停留的页面 id |

页面对象：

```json
{ "id": "page-o6ib9d2", "name": "架构总览", "state": { /* 见下文 */ } }
```

- 页面 `id` 在整个工程内唯一（建议 `page-` 前缀）。
- 同类型页面 `name` 建议唯一；设计器打开时会自动给重名页面追加序号。
- `state.view = { x, y, k }`：画布视图。屏幕坐标 = 世界坐标 × k + (x, y)；`k` 为缩放，必须为正数。生成/重排页面时按 1280×800 参考视口自动计算居中铺满视图。

节点几何约定（除时序图外）：`x, y` 是节点中心，`w, h` 是宽高；连线终点参考节点 `id`。容器类节点（`containerId` 指向的父节点）通过包围盒包住子节点，子节点中心应落在容器范围内。

## 2. 层次图 `hierarchy`

```json
{
  "nodes": [
    { "id": "n-1", "kind": "hier", "x": 700, "y": 110, "w": 150, "h": 52, "text": "产品中台" }
  ],
  "edges": [
    { "id": "e-1", "from": "n-1", "to": "n-2", "kind": "tree", "text": "" }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- `kind` 仅 `hier`；默认尺寸 `150×52`。
- 连线 `kind` 仅 `tree`，方向 `from`（父）→ `to`（子）；`text` 可作边标签（导出为 `-->|标签|`）。
- 无容器；层级深度由树形连线推导，用于节点配色。
- 自动排列：按树层级自上而下铺开，默认纵向间距约 124、横向间距 200。

## 3. 用例图 `usecase`

```json
{
  "nodes": [
    { "id": "a1", "kind": "actor", "x": 190, "y": 400, "w": 64, "h": 96, "text": "学生" },
    { "id": "b1", "kind": "boundary", "x": 700, "y": 400, "w": 700, "h": 440, "text": "在线课程平台" },
    { "id": "u1", "kind": "usecase", "x": 520, "y": 280, "w": 172, "h": 76, "text": "浏览课程", "containerId": "b1" }
  ],
  "edges": [
    { "id": "e1", "from": "a1", "to": "u1", "kind": "assoc", "text": "" },
    { "id": "e2", "from": "u2", "to": "u1", "kind": "include", "text": "" }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- `kind`：`actor`（参与者，默认 `64×96`）、`usecase`（用例，默认 `172×76`）、`boundary`（系统边界，容器，默认 `680×340`）。
- `containerId`：仅 `boundary` 可作容器（可嵌套边界）；`usecase` 放入边界表示所属系统，`actor` 通常无容器。
- 连线 `kind`：
  - `assoc` 关联（实线，无箭头）→ `---`
  - `include` 包含（虚线箭头）→ `-.->|«include»|`（`text` 为空时导出 `«include»`）
  - `extend` 扩展（虚线箭头）→ `-.->|«extend»|`
  - `generalize` 泛化（粗线箭头）→ `==>`
- `boundary` 只存在于画布，不随 Mermaid 导出/导入；需要边界时只能在 `state` 中提供。
- 自动排列：边界内用例网格排布，参与者放到边界左右两侧。

## 4. 框架图 `framework`

```json
{
  "nodes": [
    { "id": "l1", "kind": "layer", "x": 500, "y": 190, "w": 900, "h": 170, "text": "接入层", "dir": "LR" },
    { "id": "m1", "kind": "module", "x": 260, "y": 170, "w": 160, "h": 60, "text": "Web 客户端", "containerId": "l1" }
  ],
  "edges": [
    { "id": "e1", "from": "m1", "to": "m2", "kind": "call", "text": "" }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- `kind`：`layer`（层，容器，默认 `900×170`，可选 `dir: "LR" | "TB"` 控制层内排布方向，默认 `LR`）、`module`（模块，默认 `160×60`）。
- `containerId`：模块/子层可挂到层上（层可嵌套子层）。
- 连线 `kind`：`call` 调用（实线箭头 `-->`）、`data` 数据流（虚线箭头 `-.->`）。
- 自动排列：根层自上而下堆叠（层间距约 56），层内模块按 `dir` 横排/竖排（间距 32）并统一宽高；未归属层的模块排在底部一行。

## 5. 数据流图 `dfd`

```json
{
  "nodes": [
    { "id": "g1", "kind": "group", "x": 400, "y": 300, "w": 620, "h": 280, "text": "订单域" },
    { "id": "ent1", "kind": "entity", "x": 170, "y": 250, "w": 150, "h": 62, "text": "读者" },
    { "id": "p1", "kind": "process", "x": 500, "y": 250, "w": 122, "h": 122, "text": "借阅处理" },
    { "id": "s1", "kind": "store", "x": 860, "y": 250, "w": 190, "h": 66, "text": "借阅记录" }
  ],
  "edges": [
    { "id": "e1", "from": "ent1", "to": "p1", "kind": "flow", "text": "借阅 / 归还" }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- `kind`：`group`（分组，容器，默认 `620×280`）、`entity`（外部实体，默认 `150×62`）、`process`（处理过程，圆形，默认 `116×116`）、`store`（数据存储，默认 `176×64`）。
- `containerId` 可把元素放入 `group`。
- 连线 `kind` 仅 `flow`，`text` 为数据流名称。
- 自动排列：分组内成员网格排布；未分组节点使用确定性力导向布局；分组整体横向排列。

## 6. 时序图 `sequence`

```json
{
  "participants": [
    { "id": "p1", "name": "客户端", "x": 176 },
    { "id": "p2", "name": "API 网关", "x": 386 }
  ],
  "messages": [
    { "id": "m1", "from": "p1", "to": "p2", "y": 190, "text": "提交订单", "dashed": false },
    { "id": "m2", "from": "p2", "to": "p1", "y": 242, "text": "下单成功", "dashed": true },
    { "id": "m3", "from": "p2", "to": "p2", "y": 310, "text": "生成订单记录", "dashed": false, "h": 44 }
  ],
  "groups": [
    {
      "id": "g1", "text": "库存校验", "type": "alt",
      "x1": 296, "y1": 260, "x2": 896, "y2": 436,
      "pad": { "l": 90, "r": 90, "t": 34, "b": 38 },
      "dividers": [{ "id": "d1", "y": 372, "text": "库存不足" }],
      "msgIds": ["m1", "m2"]
    }
  ],
  "notes": [
    { "id": "nt1", "kind": "over", "participants": ["p2"], "text": "统一鉴权与限流", "y": 116, "groupId": null }
  ],
  "rects": [
    { "id": "r1", "colorKey": 2, "color": "rgb(251,234,242)", "x1": 96, "y1": 130, "x2": 900, "y2": 680, "z": 0, "aboveGroups": false }
  ],
  "autonumber": true,
  "bottomExtra": 0,
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- `participants`：`{ id, name, x }`；`x` 为生命线横坐标，建议按 210 递增（如 176、386、596…）。
- `messages`：`{ id, from, to, y, text, dashed?, h? }`；按 `y` 从小到大决定时间顺序。
  - `dashed: false` 实线同步消息（`->>`），`dashed: true` 虚线返回消息（`-->>`）。
  - `from === to` 为自调用；`h` 为自调用回环高度（默认约 30–44）。
- `groups`：`{ id, parentId?, z?, text, type, x1, y1, x2, y2, pad, dividers, msgIds }`
  - `type` 为 `loop` / `alt` / `opt` / `par`；分割线 `dividers: [{ id, y, text }]` 用于 `alt`（导出 `else`）与 `par`（导出 `and`）。
  - `msgIds` 是直接归属该组的消息 id 列表；子分组通过 `parentId` 嵌套。
- `notes`：`{ id, kind: "over" | "left" | "right", participants: [参与者 id], text, y, w?, h?, groupId?, layoutGroupId? }`。
- `rects`：阶段背景框（导出为 `rect rgb(...)`）：`{ id, color, colorKey: 0..4, x1, y1, x2, y2, z?, aboveGroups? }`；`colorKey` 决定设计器配色，`color` 为导出 Mermaid 的颜色字符串。
- `autonumber`：是否导出 `autonumber`；`bottomExtra`：生命线底部额外留白。
- 自动排列：参与者水平等距排布，消息按 64 垂直间距顺排，分组包裹其消息并自动计算边界，便签占用对应高度，阶段框包住相关消息。

## 7. 流程图 `flowchart`

```json
{
  "direction": "TD",
  "nodes": [
    { "id": "n1", "kind": "terminal", "x": 700, "y": 90, "w": 134, "h": 48, "text": "开始" },
    { "id": "n2", "kind": "decision", "x": 700, "y": 250, "w": 154, "h": 88, "text": "库存充足？" },
    { "id": "s1", "kind": "subgraph", "x": 700, "y": 500, "w": 420, "h": 220, "text": "支付子流程" },
    { "id": "n3", "kind": "process", "x": 700, "y": 500, "w": 150, "h": 58, "text": "支付", "containerId": "s1" }
  ],
  "edges": [
    { "id": "e1", "from": "n1", "to": "n2", "kind": "flow", "text": "" },
    { "id": "e2", "from": "n2", "to": "n3", "kind": "flow", "text": "是" }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- `direction`：`TD` / `TB` / `BT` / `LR` / `RL`（`TB` 等同 `TD`）。
- 节点 `kind` 与默认外观：

| kind | 形状 | 默认尺寸 | 导出写法 |
| --- | --- | --- | --- |
| `subgraph` | 子图容器 | `420×220` | `subgraph id["标题"] … end` |
| `process` | 矩形/处理 | `150×58` | `id["文本"]` |
| `decision` | 菱形/判断 | `154×88` | `id{"文本"}` |
| `terminal` | 圆角起止 | `134×48` | `id(["文本"])` |
| `io` | 平行四边形 | `164×58` | `id[/"文本"/]` |
| `database` | 圆柱/数据库 | `150×76` | `id[("文本")]` |
| `document` | 文档 | `152×64` | `id["文本"]` |
| `subroutine` | 子流程 | `158×58` | `id[["文本"]]` |
| `circle` | 圆形 | `92×92` | `id(("文本"))` |
| `hexagon` | 六边形 | `154×64` | `id{{"文本"}}` |
| `manual` | 手动操作 | `154×58` | `id[/"文本"\]` |

- `containerId` 指向 `subgraph` 表示子图嵌套。
- 连线 `kind`：`flow`（流程线箭头）、`line`（无箭头连线）、`dotted`（虚线箭头）、`thick`（粗线箭头）、`invisible`（隐形连线，导出 `~~~`）。可选字段：`dashed`、`markerStart` / `markerEnd`（`arrow` / `open` / `circle` / `cross` / `none`）、`strokeWidth`、`invisible`、`style`（CSS 键值对象，导出为 `linkStyle`）。可选路由信息 `curve`、`fromAnchor`、`toAnchor` 一般由设计器拖拽产生，AI 生成时可省略，导出时自动忽略。
- 节点可选 `style`（CSS 键值对象）、`link`（`{ url, tooltip? }`）、以及导入保留的 `mermaidShape` / `atShape` / `atLabel`。
- 自动排列：按 `direction` 对子图与普通节点做网格/分层布局，子图内节点网格排布。

## 8. 状态机 `state`

```json
{
  "direction": "TD",
  "nodes": [
    { "id": "s1", "kind": "start", "x": 700, "y": 80, "w": 28, "h": 28, "text": "" },
    { "id": "s2", "kind": "state", "x": 700, "y": 175, "w": 150, "h": 58, "text": "待支付" },
    { "id": "c1", "kind": "composite", "x": 700, "y": 455, "w": 380, "h": 220, "text": "处理中" },
    { "id": "s3", "kind": "state", "x": 640, "y": 455, "w": 130, "h": 52, "text": "打包", "containerId": "c1" },
    { "id": "nt1", "kind": "note", "x": 900, "y": 300, "w": 170, "h": 62, "text": "人工复核", "noteOf": "s2", "noteSide": "right" }
  ],
  "edges": [
    { "id": "e1", "from": "s1", "to": "s2", "kind": "transition", "text": "" },
    { "id": "e2", "from": "s2", "to": "s3", "kind": "transition", "text": "支付成功" }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- 节点 `kind`：`composite`（复合状态，容器，默认 `360×220`）、`start`（开始，实心圆）、`end`（结束，圆环）、`state`（状态，默认 `150×58`）、`choice`（选择菱形，`48×48`）、`fork`（分叉条）、`join`（汇合条）、`note`（备注，默认 `170×62`）。
- `note` 节点用 `noteOf` 指向被备注的节点 id，`noteSide` 为 `left` / `right`（默认右侧）。
- `composite` 可设 `concurrency: true` 导出并发分隔 `--`。
- `start` / `end` 文本通常为空，导出为 `[*]`；跨起止节点的迁移映射到 `[*]`。
- 连线 `kind` 仅 `transition`，`text` 为迁移标签。
- 自动排列：复合状态内网格排布，顶层状态按有向层级排布。

## 9. 实体关系图 `er`

```json
{
  "direction": "LR",
  "nodes": [
    {
      "id": "ent1", "kind": "entity", "x": 180, "y": 300, "w": 190, "h": 60, "text": "CUSTOMER",
      "fields": [
        { "type": "string", "name": "id", "keys": ["PK"], "comment": "" },
        { "type": "string", "name": "name", "keys": [], "comment": "客户姓名" },
        { "type": "string", "name": "phone", "keys": ["UK"], "comment": "" }
      ]
    },
    { "id": "grp1", "kind": "group", "x": 400, "y": 300, "w": 360, "h": 240, "text": "订单域" }
  ],
  "edges": [
    {
      "id": "e1", "from": "ent1", "to": "ent2", "kind": "relation", "text": "下单",
      "markerStart": "er-one", "markerEnd": "er-zero-many",
      "cardLeft": "||", "cardRight": "o{", "identifying": true, "dashed": false
    }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- 节点 `kind`：`entity`（实体，默认 `190×60`，文本为实体名）、`group`（分组，容器，默认 `360×240`）。
- `fields` 数组元素：`{ type, name, keys, comment, optional? }`；`keys` 为 `PK` / `FK` / `UK` 的组合数组，`comment` 为字段注释；`optional: true` 时导出类型带 `?`。
- 连线 `kind` 仅 `relation`；`text` 为关系标签。
  - 基数由两端定义：`markerStart` / `markerEnd` 取值 `er-one`（恰好一 `||`）、`er-zero-one`（零或一 `|o` / `o|`）、`er-one-many`（一或多 `}|` / `|{`）、`er-zero-many`（零或多 `}o` / `o{`）。
  - 导出优先读取 `cardLeft` / `cardRight`（左侧候选 `||`、`|o`、`}|`、`}o`；右侧候选 `||`、`o|`、`|{`、`o{`），未提供时回退到 marker 映射。
  - `dashed: true` 导出虚线关系 `..`；否则实线 `--`。`identifying` 表示实线标识关系，与 `dashed` 配合使用。
- 自动排列：分组内实体网格排布，未分组实体在下方网格排列。

## 10. 类图 `class`

```json
{
  "direction": "LR",
  "nodes": [
    { "id": "ns1", "kind": "namespace", "x": 400, "y": 320, "w": 580, "h": 270, "text": "账户体系" },
    {
      "id": "cls1", "kind": "class", "x": 270, "y": 320, "w": 190, "h": 96, "text": "账户",
      "containerId": "ns1", "annotation": "abstract",
      "attributes": ["# id: string", "# name: string"],
      "methods": ["+ login(): boolean"]
    },
    { "id": "nt1", "kind": "note", "x": 900, "y": 470, "w": 170, "h": 62, "text": "先登录后下单", "noteFor": "cls1" }
  ],
  "edges": [
    {
      "id": "e1", "from": "cls1", "to": "cls2", "kind": "relation", "text": "下单",
      "markerStart": "none", "markerEnd": "arrow-open", "dashed": false,
      "multStart": "1", "multEnd": "0..*"
    }
  ],
  "view": { "x": 0, "y": 0, "k": 1 }
}
```

- 节点 `kind`：`namespace`（命名空间，容器，默认 `420×260`）、`class`（类，默认 `190×96`）、`note`（备注，默认 `170×62`）。
- `class` 节点字段：`text` 类名；可选 `annotation: "interface" | "abstract"`（导出 `<<interface>>` / `<<abstract>>`）；`attributes` 与 `methods` 为字符串数组；可选 `generics`（导出 `~泛型~`）。
- `note` 节点用 `noteFor` 指向关联的类节点 id；无 `noteFor` 时导出独立 `note "…"`。
- 连线 `kind` 仅 `relation`：
  - `markerStart` / `markerEnd` 取值 `none`、`triangle`、`diamond`、`diamond-hollow`、`arrow-open`、`circle`；`dashed` 为 `true` 用虚线 `..`，否则实线 `--`。
  - 端点在右侧（`markerEnd`）导出为 `--|>`、`*--`、`--o`、`-->`、`--()`；端点在左侧（`markerStart`）导出为 `<|--`、`*--`、`o--`、`<--`、`()--`。
  - 常见关系：继承 `--|>`（`markerEnd: "triangle"`、`dashed: false`）；实现 `..|>`（`markerEnd: "triangle"`、`dashed: true`）；组合 `*--`（`markerStart: "diamond"`）；聚合 `o--`（`markerStart: "diamond-hollow"`）；关联 `-->`（`markerEnd: "arrow-open"`）；依赖 `..>`（`markerEnd: "arrow-open"`、`dashed: true`）；双向关联 `<-->`（两端 `arrow-open`）。
  - `multStart` / `multEnd` 为多重度字符串（如 `"1"`、`"0..*"`）。
  - `text` 为关系标签。
- 自动排列：命名空间内类网格排布，未归属命名空间的类/备注在下方排列。

## 11. 与生成/校验脚本的配合

- 生成时可以把 `state` 直接放进 builder spec 的 `pages[].state`；默认保留坐标，`layout: true` 会调用对应图表的自动排列。
- `mdd-project-doctor` 校验以上所有约束；`--fix` 只做确定性补全与清理，不改写文本语义；`--layout` 强制重排并重算视图。
- `mdd-project-reader --json` 返回的 `pages[].state` 即本参考描述的完整状态对象。
- 修改 `state` 后必须重新运行 `doctor.mjs` 校验；节点、连线 id 在页面内唯一，容器关系不得成环。
