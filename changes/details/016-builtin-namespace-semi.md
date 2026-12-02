# 内置命名空间迁移为 semi

日期：2026-11-30

## 标识、默认值与权限

唯一内置命名空间的公开标识和存储显示名称改为 `semi`，坐标使用 `@semi/<slug>`；界面显示为 `Semi`，见[命名空间显示与本地化](013-namespace-localization.md)。迁移在原命名空间记录上执行，保留 ID、成员、资源归属以及 `GLOBAL` 类型对应的权限和生命周期规则。

初始化、搜索投影、生成链接、复制命令、兼容接口及 CLI 默认命名空间同步使用 `semi`；CLI 裸技能名默认解析到该空间。显式输入 `global` 不会转换为 `semi`，旧命名空间请求不解析、不重定向，也不保留别名。内置名与退役旧名保留为受限名称，同步流程拒绝使用它们创建普通命名空间。

已有 CLI 安装的本地目录和归属元数据不会静默改写；旧坐标无法继续解析，使用者须主动按 `@semi` 坐标重新安装。表示安装范围的 CLI `--global` 选项保留原义。

## 数据迁移边界

V130 要求数据库恰有一个 `GLOBAL` 命名空间，且其标识为 `global` 或 `semi`；其他命名空间占用这两个标识时迁移失败，不接管用户空间。迁移同步搜索投影、套件成员的命名空间快照（包含已清理外键的记录）及 Bundle 清单、计划和成员结果中的结构化坐标。

受影响且尚待确认的预览会过期，须重新预览和确认；已确认操作保留获批的执行绑定并使用迁移后的坐标。坐标指纹随坐标变化，成员内容指纹保持不变。V130 不改写自由文本、对象键、包内容及历史审计记录。

V131 仅将通知 JSON 正文顶层值为 `global` 的 `namespace` 改为 `semi`；保留通知 ID、已读状态、时间及其他字段，无效 JSON、非对象或无关正文保持原样。

## 内置旧包的受控修复

旧包内容修复是按哈希清单限定的维护例外，不放开普通已发布版本的不可变规则。初始化先校验固定 CDN 原始 ZIP 的校验和，再对清单限定的版本和文件校验原始、修复后哈希，最后进入正常发布流程。

已有环境使用 `scripts/repair-semi-builtin-content.py`，默认只读预检，写入须显式使用 `--apply --backup` 并保存私有恢复备份。维护要求版本属于内置发布者、状态为已发布、未被 Suite/Bundle 内容指纹绑定，且文件、ZIP 与允许的原始哈希一致；归属冲突、未知内容或并发变更会拒绝执行。

修复共同更新文件内容、大小及哈希、解析后的正文元数据、清单、总大小和下载 ZIP，追加带有新旧指纹的 `BUILTIN_NAMESPACE_CONTENT_CORRECTION` 审计事件。提交前对象写入失败时恢复原对象并回滚关系数据；提交结果不确定时须核实最终状态，不能盲目重放。范围以 `semi-package-corrections.json` 为准，历史审计记录保持不变。

## 升级与回退

这是坐标兼容性变更，须配套升级后端、前端和 CLI，并停止旧版本写入。升级前备份数据库及受影响对象；回退需要升级前数据和对应应用版本，不能仅切回旧二进制。本条不表示任何环境已经部署或完成数据修复。

## 主要相关文件

- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/namespace/BuiltinNamespaces.java`：唯一内置标识与受限名称。
- `server/skillhub-app/src/main/resources/db/migration/V130__rename_builtin_namespace_semi.sql`、`server/skillhub-app/src/main/resources/db/migration/V131__rename_builtin_namespace_notification_targets.sql`：身份及结构化引用迁移。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/compat/CanonicalSlugMapper.java`、`cli/src/shared/skill-name-parser.ts`、`web/src/shared/lib/builtin-namespace.ts`：接口、CLI 和页面坐标识别。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/bootstrap/BuiltinSkillPackageCorrections.java`、`server/skillhub-app/src/main/resources/builtin-skills/semi-package-corrections.json`、`scripts/repair-semi-builtin-content.py`：受控内容修复及审计。
- `cli/test/unit/shared/skill-name-parser.test.ts`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/compat/CanonicalSlugMapperTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/bootstrap/BuiltinSkillPackageCorrectionsTest.java`：坐标解析和修复边界断言。
- [正式需求](../../openspec/changes/rename-builtin-namespace-semi/specs/builtin-namespace/spec.md)、[设计](../../openspec/changes/rename-builtin-namespace-semi/design.md)：迁移范围及兼容性约束。
