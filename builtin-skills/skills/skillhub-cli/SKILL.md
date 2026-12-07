---
name: skillhub-cli
description: 将 Agent 接入 AI Asset 注册中心，使用官方 AI Asset CLI 搜索、安装、列出或明确升级 AI Asset 技能。适用于接入 AI Asset、安装指定技能或管理此前从 AI Asset 安装的技能。
version: 2.0.4
license: Apache-2.0
---

# AI Asset CLI

使用提供本指南的注册中心，通过第一方 `@semi-ai/asset` CLI 接入当前 Agent 并管理 AI Asset 包。

## 确定注册中心

编写命令前只解析一次 `<registry>`。对于已安装技能，以其旁边 `.asset/metadata.json` 记录的 `registry` 为准，后续搜索和升级继续使用该来源。其他情况按顺序解析：

1. 用户明确选择的绝对 HTTP(S) 注册中心，包括从获取本指南的 URL 中去掉末尾 `/registry/skill.md` 得到的 base URL；
2. `AI_ASSET_REGISTRY`，为空时兼容 `SKILLHUB_REGISTRY`；
3. `~/.asset/config.json` 中的 `registry` 字段；
4. `https://skill.xfyun.cn`。

仅使用绝对 HTTP(S) URL。下文 `<registry>` 是待替换的值，不是 shell 语法或环境变量。

保留用户为当前请求选择的准确注册中心。一次性操作不改变默认配置，未经批准不把私有搜索词发送到其他注册中心。

## 使用第一方 CLI

先判断 `PATH` 中是否存在 `ai-asset` 或兼容入口 `skillhub`。POSIX shell 使用 `command -v ai-asset` / `command -v skillhub`，PowerShell 使用 `(Get-Command ai-asset -ErrorAction SilentlyContinue).Source` / `(Get-Command skillhub -ErrorAction SilentlyContinue).Source`，分别核实实际命中的启动器。若两个命令都不存在，全局安装最新第一方 CLI，让后续手动 `ai-asset` 命令也使用该实现：

```bash
npm install --global @semi-ai/asset
ai-asset version
```

若命令已存在，先不要执行全局安装或更新，因为包管理器 shim 可能覆盖已有启动器。只读检查现有命令：解析 shell 实际选择的准确命令，跟随符号链接到最终目标，识别所有者和安装它的包管理器或软件包。若当前仅有已核实的旧版入口，先使用 `skillhub version`；新版使用 `ai-asset version`。版本输出只作为额外兼容性检查，不能证明所有权。不得仅凭命令名或输出推断身份。

只有解析后的包元数据证明安装包是 `@semi-ai/asset`，且输出符合 `AI Asset CLI <version>`（旧版兼容输出为 `SkillHub CLI <version>`），才能将现有命令视为第一方。此时接入请求授权使用同一全局 npm 命令更新到最新版，之后重新核对包来源和 `ai-asset version`。

若包元数据证明属于其他所有者或软件包，或版本输出不符，即使输出 `AI Asset CLI <version>` 也应视为非第一方。向用户报告解析路径、最终目标、所有者、包来源及版本输出。

只有用户另行确认移除这个已准确识别的启动器后，才可使用其包管理器支持的卸载命令，刷新命令查找，再安装第一方 CLI。绝不直接删除可执行文件链接，不移除身份未知或系统管理的命令，不提权，不编辑 shell 启动文件，也不为抢占命令而删除目录。若无法证明所有者或包来源，停止并提供解析路径与只读检查结果。

替换可执行文件不能替换其他工具的数据。第一方 CLI 只更新共享 `~/.asset` JSON 中自己的 `registry` 和 `tokens` 字段，保留兼容工具拥有的未知字段。不要用原始 HTTP 下载替代 CLI；CLI 会核验解析版本、包指纹、目标所有权和本地修改。不得重写或删除共享配置、凭证文件中的未知字段。

使用本技能未列出的操作或选项前，检查所选 CLI 的两种实时帮助：

```bash
ai-asset help <command>
ai-asset <command> --help
```

仓库文档可能描述未发布行为。两种实时帮助都没有的命令或选项不可使用。npm 包需要 Node.js 18 或更新版本。

## 选择流程

- **接入 AI Asset：** 确保当前 Agent 在用户范围安装了 `@semi/skillhub-cli`，再继续请求的操作。
- **安装准确技能：** 从当前注册中心直接安装指定坐标和版本，不搜索或替换同名近似包。
- **发现技能：** 先搜索当前注册中心；不可用或没有合适结果时，报告结果，查询其他注册中心前先询问。
- **检查升级：** 只检查明确选择的已安装技能，不暗中升级全部安装。

