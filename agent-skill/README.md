# Mermaid Designer Agent Skill

一个面向 AI Agent 的 Skill 包，让 Agent 生成「[Mermaid 图表设计器](..)」可直接导入编辑的 Mermaid 代码。

## 内容

- `SKILL.md` — 九类图表的格式规范、转义规则与安装提示词。
- `scripts/check.mjs` — 零依赖、跨平台（Node.js ≥ 14）的格式校验脚本。

## 快速开始

```bash
node scripts/check.mjs 图表.md            # 自动识别类型并校验
node scripts/check.mjs --type class a.mmd # 指定类型校验
node scripts/check.mjs --json 图表.md     # 机器可读输出
```

退出码：`0` 通过，`1` 存在错误。

## 安装

把本目录放入所用 Agent 的技能目录（详见 `SKILL.md` 末尾「安装提示词」）：

- CodeBuddy：`~/.codebuddy/skills/`
- Claude Code：`~/.claude/skills/`
- Cursor：`.cursor/skills/` 或作为 `.cursor/rules/*.mdc` 规则
