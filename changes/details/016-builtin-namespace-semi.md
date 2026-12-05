# 集团资产统一坐标与内置命名空间迁移

日期：2026-12-05

## 集团资产对外坐标

公共空间使用 `@semi/git-commit-push`，EED、HR 等部门分别使用 `@semi/eed/git-commit-push`、`@semi/hr/git-commit-push`；其他非公共空间同样保留实际 namespace 段，包括 GitHub 来源目录的 `@semi/github/<slug>`。Skill 和 Suite 使用同一格式。

CLI 输入、列表、搜索、发布结果、安装、升级、删除及套件命令，Web 复制、分享、安装指引与管理页面，Suite Bundle 清单解析及操作结果，以及 DSH 展示和工具坐标说明同步采用该格式。只读文档和内置 Agent 指南同步更新，指南源修改不表示 CDN 包已发布。

原生 CLI 和 Suite 清单不保留 `@eed/<slug>` 等旧部门坐标别名。CLI 同时拒绝旧的 `eed/<slug>`、`eed--<slug>`、重复公共段 `@semi/semi/<slug>`、空段及多余层级；解析错误在发起注册中心操作前返回。CLI 裸 Skill 名默认使用 `semi`，也可搭配 `--namespace eed`；完整坐标与显式命名空间冲突时报错。

新增 `@semi` 前缀只改变对外坐标，不把部门 namespace 改成 `semi/eed`。数据库 ID、namespace/slug、HTTP 路径、对象键、本地安装目录、inventory 及 Suite 归属键保持原身份；已有部门安装可用新坐标继续管理，不要求重新安装。ClawHub 的单段 canonical slug（如 `eed--<slug>`）属于独立兼容协议，继续保留，不作为原生 CLI 的旧格式别名。

## 标识、默认值与权限

唯一内置命名空间的公开标识和存储显示名称改为 `semi`，坐标使用 `@semi/<slug>`；界面显示为 `Semi`，见[命名空间显示与本地化](013-namespace-localization.md)。迁移在原命名空间记录上执行，保留 ID、成员、资源归属以及 `GLOBAL` 类型对应的权限和生命周期规则。

初始化、搜索投影、生成链接、复制命令、兼容接口及 CLI 默认命名空间同步使用 `semi`；CLI 裸技能名默认解析到该空间。显式输入 `global` 不会转换为 `semi`，旧命名空间请求不解析、不重定向，也不保留别名。内置名与退役旧名保留为受限名称，同步流程拒绝使用它们创建普通命名空间。

历史 `global` 空间的 CLI 安装目录和归属元数据不会静默改写；旧 `@global` 坐标无法继续解析，使用者须主动按 `@semi` 坐标重新安装。该限制针对原内置空间身份迁移，不适用于仅增加集团前缀的现有部门安装。表示安装范围的 CLI `--global` 选项保留原义。

## 数据迁移边界

V130 要求数据库恰有一个 `GLOBAL` 命名空间，且其标识为 `global` 或 `semi`；其他命名空间占用这两个标识时迁移失败，不接管用户空间。迁移同步搜索投影、套件成员的命名空间快照（包含已清理外键的记录）及 Bundle 清单、计划和成员结果中的结构化坐标。

受影响且尚待确认的预览会过期，须重新预览和确认；已确认操作保留获批的执行绑定并使用迁移后的坐标。坐标指纹随坐标变化，成员内容指纹保持不变。V130 不改写自由文本、对象键、包内容及历史审计记录。

V131 仅将通知 JSON 正文顶层值为 `global` 的 `namespace` 改为 `semi`；保留通知 ID、已读状态、时间及其他字段，无效 JSON、非对象或无关正文保持原样。

## 内置旧包的受控修复

旧包内容修复是按哈希清单限定的维护例外，不放开普通已发布版本的不可变规则。初始化先校验固定 CDN 原始 ZIP 的校验和，再对清单限定的版本和文件校验原始、修复后哈希，最后进入正常发布流程。

已有环境使用 `scripts/repair-semi-builtin-content.py`，默认只读预检，写入须显式使用 `--apply --backup` 并保存私有恢复备份。维护要求版本属于内置发布者、状态为已发布、未被 Suite/Bundle 内容指纹绑定，且文件、ZIP 与允许的原始哈希一致；归属冲突、未知内容或并发变更会拒绝执行。

修复共同更新文件内容、大小及哈希、解析后的正文元数据、清单、总大小和下载 ZIP，追加带有新旧指纹的 `BUILTIN_NAMESPACE_CONTENT_CORRECTION` 审计事件。提交前对象写入失败时恢复原对象并回滚关系数据；提交结果不确定时须核实最终状态，不能盲目重放。范围以 `semi-package-corrections.json` 为准，历史审计记录保持不变。

## 升级与回退

坐标解析与展示须配套升级后端、前端、CLI 和相关 DSH 插件，旧部门坐标应改为集团格式。仅增加集团前缀不需要搬迁部门数据或改写现有安装状态。

涉及原内置空间 V130/V131 迁移时，须停止旧版本写入，并在升级前备份数据库及受影响对象；该迁移的回退需要升级前数据和对应应用版本，不能仅切回旧二进制。本条不表示任何环境已经部署或完成数据修复。

## 主要相关文件

- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/namespace/BuiltinNamespaces.java`：唯一内置标识与受限名称。
- `server/skillhub-app/src/main/resources/db/migration/V130__rename_builtin_namespace_semi.sql`、`server/skillhub-app/src/main/resources/db/migration/V131__rename_builtin_namespace_notification_targets.sql`：身份及结构化引用迁移。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/compat/CanonicalSlugMapper.java`、`cli/src/shared/skill-name-parser.ts`、`web/src/shared/lib/builtin-namespace.ts`：接口、CLI 和页面坐标识别。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/bootstrap/BuiltinSkillPackageCorrections.java`、`server/skillhub-app/src/main/resources/builtin-skills/semi-package-corrections.json`、`scripts/repair-semi-builtin-content.py`：受控内容修复及审计。
- `cli/test/unit/shared/skill-name-parser.test.ts`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/compat/CanonicalSlugMapperTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/bootstrap/BuiltinSkillPackageCorrectionsTest.java`：坐标解析和修复边界断言。
- [正式需求](../../openspec/changes/rename-builtin-namespace-semi/specs/builtin-namespace/spec.md)、[设计](../../openspec/changes/rename-builtin-namespace-semi/design.md)：迁移范围及兼容性约束。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/namespace/AssetCoordinates.java`、`web/src/shared/lib/skill-coordinate.ts`、`plugins/dsh/src/coordinate.ts`：各入口的集团坐标格式化。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/suite/bundle/SkillSuiteBundleManifestParser.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/service/bundle/SkillSuiteBundleOperationQueryService.java`：Suite 清单解析与结果坐标。
- `cli/src/services/repository-upgrade-service.ts`、`cli/test/integration/group-coordinate.test.ts`、`web/src/shared/lib/skill-coordinate.test.ts`：来源空间升级及公共、部门同名资产的路由和旧格式拒绝覆盖。
- [集团坐标需求](../../openspec/changes/unify-semi-coordinates/specs/asset-coordinates/spec.md)、[设计](../../openspec/changes/unify-semi-coordinates/design.md)：统一格式、内部身份保留和兼容协议边界。
