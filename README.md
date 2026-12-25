<div align="center">

<img src="icon/app-icon.png" alt="Mermaid Designer" width="88" height="88" />

# Mermaid Designer · Mermaid 图表设计器

**拖拽编辑图形，导出标准 Mermaid 代码。**

在浏览器里绘制架构图、流程图、状态机、ER 图、类图与时序图，并把结果转成可渲染的 Mermaid 文本。

![零依赖](https://img.shields.io/badge/dependencies-0-brightgreen)
![纯前端](https://img.shields.io/badge/stack-HTML%20%2B%20CSS%20%2B%20Vanilla%20JS-2f6fed)
![无构建](https://img.shields.io/badge/build-none-informational)
![图表类型](https://img.shields.io/badge/diagrams-9%20types-55a37b)
![多语言](https://img.shields.io/badge/i18n-7%20languages-c9a24a)

<sub><b>中文</b> · <a href="README.en.md">English</a></sub>

</div>

---

## 这是什么

Mermaid Designer 是一个完全运行在浏览器中的可视化图表编辑器。你在画布上创建方框、连线和生命线，工具把它们转换成标准 Mermaid 语法；也可以粘贴一段 Mermaid 代码，把它还原成可以继续拖拽编辑的图形。

它主要解决这几类问题：

- AI 给出的 Mermaid 图想改一个节点，手改代码容易破坏缩进和连线关系。
- 手写 Mermaid 时，括号、引号、缩进稍有不慎就渲染失败。
- 同一套设计里有多张图、多页画布，散落在多个文件中不好管理。

## 功能

| 能力 | 说明 |
| --- | --- |
| 九类图表 | 层次图、用例图、框架图、数据流图、时序图、流程图、状态机、实体关系图、类图 |
| 可视化编辑 | 点击或右键创建图形，拖动端口连线，双击编辑文字，右键创建分组（时序图）或子图/复合状态/命名空间，双击单元格编辑 ER 字段与类图属性/方法，多选后整组拖动，撤销/重做 |
| Mermaid 双向 | 把当前页导出为 Mermaid 代码；也可以导入 Mermaid 代码替换当前页；图表类型不匹配时可一键切换到对应类型并导入 |
| 多页工程 | 每类图表可建立多页画布，页签支持双击重命名、右键菜单和拖拽排序 |
| 工程文件 | `.mdd`（JSON）保存工程名称、全部页面和画布视图状态 |
| 保存方式 | 支持 File System Access API 的浏览器可直接写入所选目录；首次保存会在其中创建「工程名」文件夹与「工程名.mdd」；若目录不允许创建子文件夹，则直接保存 `.mdd` 到所选目录 |
| 自动保存 | 已关联工程文件且浏览器授予写入权限时，每 5 分钟自动写盘；写入失败只提示，不阻塞编辑 |
| 本地草稿 | 每次编辑同步写入浏览器草稿，刷新或意外关闭后可恢复未保存内容 |
| 导出 | 整个工程可按图表类型导出多个 `.md`；当前页可导出 `.png`、`.svg`、`.html`、`.md`，或复制 Mermaid 到剪贴板 |
| 自动排列 | 层次图、用例图、时序图、数据流图、流程图、状态机、实体关系图、类图支持一键重排；框架图为自由画布 |
| 对齐与分布 | 框架图多选节点后支持左/右/上/下对齐、水平/垂直居中、水平/纵向等间距分布 |
| 外观与语言 | 明亮/黑暗主题；中文、English、Español、Deutsch、日本語、Ελληνικά、Русский 七种界面语言 |
| AI Agent Skill | 帮助弹窗可保存 Superpowers 风格技能插件（路由技能 + 4 个子技能）：标准化 Mermaid 绘图与校验、.mdd 工程生成/追加、读取与 Mermaid 导出、结构校验/修复/重排 |
| 快捷键 | `Ctrl+S` 保存、`Ctrl+Shift+S` 另存为、`Ctrl+Z` / `Ctrl+Y` 撤销重做、`Delete` 删除、滚轮缩放；框架图另有多选对齐快捷键 |

## 快速开始

项目没有第三方运行时依赖，也没有构建步骤。

### 推荐：本地静态服务

```bash
# Python 3
python -m http.server 8080

# 或 Node.js
npx serve .
```

然后打开 `http://localhost:8080`。

### 直接打开 `index.html`

也可以双击 `index.html` 直接使用。编辑、绘制和导出功能不依赖服务器；但选择目录写盘、读取剪贴板等能力受浏览器对 `file://` 页面的限制，建议用本地静态服务获得完整行为。

> **浏览器建议：Chrome / Edge。** 只有支持 File System Access API 的浏览器才能直接写入所选目录。Firefox、Safari 会自动退化为下载 `.mdd` 文件：打开工程时重新选择该文件即可继续编辑。

## 五分钟上手

1. **新建工程**：点击左上角菜单 →「新建工程」→「空白工程」或「从模板创建」，输入工程名称。
2. **选择图表类型**：顶部的类型切换器在九类图表之间切换，每类图表有独立的画布页。
3. **创建图形**：点击工具栏左侧的元素，或在画布空白处右键，从菜单中选择要创建的元素。层次图还支持为节点添加子节点。
4. **建立连线**：从图形边缘的圆点拖到目标图形。时序图中拖回当前生命线会创建自调用。
5. **编辑文字**：双击图形或连线，输入后按回车确认。ER 图的实体字段、类图的属性和方法可双击对应单元格编辑。
6. **整理画布**：`Delete` 删除选中项；除框架图外均可用「自动排列」。`Ctrl+Z` 撤销。
7. **管理页签**：底部 `+` 新建画布页；双击页签重命名，右键删除或左右移动，也可以拖动页签调整顺序。
8. **保存工程**：`Ctrl+S`。首次保存会要求选择目录，并在其中创建「工程名」文件夹与「工程名.mdd」；之后保存直接写回该文件。
9. **导出**：左上角菜单 →「导出工程到 .md」，选择目标目录后按图表类型生成 Markdown 文件。

## Windows 便携 EXE 与安装包

仓库提供自包含的 Electron 打包脚本，不会修改应用源码：

```powershell
# 首次：安装依赖，产出便携 EXE + 安装包
.\package-windows.bat

# 之后每次：直接复用 .desktop-build 里的依赖，不再重装
.\package-windows.bat

# 只打便携 EXE，不生成安装包
.\package-windows.bat -NoSetup

# 依赖损坏或需要升级依赖时，强制清空重装
.\package-windows.bat -Clean

# 额外构建 Windows 7 兼容包（Electron 22，独立依赖目录与产物目录）
.\package-windows.bat -Win7
```

常用参数：

| 参数 | 作用 |
| --- | --- |
| `-Clean` | 删除对应变体的构建目录 / 输出目录并重新安装依赖（默认复用，不重装） |
| `-NoSetup` | 只构建便携 EXE，不生成安装包（旧名 `-SkipInstaller`） |
| `-Win7` | 构建 Windows 7 / 8 / 8.1 兼容变体：使用 Electron 22.3.27，依赖与产物放在 `.desktop-build-win7`、`.desktop-dist-win7` 与 `releases\*-win7.exe`，不影响主线 Electron 33 构建 |
| `-ElectronMirror <url>` | Electron 二进制下载镜像，默认 `https://npmmirror.com/mirrors/electron/`；传空字符串则使用 GitHub |
| `-Version 1.2.0` | 指定版本号 |
| `-Registry <url>` | 指定 npm registry |
| `-WrapperOnly` | 只生成 Electron 外壳，不安装依赖、不构建（旧名 `-PrepareOnly`） |

只重新打安装包（复用已有的便携 EXE，不重新打包、不装依赖）：

```powershell
.\build-installer.bat
.\build-installer.bat -Win7   # 复用 .desktop-dist-win7 的便携 EXE，生成 Win7 变体安装包
```

需要 `.desktop-dist\MermaidDesigner-portable.exe`（Win7 变体为 `.desktop-dist-win7\MermaidDesigner-portable-win7.exe`）已存在，否则会提示先运行 `package-windows.bat`。安装包内含对应输出目录的那份 exe，所以便携版更新后需要重新执行这一步。

产物：

- 便携 EXE：`.desktop-dist\MermaidDesigner-portable.exe`（Win7 变体：`.desktop-dist-win7\MermaidDesigner-portable-win7.exe`）
- 安装包：`releases\MermaidDesigner-Setup-<版本>.exe`（Win7 变体：`releases\MermaidDesigner-Setup-<版本>-win7.exe`）

运行系统要求：主线构建面向 Windows 10 及以上（Electron 33，Chromium 130）；Win7 变体面向 64 位 Windows 7 SP1 / 8 / 8.1（Electron 22，Chromium 108），需要系统已安装 SHA-2 签名支持等常规更新。Electron 22 已停止安全更新，仅在必须支持旧系统时使用。

安装器允许选择安装位置，并在该位置下创建 `mermaid-digram-designer` 目录（Win7 变体为 `mermaid-digram-designer-win7`，应用 EXE 为 `MermaidDesigner-Win7.exe`），只复制或替换应用 EXE。桌面快捷方式默认勾选，安装时可在“组件选择”页面取消。两个变体安装目录互相独立，可在同一台机器共存。

桌面外壳在打包层放开文件打开/保存、目录写入、剪贴板和下载权限；页面导出（`.png` / `.svg` / `.html` / `.md`）与「下载工程文件（.mdd）」都会弹出原生保存对话框，由用户决定保存位置。`.desktop-build`、`.desktop-build-win7`、`.desktop-dist`、`.desktop-dist-win7` 和 `releases` 都是构建产物，已加入 `.gitignore`。

桌面版支持双击 `.mdd` 直接打开工程：主菜单 →「将 .mdd 文件关联到本软件…」会把打开方式写到当前用户注册表（HKCU，无需管理员），之后双击、或用“打开方式”选择本程序都能打开；把单个 `.mdd` 拖到 EXE/快捷方式图标上也会打开。已有工程未保存时同样弹出确认。若关联指向旧位置的 EXE，重新执行一次该菜单项即可更新。便携版升级换目录后需要重新关联。

`build-installer.bat` 也接受 `-Version`、`-PortableExe`、`-OutputDir`、`-Win7` 参数，需要指定别的源或输出位置时这样用：

```powershell
.\build-installer.bat 1.1.0 -PortableExe D:\build\MermaidDesigner-portable.exe
```

构建要求：Windows、Node.js 18+、npm。首次构建需联网下载依赖；Electron 二进制默认走 `https://npmmirror.com/mirrors/electron/`，可用 `-ElectronMirror ""` 改回 GitHub。产物未签名，Windows SmartScreen 可能提示未知发布者。

## 导出结构

「导出工程到 .md」会按当前工程的页面生成目录树，例如：

```
订单系统设计/
├── 层次图/
│   ├── 系统分层.md
│   └── 服务依赖.md
├── 时序图/
│   └── 下单流程.md
├── 用例图/
│   └── 用户中心.md
├── 数据流图/
│   └── 订单数据流.md
└── 框架图/
    └── 中台架构.md
```

工程中其他类型（流程图、状态机、实体关系图、类图）的页面会按各自的图表类型目录导出，例如 `流程图/下单流程.md`、`状态机/订单状态.md`、`实体关系图/订单模型.md`、`类图/领域模型.md`。

导出目录和默认页名跟随当前界面语言；手动重命名过的页面保持原名。`.mdd` 工程文件由「保存工程」生成，不包含在 `.md` 导出结果中。

工程导出的每个 `.md` 包含一行 `# 工程名 / 图表类型 / 页名` 标题和该页的 mermaid 代码块，可直接在支持 Mermaid 的 Markdown 渲染器中查看。单独导出当前页 .md 时只写入代码块，不附加标题。

## 导入 Mermaid

菜单 →「导入 Mermaid 到当前页…」，粘贴代码，或点击「从剪贴板填入」。确认后会**替换当前页**的内容。

- 支持带 ```` ```mermaid ```` 围栏的整段 Markdown，会忽略 `%%{init}%%`、frontmatter 与 `%%` 注释。
- 导入时会校验图表类型：若代码的图表类型与当前页不一致，弹窗会提示识别到的类型，并提供「切换到「对应类型」并导入」一键操作（目标类型当前页已有内容时会自动新建一页再导入）。
- 流程图、状态机、ER 图、类图导入时会保留全部要素与结构（子图/复合状态/命名空间、备注、开始/结束/选择/分叉/汇合节点、字段与属性/方法、关系基数与多重度等），同时保留 `classDef` / `class` / `:::` / `style` / `linkStyle` / `click` / `link` 等样式与链接信息。
- 剪贴板自动读取需要浏览器授权；未授权时直接在输入框按 `Ctrl+V` 粘贴即可，不影响导入。

示例：在层次图页面导入以下代码。

```mermaid
flowchart TD
  n1["客户端"]
  n2["API 网关"]
  n3["订单服务"]
  n4["库存服务"]
  n1 --> n2
  n2 -->|下单| n3
  n3 -->|锁定库存| n4
```

## AI Agent Skill

工具内置一个面向 AI Agent 的 Superpowers 风格插件（`agent-skill/`）：一个路由技能加四个子技能，既能按本工具格式输出 Mermaid 图表，也能直接生成、读取、校验和修复 `.mdd` 工程文件（多图表类型、多画布页、原生画布状态与自动布局）。

- **获取**：点击右上角「使用帮助」→「保存 Skill 包到目录」，选择目标目录后保存为 `mermaid-designer/`（含 `.trae-plugin/plugin.json`、`skills/`、`lib/`、`references/`、`README.md`）。
- **内容**：
  - `skills/using-mermaid-designer/`：路由技能，按任务分派子技能；
  - `mermaid-diagram-format`：九类图表的 Mermaid 格式规范与 `scripts/check.mjs` 校验脚本；
  - `mdd-project-builder`：`scripts/build-mdd.mjs` 把 Mermaid 或多页 spec 编译为 `.mdd`（调用设计器同源解析与自动布局引擎，自动适配视图），支持合并与追加页面；
  - `mdd-project-reader`：`scripts/read-mdd.mjs` 输出工程摘要、结构化 JSON 或每页 Mermaid 代码；
  - `mdd-project-doctor`：`scripts/doctor.mjs` 校验 `.mdd` 结构、确定性修复并按图表类型重新自动布局。
- **安装**：把整个 `mermaid-designer/` 目录放入所用 Agent 的插件目录（如 `~/.trae-cn/plugins/`）；单技能环境请保留整棵目录后加载 `skills/using-mermaid-designer/SKILL.md`。
- **维护**：修改 `agent-skill/` 或 `js/` 核心脚本后，运行 `node agent-skill/gen-pack.mjs` 同步 `agent-skill/lib/engine/` 引擎副本并重新生成嵌入的 `js/skill-pack.js`。

常用脚本（在仓库根目录执行）：

```bash
node agent-skill/skills/mermaid-diagram-format/scripts/check.mjs 图表.md
node agent-skill/skills/mdd-project-builder/scripts/build-mdd.mjs --help
node agent-skill/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --brief
node agent-skill/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd
```

## 九类图表与导出格式

| 图表类型 | 可创建元素 | 连线类型 | Mermaid 输出 |
| --- | --- | --- | --- |
| 层次图 | 节点 | 层级 | `flowchart TD` |
| 用例图 | 参与者、用例、系统边界 | 关联、包含、扩展、泛化 | `flowchart LR`；边界只在画布中存在 |
| 框架图 | 层、子层、模块 | 调用、数据流 | `flowchart TB` + 嵌套 `subgraph`（层/子层层级） |
| 数据流图 | 外部实体、处理过程、数据存储 | 数据流 | `flowchart LR` |
| 时序图 | 生命线、消息、分组、分割线、便签、阶段框 | 同步/异步消息、自调用 | `sequenceDiagram`（`loop` / `alt` / `par` / `opt`） |
| 流程图 | 子图、处理、判断、开始/结束、输入输出、数据库、文档、子流程、圆形、六边形、手动操作 | 流程线、连线、虚线、粗线、隐形连线；支持直线/折线/曲线、标签、箭头与虚线样式 | `flowchart TD/LR/RL/BT` + `subgraph` |
| 状态机 | 复合状态、开始、结束、状态、选择、分叉、汇合、备注 | 状态迁移；支持 `--` 并发、备注左右/多行、方向 | `stateDiagram-v2` |
| 实体关系图 | 分组、实体（可编辑字段名、类型、PK/FK/UK、注释） | 关系，支持两端基数（恰好一个、零或一、一或多、零或多）、标签、虚线 | `erDiagram` |
| 类图 | 命名空间、类（属性、方法、`<<interface>>` / `<<abstract>>` 注解、泛型）、备注 | 继承、实现、组合、聚合、关联、双向关联、链接、依赖、虚线、双向继承，支持起点/终点多重度 | `classDiagram` |

导入与导出都会保留 `classDef` / `class` / `:::` / `style` / `linkStyle` / `click` / `link` 等样式与链接声明（`layout` 等画布内部布局属性除外）。

## 快捷键

| 操作 | 快捷键 |
| --- | --- |
| 保存 / 另存为 | `Ctrl+S` / `Ctrl+Shift+S` |
| 撤销 / 重做 | `Ctrl+Z` / `Ctrl+Y`（也支持 `Ctrl+Shift+Z` 重做） |
| 删除选中 | `Delete` |
| 编辑选中图形 | `Enter`，或双击 |
| 框架图左/右/上/下对齐 | `Ctrl+←` / `Ctrl+→` / `Ctrl+↑` / `Ctrl+↓` |
| 框架图水平/垂直居中 | `Ctrl+H` / `Ctrl+V` |
| 框架图水平/纵向等间距 | `Ctrl+Shift+H` / `Ctrl+Shift+V` |
| 缩放画布 | 滚轮 |
| 平移画布 | 按住空格拖动，或鼠标中键拖动 |
| 取消选择 / 关闭菜单或弹窗 | `Esc` |
| 粘贴 Mermaid 代码 | 导入对话框内 `Ctrl+V` |

## 项目结构

```
mermaid-digram-designer/
├── index.html            # 应用外壳、标题栏、工具栏与画布容器
├── css/
│   └── app.css           # 样式、主题变量与响应式规则
├── icon/                 # 应用图标：app-icon.png（页面与 README 引用）、app-icon.ico（exe 与安装包图标）
├── agent-skill/          # AI Agent Skill 插件：路由技能 + 4 个子技能、.trae-plugin/plugin.json、lib/（共享库与引擎副本）、references/mdd-schema.md、gen-pack.mjs
├── js/
│   ├── app.js            # 应用主逻辑：菜单、页签、缩放、选择、导入导出
│   ├── render.js         # SVG 渲染层
│   ├── chart-*.js        # 九类图表各自的模型、默认内容、渲染与序列化
│   ├── mermaid.js        # Mermaid 代码的解析与生成
│   ├── project.js        # 工程模型、.mdd 读写、目录写入与草稿
│   ├── skill-pack.js     # 嵌入的 Skill 包内容（由 agent-skill/gen-pack.mjs 生成）
│   ├── i18n.js           # 多语言运行时
│   ├── locales/          # en / es / de / ja / el / ru 词典（中文为源文案）
│   └── util.js           # DOM/SVG 工具、几何计算、下载与主题辅助
├── package-windows.bat   # 打包入口：便携 EXE + 安装包
├── package-windows.ps1   # 打包实现：生成 Electron 外壳、安装依赖、调用 electron-builder
├── build-installer.bat   # 只重新生成安装包（复用已构建的便携 EXE）
└── build-installer.ps1   # NSIS 安装包实现
```

项目保持无框架、无打包器。图表类型通过 `js/project.js` 的 `TYPES` 与 `js/app.js` 中的类型顺序注册；新增类型需要实现与现有 `chart-*.js` 相同的接口。

## 浏览器与权限说明

| 浏览器 | 编辑与导出 | 直接写入目录 |
| --- | --- | --- |
| Chrome / Edge 86+ | 支持 | 支持 |
| 其他 Chromium 内核浏览器 | 支持 | 取决于内核版本 |
| Firefox | 支持 | 不支持，保存时下载 `.mdd` |
| Safari | 支持 | 不支持，保存时下载 `.mdd` |

以下操作可能触发浏览器授权提示：

- 首次选择目录或打开工程文件；
- 首次写入所选目录；
- 导入 Mermaid 时读取剪贴板（读取失败可直接用 `Ctrl+V` 粘贴）。

自动保存只在已有工程文件且写入权限有效时执行，不会额外弹出权限窗口；权限失效时会跳过自动写盘并保留本地草稿。

## 已知限制

- 只支持上述九类图表；`gantt`、`mindmap`、`gitGraph`、`pie`、`journey` 等类型导入时会提示不支持。
- 时序图分组支持 `loop` / `alt` / `par` / `opt`，暂不支持 `critical`、`break` 等嵌套类型。
- 流程图导入支持常见的 `flowchart` 节点形状、链式连线、`&` 分组、带 ID 的连线、嵌套子图与 `@{ shape: ... }` 形状语法；少数中文/特殊字符写法会转成带引号的等价形式。
- 状态机并发区域（`--`）在画布中以并列分区显示；ER 实体字段、类图属性/方法需双击对应单元格或按 `Enter` 编辑；嵌套容器不支持折叠/展开。
- 直接写盘依赖 Chromium 系浏览器，其他浏览器使用下载兜底。
- 框架图为自由画布，不提供自动排列；其余图表的自动排列只保证结构关系，不保证视觉美观。
- 剪贴板读取能力因浏览器和页面来源（`file://` / `http(s)`）而异。

## 反馈与翻译

- 问题或建议请开 Issue，并尽量附上复现步骤。
- 界面文案集中在 `js/locales/`，中文源文案位于代码中的字符串；缺失词条会回退到英文。

## 第三方与参考

项目没有第三方运行时依赖，也没有 CDN、外部字体或统计脚本。以下标准、API 与工具对实现有帮助：

- **Mermaid**：生成与解析的语法目标。
- **File System Access API、IndexedDB、SVG**：本地文件写入、工程句柄与草稿恢复、画布渲染与 PNG 导出的基础。
- **Shields.io**：README 徽章。

## 授权

本项目采用 MIT License，完整文本见 [LICENSE](LICENSE)。

---

<sub>界面语言、快捷键与保存行为均以当前代码实现为准。</sub>