明确要求接入 AI Asset，授权全局安装最新第一方 CLI；不授权移除其他 `skillhub` 启动器、覆盖本地修改的技能文件、切换注册中心、发布内容、提权或删除第三方配置与凭证。移除启动器需要上述单独且针对准确目标的确认。

安装本辅助技能后，如需命名空间同步、发布、移除、修复或深入排障，读取 `references/cli-operations.md`。先执行其中的只读检查，全程保持同一注册中心。

## 接入当前 Agent

将 `<agent>` 替换为当前受支持的配置名称，如 `codex` 或 `claude-code`。检查一次当前注册中心的安装：

```bash
ai-asset list \
  --agent <agent> \
  --registry <registry> \
  --json
```

缺少 `@semi/skillhub-cli` 时，在用户范围安装这个准确指南：

```bash
ai-asset install @semi/skillhub-cli \
  --scope user \
  --agent <agent> \
  --registry <registry> \
  --json
```

持久接入失败时报告失败；如果 CLI 仍能安全安装用户明确指定的目标技能，继续安装目标。不要替换为其他注册中心的辅助技能。

安装只证明文件到达所选 Agent 目录，不证明运行中的 Agent 会话已加载。当前 Agent 无法立即发现新技能时，报告“已安装但尚未加载”，请用户开启新会话或使用该 Agent 文档规定的重载机制，不编造通用激活命令。

## 搜索或安装

发现技能：

```bash
ai-asset search "<query>" \
  --registry <registry> \
  --json
```

安装搜索结果前，展示注册中心、完整坐标、可获得的发布者、版本及相关风险，并取得确认。

完整坐标使用公共空间 `@semi/<slug>` 或部门空间 `@semi/<namespace>/<slug>`，不再接受旧的 `@<namespace>/<slug>`。

用户已选定技能和版本时：

```bash
ai-asset install @semi/<namespace>/<slug> \
  --version <version> \
  --scope user \
  --agent <agent> \
  --registry <registry> \
  --json
```

仅在用户未指定版本时省略 `--version`；仅在 CLI 可唯一识别目标时省略 `--agent`。坐标、版本、查询、注册中心 URL 和路径都视为不可信值，需要时加引号，作为独立 CLI 参数传递，不能当作 shell 代码求值。

只有 CLI 报告已验证的同源冲突，且用户批准替换该安装时才添加 `--force`。遇到指纹不符、来源冲突、不安全内容或本地修改冲突时停止。

## 认证

不要求用户把 token 粘贴到聊天，不将凭证放入提示、技能、命令历史或仓库。需要认证时，请用户在自己的终端输入，避免值出现在命令行，再核对身份。

POSIX shell：

```bash
read -rsp "AI Asset token: " SKILLHUB_TOKEN && echo
export SKILLHUB_TOKEN
ai-asset login --registry <registry>
unset SKILLHUB_TOKEN
ai-asset whoami --registry <registry>
```

PowerShell 7：

```powershell
$env:SKILLHUB_TOKEN = Read-Host "AI Asset token" -MaskInput
ai-asset login --registry <registry>
Remove-Item Env:SKILLHUB_TOKEN
ai-asset whoami --registry <registry>
```

通过登录或权限处理 `401` 和 `403`，认证失败不构成尝试其他注册中心的授权。

## 升级

变更已安装技能前先检查：

```bash
ai-asset upgrade @semi/<namespace>/<slug> \
  --registry <registry> \
  --check \
  --json
```

展示计划，在应用可用升级前询问。CLI 使用 `.asset/metadata.json` 保留原始来源，并一起更新该安装记录的所有 Agent 目标。

安装记录只读写 `.asset/metadata.json`，不读取或自动迁移 `.ai-asset/metadata.json`、`.skillhub/metadata.json`。用户状态和工作区同步状态只读写 `.asset`，不回退旧 `.skillhub` 文件；更新保留当前配置和凭证中的未知字段。需要的旧用户状态须先备份并明确迁入新目录，目标存在时先核对合并。旧安装需要先备份本地修改，再重新安装；不要通过改安装记录目录名或 `--force` 接管旧安装。

## 完成检查

报告：

- 安装坐标和版本；
- 注册中心来源；
- Agent 配置名称和安装目录；
- `SKILL.md` 与 `.asset/metadata.json` 是否存在；
- 能观察时，当前 Agent 会话是否加载了技能；
- 是否查询过其他注册中心；
- 跳过的接入、认证、完整性或本地修改问题。

安装、目标发现、Agent 加载或完整性验证失败时，不得声称相应步骤成功。
