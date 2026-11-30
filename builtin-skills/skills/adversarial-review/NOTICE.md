# Upstream notice

- Upstream project: `RevolutionLA/adversarial-review`
- Source: <https://github.com/RevolutionLA/adversarial-review/tree/0d007a223a5b0f3a1e09c12d891614683c90956c/skills/adversarial-review>
- Fixed revision: `0d007a223a5b0f3a1e09c12d891614683c90956c`
- License: MIT; see `LICENSE.txt`

## SkillHub modifications

SkillHub adaptation version: `2.5.1`.

- Added the SkillHub package-contract top-level `version` field (upstream carries it as `metadata.version`).
- Declared the Node.js requirement for the report checker in `compatibility`.
- Removed the authoring-only reference `references/skill-spec.md` and its pointer; it is not needed at runtime.
- Removed the upstream install scripts (`install.sh`, `install.ps1`, `verify-install.sh`); curated packages are installed through SkillHub, so global-install commands are outside this package's scope.
- Kept the runtime machine-checker `scripts/check-report.mjs` and both example reviews, which the workflow hard-requires.

The upstream author (RevolutionLA) contributed and adapted this package personally; provenance and terms permit redistribution under MIT.

## 中文来源与许可证说明

- 来源仓库：<https://github.com/RevolutionLA/adversarial-review>。
- 固定上游提交：`0d007a223a5b0f3a1e09c12d891614683c90956c`。
- 上游路径：`skills/adversarial-review`。
- SkillHub 适配版本：`2.5.1`。
- 许可证：MIT 许可证（`MIT`），完整条款见 `LICENSE.txt`，保留上方来源与版权声明。

此前适配增加顶层 `version` 和报告检查器的 Node.js 兼容性声明；移除仅供编写技能使用的 `references/skill-spec.md` 及上游安装脚本，保留运行时报告检查器和两份示例。上游作者 RevolutionLA 亲自贡献并适配本包。本次保留原有中文正文，补充中文来源说明。

本节为中文来源与适配说明，许可证完整条款以随包原文为准。
