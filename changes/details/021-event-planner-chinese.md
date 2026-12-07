# 活动策划内置技能中文化

日期：2026-12-07

## 展示与输出

`@semi/event-planner` 的源码目录版本为 `1.0.1`，元数据中的 `metadata.display-name` 使用英文 `event-planner`，简短介绍继续使用中文。技能指引、原创声明、四份参考资料、示例和结构校验提示使用中文，许可证仍为 Apache-2.0。

默认以中文输出倒计时时间线、物料数量依据、预算区间和应急预案；用户明确要求其他语言时遵循其要求。校验脚本继续兼容中英文表头及输入，JSON 输出保留 `ok`、`fails`、`warns` 字段，退出码仍为 0（通过）、1（存在问题）、2（输入错误）。验收清单同步使用中文表头、明确负责角色和 `[待核实]` 标记。

## 操作边界与兼容

技能仅生成或审查活动方案，不发送邀请、预订场地、确认供应商、收款或支付，也不擅自写入日历、共享文档或邮件。只有用户要求时才保存为本地文件。场地容量、许可、保险、报价和供应商可用性须核实，不将估算或计划验收条件描述为已完成事实。

安装坐标和包内 `name` 保持 `event-planner`，显示名称调整不改变身份；发布新版本保留原所有者和旧版本，不覆盖已发布历史包。

已有实例的标题来自已发布版本的元数据快照，仅修改源码不会自动覆盖现有标题。常规更新继续遵循版本发布与审核流程，不因本次源码展示名调整而改写已发布下载包。

源码 catalog 的版本更新不等于新环境初始化包已更新。当前运行时内置清单仍指向 `1.0.0`，本次未修改 CDN 制品或清单；新环境默认安装中文包须另行发布不可变 ZIP 并同步清单。已有实例可通过正常的新版本发布、扫描及审核流程更新，部署状态不由本条推定。

## 主要相关文件

- `builtin-skills/catalog.json`：活动策划源码包版本。
- `builtin-skills/evals.json`：中文输出和操作边界的验收条件。
- `builtin-skills/skills/event-planner/SKILL.md`、`builtin-skills/skills/event-planner/NOTICE.md`：显示元数据、指引和原创声明。
- `builtin-skills/skills/event-planner/references/timeline-anchors.md`、`builtin-skills/skills/event-planner/references/quantities-and-materials.md`、`builtin-skills/skills/event-planner/references/budget-and-overruns.md`、`builtin-skills/skills/event-planner/references/emergency-sheet.md`：中文时间线、物料、预算和应急参考。
- `builtin-skills/skills/event-planner/examples/sample-plan.md`、`builtin-skills/skills/event-planner/scripts/check-event-plan.py`：中文示例和兼容中英文输入的结构校验。
