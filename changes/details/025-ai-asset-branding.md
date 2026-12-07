# 产品名称统一为 AI Asset

日期：2026-12-07

## 展示名称与入口

产品默认名称为 `AI Asset`。网页标题、导航、登录及账号页面、四种语言文案、邮件默认发件人和正文、服务条款、隐私政策、OpenAPI 标题、DSH 插件展示、文档及 Agent 指南使用该名称。前端默认品牌集中在 `web/src/shared/lib/brand.ts`。SVG 标记更新为 AI，README 使用 `ai-asset-logo.svg`，旧素材路径保留。

首页默认标签为「AI 资产管理平台」，主标题为「把团队的专业能力，沉淀成可复用的 AI 资产」，中文、英文、韩文和俄文同步表达资产管理与复用的定位。文案沿用现有翻译键；已有首页自定义多语言文案仍优先于默认值。本项调整平台定位文案，不改变 Skill 市场、发布入口或包类型契约。

CLI 同时提供 `ai-asset` 和 `skillhub` 两个入口，共享行为、凭证和安装状态。新版帮助及已安装客户端的命令示例使用 `ai-asset`；无需预装的网页安装命令使用 `npx @semi-ai/asset@latest install ...`，继续保留 Skill 坐标、版本及注册中心参数。

## npm 包与客户端迁移

CLI npm 包改为 `@semi-ai/asset`。首页和 Skill 详情安装命令、多语言接入示例、默认 npm 链接、Agent 指南和当前文档同步使用新包名；CLI 更新查询及 npm/Bun 升级命令从包元数据取得新坐标。DSH 插件包仍为 `@astron-team/skillhub-dsh`，Skill 坐标与 npm 包名是独立标识。

新包须由拥有 npm `semi-ai` scope 及该包发布权限的维护者发布，确认可下载后才能上线引用它的网页与指南。源码修改、构建或打包预检不代表 npm 已发布。旧 `@astron-team/skillhub` 客户端不会自动迁移，其更新命令仍跟随旧包。

迁移前先核实新包可用及现有启动器的实际包来源；确认迁移后用原包管理器卸载已识别的旧包，再安装新包，避免两个包争用命令入口。接入指南只把包元数据为 `@semi-ai/asset` 且版本输出符合要求的启动器视为第一方；旧包或其他包的启动器沿用单独确认移除的规则，不强制覆盖，也不直接删除可执行链接。迁移与回退均保留 `~/.skillhub` 配置、凭证和用户文件；安装记录的兼容边界及重新安装要求见下文。历史发布记录与固定归档继续使用旧包名。

## Skill 安装记录

新安装仅生成并读取 `<Skill目录>/.ai-asset/metadata.json`。注册中心安装的 `source` 使用 `ai-asset`，不接受旧的 `skillhub` 值；`registry` 保留实际安装来源地址。本地导入仍使用 `local-import`，不与注册中心安装混用。安装、升级、同步、删除、doctor、原生插件及其恢复、回滚和文件重置流程使用新记录校验身份。

不读取、自动迁移或回退到旧 `.skillhub/metadata.json`；已有 inventory 记录不能代替缺失的新文件，`--force` 也不能接管只有旧记录的目录。旧安装须先备份本地修改、核实来源与坐标，再显式移除旧目标并使用新版重新安装。未完成的旧版事务须先用原版本处理完；旧版客户端无法管理新记录，回退同样需要按目标版本重新安装。代码变更不修改用户现有安装目录。

用户级 `~/.skillhub` 配置、凭证和 inventory、工作区 `.skillhub/namespace-sync.json` 以及作者声明 `.skillhub/examples.json` 保持原有契约。发布工具排除新旧两种内部安装记录，后端及安装器拒绝包内伪造记录；此保护不提供旧安装兼容。

## 配置优先级与兼容

- CLI 接受 `AI_ASSET_REGISTRY`、`AI_ASSET_TOKEN`、`AI_ASSET_NPM_REGISTRY`；显式命令参数优先，其次为非空的新前缀变量、旧前缀变量，再按原有存储配置及默认值处理。空的新变量不覆盖旧值；浏览器登录前须清除两个前缀的 Token 变量。
- Java 后端、扫描器、Go 同步服务、Web 容器和 Compose 为原有 `SKILLHUB_*` 提供相同后缀的 `AI_ASSET_*` 别名，新前缀非空时优先。发布配置校验器接受新前缀。Spring 配置键、Helm values 字段及其他运维脚本的专用变量仍遵循各自入口契约。
- Vite 开发配置接受 `AI_ASSET_DEV_API_TARGET`、`AI_ASSET_DEV_WEB_PORT` 并兼容旧变量。
- 浏览器配置提供 `window.__AI_ASSET_RUNTIME_CONFIG__`，与旧的 `window.__SKILLHUB_RUNTIME_CONFIG__` 指向同一对象；分析入口提供 `window.aiAssetAnalytics`，保留 `window.skillhubAnalytics`。

