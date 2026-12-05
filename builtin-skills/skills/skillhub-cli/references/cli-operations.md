# AI Asset CLI 操作参考

按 `SKILL.md` 确定第一方 CLI 和权威注册中心后，再使用本参考。使用未列出的选项前，运行该 CLI 的 `ai-asset help <command>` 和 `ai-asset <command> --help`。始终使用全局安装且已核实身份的 `skillhub`，不改用逐次临时包运行器。

## 写入安全

命令写入本地或注册中心状态前，明确注册中心、坐标和可选版本、Agent 与范围或目录、现有安装所有权及本地修改状态。用户提供的坐标、版本、查询和路径分别作为一个加引号的参数。

先执行表中的只读操作。除非用户当前请求已明确同一动作和目标，否则对应写入前必须明确批准。

| 任务 | 先检查 | 写入 |
|---|---|---|
| 安装 | `search`、`list` | `install` |
| 升级 | `list`、`upgrade --check` | `upgrade` |
| 命名空间同步 | `sync status`、`sync diff`、`sync pull --check` | 选定的 `sync pull` 或 `sync push` |
| 发布 | 检查包、`publish --dry-run` | `publish` |
| 移除 | `list` | 精确 `remove` |

当前请求明确动作和准确目标时，视为对该动作的批准。否则，使用 `--force`、`--prune`、`remove --all`、远程移除、`--hard`、`logout` 或 `doctor` 前先取得批准。本地修改阻塞操作时，不替用户选择提交、备份、删除或丢弃策略。

## 坐标与目标

完整坐标统一为公共空间 `@semi/slug` 或部门空间 `@semi/namespace/slug`，不兼容旧部门坐标 `@namespace/slug`、`namespace/slug` 或 `namespace--slug`。支持裸技能名 `slug`。仅给 slug 时默认解析到 `semi`，除非 `--namespace` 指定其他命名空间。已知时使用完整坐标。

使用实时帮助列出的 Agent 配置，多目标重复 `--agent`。不支持的 Agent 使用用户选择的绝对 `--dir`，不将 `--dir` 与 `--scope` 或 `--agent` 组合。

安装后以同一注册中心和 Agent 筛选运行 `list`，确认版本以及 `SKILL.md`、`.skillhub/metadata.json` 都存在。

## 升级已安装技能

仅升级明确指定且由 AI Asset 管理的安装，不隐式升级全部：

```bash
ai-asset list --registry <registry> --json
ai-asset upgrade '@semi/team/code-review' --registry <registry> --check --json
ai-asset upgrade '@semi/team/code-review' --registry <registry>
```

写入前展示检查计划。未批准 `--force` 时，本地修改应阻止替换。不能绕过降级、来源冲突、非托管目录、指纹不符或无法保留共享版本的部分目标选择问题。

## 同步命名空间工作区

`sync` 只用于已认证且非 `semi` 的命名空间。拉取前先检查：

```bash
ai-asset sync status --namespace team-a --dir <skills-dir> --registry <registry> --json
ai-asset sync diff --namespace team-a --dir <skills-dir> --registry <registry>
ai-asset sync pull --namespace team-a --dir <skills-dir> --registry <registry> --check
```

非交互终端中必须明确选择每项写入：

```bash
ai-asset sync pull --namespace team-a \
  --skill code-review \
  --dir <skills-dir> \
  --registry <registry>
```

交互选择为空时不修改任何内容。没有针对准确受影响路径的批准，不为本地修改添加 `--force`，也不为孤立技能添加 `--prune`。

上传前先验证，不创建版本：

```bash
ai-asset sync push --all \
  --namespace team-a \
  --dir <skills-dir> \
  --registry <registry> \
  --dry-run
```

仅在验证和确认后添加 `--submit-review`。提交可能返回 `SCANNING`、`UPLOADED`、`PENDING_REVIEW` 或 `PUBLISHED`，只有 `PUBLISHED` 证明可立即安装。

## 发布技能

检查包，要求根目录包含 `SKILL.md`。针对所选注册中心验证：

```bash
ai-asset publish ./my-skill \
  --namespace team-a \
  --visibility public \
  --registry <registry> \
  --dry-run
```

`--dry-run` 会将包字节发送到所选注册中心验证。用户尚未要求验证或发布的本地或私有包，发送前先取得批准。修复验证错误，不强行发布。去掉 `--dry-run` 再次执行前，确认最终命名空间、slug、版本、可见性和包含文件。报告返回的生命周期状态；提交成功不一定已发布。

## 移除或修复

先列出，再用完整坐标和最窄目标筛选：

```bash
ai-asset list --agent codex --registry <registry>
ai-asset remove '@semi/team/code-review' --agent codex --registry <registry>
```

仅给 slug 的移除可能匹配多个命名空间中的同名安装。远程移除具有破坏性，需确认准确注册中心、命名空间和 slug。`--hard` 只跳过交互提示，不授予权限。

手动损坏或记录过期后，可用 `ai-asset doctor` 重建清单。检查其结果并保留备份；它不替用户解决已安装版本冲突。

## 故障排查

| 现象 | 检查 |
|---|---|
| 未知命令或选项 | 核实 CLI 身份及两种实时帮助，仅获批后更新。 |
| 认证失败 | 确认注册中心，运行 `whoami`，由用户私下刷新凭证。 |
| 安装目录错误 | 检查 `list --json`，明确范围、Agent 或目录后才重新安装。 |
| 安装或升级受阻 | 保留文件，检查来源所有权、元数据、版本方向和本地修改。 |
| 发布验证失败 | 修复报告的包、元数据、权限或扫描问题。 |
| 清单过期 | 运行 `doctor`，审查结果并保留备份。 |
| 注册中心错误 | 保留公开错误信息和 `requestId`，不猜服务器端原因。 |

报告注册中心、坐标与版本、Agent、范围或目录、所做预检、变更文件和验证结果。发布和 sync push 需报告实际生命周期状态。
