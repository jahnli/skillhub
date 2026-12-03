# Source notice

- Source project: `iflytek/skillhub`
- Source repository: <https://github.com/iflytek/skillhub>
- Fixed revision: `42a0e423f4ac01e5e7e0801c786735cdd4a818cf`
- Source path: `web/src/docs/skill.md`
- License: Apache-2.0; see `LICENSE.txt`

## SkillHub modifications

SkillHub adaptation version: `2.0.2`.

- Created a dedicated first-party CLI Skill instead of changing the existing ClawHub-oriented `skillhub-registry` Skill.
- Separated anonymous bootstrap guidance from the persistent Agent installation while keeping one instruction body.
- Added CLI identity checks to avoid invoking an unrelated executable with the same name.
- Added live-help verification and a reviewed operations reference for sync, publish, removal, repair, and troubleshooting.
- Added POSIX and PowerShell 7 credential-entry guidance without placing tokens in command history.
- Preserved exact registry, coordinate, version, Agent target, authentication, and integrity boundaries.
- Removed automatic public-registry fallback for exact installs and private discovery queries.
- Required read-only launcher provenance checks and exact user confirmation before package-manager removal.

## 中文来源与许可证说明

AI Asset adaptation version: `2.0.3`. Updated product display names, the preferred
`ai-asset` command and `AI_ASSET_*` environment guidance; retained package identity,
state formats and legacy command compatibility. The preceding `2.0.2` notice records
the original adaptation and remains part of its provenance.

- 来源仓库：<https://github.com/iflytek/skillhub>。
- 固定上游提交：`42a0e423f4ac01e5e7e0801c786735cdd4a818cf`。
- 上游路径：`web/src/docs/skill.md`。
- SkillHub 适配版本：`2.0.2`。
- 许可证：Apache 许可证 2.0 版（`Apache-2.0`），完整条款见 `LICENSE.txt`，保留上方来源与版权声明。

此前适配创建独立的第一方 CLI 技能，未改动面向 ClawHub 的 `skillhub-registry`；匿名接入指南与持久 Agent 安装共用一份指令正文；增加 CLI 身份核查、实时帮助及同步、发布、移除、修复和排障参考，提供不将 token 写入命令历史的 POSIX 和 PowerShell 7 输入方式；保留准确注册中心、坐标、版本、Agent、认证与完整性边界，移除自动切换公共注册中心的回退；移除启动器前要求只读来源核实及针对准确目标的单独确认。

本次修改：技能说明及随包参考文档（如有）中文化；保留技能标识、目录名、命令、代码、路径和配置字段，许可证原文与既有英文来源声明保持不变。

本节为中文来源与适配说明，许可证完整条款以随包原文为准。
