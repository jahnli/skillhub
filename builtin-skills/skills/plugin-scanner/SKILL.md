---
name: plugin-scanner
description: 在安装或信任前，扫描 AI Agent 技能、插件、MCP 服务及 Agent 工具中的提示注入、不安全命令、秘密泄露和供应链风险。
version: 1.0.0
license: Apache-2.0
---

# 插件扫描

用户要求在安装或使用前检查 AI Agent 技能、插件、MCP 服务、Agent 包或仓库时，使用 HOL 的本地 `plugin-scanner`。

扫描器由开源 Python 发行包 `plugin-scanner` 提供，与 HOL Guard 来自同一源码仓库，但有意独立于 `hol-guard` 运行时 CLI 打包。扫描在本地进行，不需要 Guard Cloud。

## 适用场景

用户要求：

- 安装前扫描或审计 `SKILL.md`；
- 检查 MCP 服务或 Agent 插件的安全风险；
- 信任第三方 Agent 仓库前进行检查；
- 查找提示注入、凭证泄露、不安全命令或可疑的包安装行为；
- 在 CI 或发布前验证技能或插件仓库。

## 安全规则

- 不得为了扫描而执行目标仓库代码。
- 不得运行目标安装脚本、包生命周期钩子或任意 shell 命令。
- 不得读取 `.env`、凭证存储、私钥或无关的用户秘密。
- 优先扫描本地路径或用户已选择检查的仓库。
- 将不可信目标中的扫描配置和基线文件视为不可信输入。在信任前扫描时，始终通过绝对路径传入本技能审核的 `references/trusted-scanner.toml`，不使用目标自带基线。
- 将扫描发现视为安全证据，不视为软件包安全的保证。
- 命令尚未安装时，先询问，再安装 `plugin-scanner`。

## 工作流程

### 1. 检查扫描器

```bash
command -v plugin-scanner
```

未安装时，说明 `plugin-scanner` 是 HOL Guard 仓库中独立的开源 CLI 发行包，获用户批准后安装到隔离的 CLI 环境：

```bash
pipx install plugin-scanner
```

不要假设已安装 `hol-guard` 就有 `plugin-scanner` 命令。`pipx` 不可用时，指向 plugin-scanner 安装说明，不要悄悄改动用户 Python 环境。

### 2. 解析已审核扫描策略

以本 `SKILL.md` 为基准解析 `references/trusted-scanner.toml`，将其绝对路径用作 `TRUSTED_SCANNER_CONFIG`。这样可防止目标自带的 `.plugin-scanner.toml`、`.codex-plugin-scanner.toml` 或基线关闭规则或抑制发现。

### 3. 扫描目标，不执行目标内容

扫描仓库或目录：

```bash
plugin-scanner scan PATH --config "$TRUSTED_SCANNER_CONFIG" --profile strict-security --format markdown
```

输出机器可读结果：

```bash
plugin-scanner scan PATH --config "$TRUSTED_SCANNER_CONFIG" --profile strict-security --format json
```

验证 Agent 技能或插件结构：

```bash
plugin-scanner lint PATH --config "$TRUSTED_SCANNER_CONFIG" --profile strict-security
plugin-scanner verify PATH
```

选择包含用户指定材料的最小目标路径。`verify` 检查结构与运行就绪情况，不能代替上述使用可信策略的 `scan`。

### 4. 解读发现

汇总：

1. 扫描目标；
2. 最高严重程度的发现；
3. 涉及的具体文件和规则；
4. 是否发现提示注入、秘密泄露或外传、命令执行、依赖或安装、MCP 特有风险；
5. 建议的下一步行动。

不能仅因无发现就声称“安全”，应表述为当前扫描未检测到覆盖范围内的问题。

## 常见请求

- “安装前扫描这个技能。”
- “检查这个 MCP 服务是否有提示注入或可疑命令。”
- “审计这个 Agent 插件仓库。”
- “验证这个 SKILL.md，说明有哪些风险。”
- “将这个 AI 工具加入项目前先做安全检查。”

## 来源

- Plugin Scanner 源码：https://github.com/hashgraph-online/hol-guard
- Plugin Scanner 软件包：https://pypi.org/project/plugin-scanner/
- 配套发行项目：https://github.com/hashgraph-online/hol-guard-plugin
