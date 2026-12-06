# 平台生成 Skill 发布版本与兼容性选择

日期：2026-12-06

## 编号规则

网页、CLI、重新发布和套件导入中的新 Skill 包统一使用平台分配的 `x.x.x+YYYYMMDD`，例如 `1.0.1+20261206`。日期取正式提交时的服务端系统日期，作者选择变更类型，不能指定最终编号或日期。

- `PATCH` 为默认值，用于兼容的文案修改和问题修复，修订号加一，例如 `1.0.0 → 1.0.1`。
- `MINOR` 用于兼容新增功能，次版本号加一、修订号归零，例如 `1.0.1 → 1.1.0`。
- `MAJOR` 用于不兼容变更，主版本号加一、其余归零，例如 `1.1.0 → 2.0.0`。

没有可解析历史时固定从 `1.0.0+当天日期` 开始，不因选择 MINOR 或 MAJOR 改变起点。后续从该 Skill 所有保留记录中取最高的数字核心，包括待审核和撤回等尚未发布记录；跨日不重置。历史时间戳等不能解析成三段式数字版本的编号不参与递增。生成编号无前导零，总长度不超过 64，超长时拒绝。

已有 Skill 的正式分配在行锁下进行。预览和 CLI dry-run 不预留编号，提交时重新读取历史计算；套件提交发现计划中的期望版本已过期时拒绝，需重新预览。

## 作者入口与展示

网页上传及详情页重新发布共用版本类型选择器，每个选项包含中文、英文、韩文和俄文的说明与递增示例。选中后保留说明和示例，辅助文本向内缩进；MAJOR 示例使用随亮暗主题切换的警示色。

PATCH、MINOR、MAJOR 以小尺寸 Badge 显示在选项和选中控件右侧，不显示「默认」标签。下拉选项为对号留出额外间距，说明允许换行，兼顾窄屏。选择器下方不再展示首次版本与日期生成规则的提示段落；发布确认窗口仍说明系统分配规则。仅保存头像时不显示该选择器。

CLI 新增 `--version-bump PATCH|MINOR|MAJOR`，省略时为 PATCH，接受小写并规范为大写；非法值在文件处理和网络提交前拒绝。上传和 `--dry-run` 传递同一选择，服务端入口也拒绝未知类型。

## 市场卡片上的历史版本

平台 Skill 的市场卡片为历史三段式版本补显提交日期。例如，2026 年 12 月 5 日提交的 `1.0.0` 显示为 `v1.0.0+20261205`，精确查询、安装或下载这个版本时仍使用 `1.0.0`。

市场接口随当前展示的版本返回可选字段 `headlineVersion.submissionDate`，由该版本记录的创建时间按服务端时区换算。缺少日期时显示原编号。已有日期或其他构建元数据的版本保留原样，GitHub 同步项沿用同步修订号展示。

## 兼容与边界

- `SKILL.md` 的顶层 `version` 或 `metadata.version` 保留为来源信息，不决定平台版本；普通上传不改写包内原文件。网页预览将其标识为包内版本。
- 重新发布的旧请求字段 `targetVersion` 已废弃并忽略，缺少 `versionBump` 时按 PATCH 处理。响应及成功提示使用实际分配版本，重新发布审计记录实际目标编号。
- 套件内新包、内置 Skill 及兼容发布入口默认 PATCH；套件相同内容仍可复用已有发布版本，引用已有 Skill 时继续使用精确版本语义。内置同步按来源版本保持幂等。
- GitHub 同步继续使用既有内部版本身份，套件自身编号不变。新发布规则不批量改写历史版本，也不新增已有版本改号接口。
- 日期属于 SemVer 构建元数据，CLI 不将仅日期不同视为升级；数字核心递增区分新版本。`latest` 仍遵循发布指针，不按编号大小选择。
- 发布权限、可见性限制及扫描和审核流程沿用原契约；选择 MAJOR 不授予额外权限或跳过审核。

## 主要相关文件

- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/metadata/SkillPublicationVersion.java`、同目录的 `SkillVersionBump.java`：统一编号和兼容变更规则。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/service/SkillPublishService.java`：上传、预览、重新发布及锁内分配。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillLifecycleAppService.java`、`SkillPublishAppService.java`、`cli/CliSkillAppService.java`：参数传递、响应和重新发布审计。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/bundle/SkillSuiteBundlePreviewPlanner.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/bootstrap/BuiltinSkillInitializer.java`：套件计划、复用及内置来源版本幂等。
- `web/src/features/skill/version-bump-select.tsx`、`web/src/pages/dashboard/publish.tsx`、`web/src/pages/skill-detail.tsx`、`web/src/i18n/locales/`：选择器、发布入口和四语展示。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/service/SkillLifecycleProjectionService.java`、`web/src/features/skill/skill-card.tsx` 分别提供版本提交日期和市场卡片展示。
- `cli/src/commands/publish.ts`、`cli/src/clients/skillhub-client.ts`、`cli/src/index.ts`：CLI 参数校验、请求及帮助。
- `web/src/api/generated/schema.d.ts`：生成的变更类型、废弃目标字段与实际版本响应契约。
- [Skill 协议](../../docs/07-skill-protocol.md#87-版本解析规则)、[发布指南](../../docs/skillhub/guide/skill-publish.md)：编号、入口与兼容说明。

相关后端定向测试 166 项通过；受影响前端测试、类型检查、lint、构建及桌面、手机和亮暗主题的隔离 mock 页面验收通过。CLI 发布相关测试通过。全量检查仍有 Windows ESLint glob、CRLF 文本断言、CLI 多进程锁等无关失败；Docker 数据库并发验收和真实发布端到端验证未完成，不据此声明已部署。