## 现有站点与指南分发

已保存的 `site.presentation`、自定义 Logo、首页多语言覆盖和邮件发件人配置跨升级保留。管理员须通过现有站点设置检查历史品牌，升级不会覆盖组织自定义内容。历史截图和视频保留拍摄时版本。

Agent 指南源和匿名接入指南采用 `skillhub-cli@2.0.4`。内置初始化运行清单仍固定已发布的 `2.0.2` CDN 包；新版须单独发布并更新清单后分发。历史包校正继续使用固定版本、原始 ZIP 及文件哈希，不以新版指南替换已发布版本的内容。

除上述安装记录外，Java 包、模块和类型名、翻译键、插件 ID、Header/Cookie、API 路径、用户级 `.skillhub` 状态及未另行变更的包格式、数据库和缓存命名空间、数据卷、对象键、镜像仓库与监控标识保持兼容。实际上游 URL、许可证来源及历史发布记录保留。本次不自动迁移或重置用户数据。

## 主要相关文件

- `web/src/shared/lib/brand.ts`、`web/src/i18n/locales/`、`web/src/features/site-presentation/`、`web/src/pages/`：默认品牌、翻译及展示。
- `web/src/shared/lib/presentation-content.ts`、`web/src/shared/hooks/use-site-presentation.ts`：首页默认文案映射与自定义内容优先级；`web/e2e/landing-navigation.spec.ts`、`web/e2e/theme-toggle.spec.ts` 同步默认英文标题断言。
- `cli/package.json`、`cli/bun.lock`、`cli/src/generated/pkg-info.ts`、`cli/src/index.ts`：npm 包身份、生成元数据与双命令入口。
- `cli/src/services/registry-service.ts`、`cli/src/clients/npm-registry-client.ts`、`cli/src/services/update-service.ts`：配置优先级、npm 更新查询和升级目标。
- `cli/src/shared/install-metadata.ts`、`cli/src/services/installed-skill-metadata.ts`、`cli/src/services/`、`cli/src/integrations/`：安装记录路径、来源校验及各消费流程；相关 CLI 单元与子进程测试同步验证。
- `cli/src/platform/archive.ts`、`cli/src/commands/publish.ts`、`web/src/features/publish/folder-zip.ts`、`server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/validation/`：新旧私有安装记录的包内容保护。
- `plugins/dsh/test/`、`plugins/dsh/README.md`、`docs/07-skill-protocol.md`、`docs/hermes-integration.md`、`docs/hermes-integration-en.md`：插件测试、协议及接入说明同步新安装记录。
- `web/src/features/skill/install-command.tsx`、`web/src/shared/components/landing-quick-start.tsx`、`web/src/shared/lib/presentation-content.ts`：网页命令和默认 npm 链接。
- `cli/README.md`、`cli/RELEASE.md`、`docs/skillhub/`：新包安装、发布前提及迁移文档；CLI 更新测试、网页命令测试与指南构建断言同步使用新包名。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/config/ProductEnvironmentPostProcessor.java`、`server/skillhub-app/src/main/resources/META-INF/spring.factories`：后端环境变量兼容。
- `scanner/skillhub_scanner_app.py`、`github-sync-go/cmd/github-sync/main.go`、`web/docker-entrypoint.d/10-product-environment.envsh`、`compose.release.yml`、`scripts/validate-release-config.sh`：各组件及发布配置别名。
- `builtin-skills/catalog.json`、`builtin-skills/skills/skillhub-cli/`、`web/src/docs/skill.md.template`：新版指南；`server/skillhub-app/src/test/resources/builtin-skills/` 保留经过哈希验证的历史包样本。
- [升级兼容说明](../../docs/product-name-migration.md)：部署前检查和保留标识的完整边界。

相关前端、CLI 构建及定向回归已通过。全量测试仍有既有失败与环境限制；本条不表示容器集成、部署或新版包发布已完成。
