# AI Asset 产品名称与升级兼容

产品展示名称统一为 **AI Asset**。网页、四种语言的文案、登录、邮件、服务条款、隐私政策、文档及 Agent 指南使用这一名称。

## CLI 与配置

CLI 新版本同时提供 `ai-asset` 和 `skillhub` 两个可执行入口，行为与状态完全共享。升级后推荐使用：

```sh
npm install -g @semi-ai/asset
ai-asset version
ai-asset login --registry https://your-registry.example.com
```

npm 安装包改为 `@semi-ai/asset`，DSH 插件仍为 `@astron-team/skillhub-dsh`。新包需由拥有 npm `semi-ai` scope 发布权限的维护者发布；源码改名不代表已发布，网页和接入指南切换前须确认新包可下载。仓库、文档站地址不因 npm 包改名而变化。

旧包 `@astron-team/skillhub` 不会因本仓库改名而自动迁移，其 `update` 仍跟随旧包。使用旧包的用户可先通过 `npx @semi-ai/asset@latest version` 验证新包，确认迁移后，用原包管理器卸载已核实的旧包，再安装新包，避免两个包争用 `ai-asset` / `skillhub` 启动器。不要使用强制覆盖或直接删除启动器的方式迁移。

新 CLI 继续提供 `ai-asset` 和 `skillhub` 命令，用户状态只读写 `~/.asset`，不读取、回退或自动迁移 `~/.skillhub`。配置和凭证更新时保留当前 JSON 的未知字段及其他注册中心凭证；inventory 保留既有 schema 迁移和锁机制。读取和 `doctor --health` 不创建目录，只检查 `.asset`。

升级前先结束旧客户端的未完成操作，自行备份并把需要的用户配置、凭证和 inventory 迁入 `.asset`；目标已存在时先核对并合并，不能直接覆盖。新版不会导入旧凭证或安装库存。旧目录不再被客户端使用，清理旧文件前应确认迁移结果及是否由其他工具共享。切换后不要交替运行新旧客户端；回退时也需核对当前状态。历史发布记录、归档及固定字节校验仍保留原 npm 包名。

CLI 支持 `AI_ASSET_REGISTRY`、`AI_ASSET_TOKEN`、`AI_ASSET_NPM_REGISTRY`，同时兼容原有 `SKILLHUB_*`。显式命令参数优先，其次是非空的新变量、旧变量，再按原有配置/凭证/默认值规则处理。两个前缀都设置时，新变量优先；浏览器登录前应清除两个 Token 变量。

Java 后端、扫描器、Go 同步服务、Web 容器及 Compose 支持把相同后缀的 `SKILLHUB_*` 改写为 `AI_ASSET_*`。Web 本地 Vite 配置支持 `AI_ASSET_DEV_API_TARGET` 和 `AI_ASSET_DEV_WEB_PORT`。发布配置校验器也接受新前缀。Helm 的 values 字段保持不变。Spring 配置文件（包括 `.env.local.properties`）支持 `aiasset.*`，同时兼容 `skillhub.*`。同一配置源中的同名键以 `aiasset.*` 为准，不同来源沿用 Spring 的优先级。Makefile 和其他运维脚本的专用变量仍以各自入口说明为准。

浏览器运行配置提供 `window.__AI_ASSET_RUNTIME_CONFIG__`，并保留指向同一对象的 `window.__SKILLHUB_RUNTIME_CONFIG__`。分析工具提供 `window.aiAssetAnalytics`，同时兼容 `window.skillhubAnalytics`。

## Skill 安装记录目录

安装、升级、同步、删除、doctor 和原生插件只读写 `<Skill目录>/.asset/metadata.json`，不读取或回退 `.ai-asset/metadata.json`、`.skillhub/metadata.json`。内容指纹只排除 `.asset` 安装记录，已有 inventory 记录不能代替缺失的安装记录。

只有旧 `.ai-asset/metadata.json` 或 `.skillhub/metadata.json` 的安装需要明确重新安装。先备份本地修改并确认原注册中心、坐标、版本和安装目标，再显式移除旧目标目录并使用新版 CLI 安装；`--force` 不会把只有旧记录的目录接管为受管安装。不要直接重命名安装记录目录来绕过重新安装。未完成的旧版安装、删除或恢复操作应先用原版本处理完，再切换 CLI/插件。

工作区同步状态只读写 `.asset/namespace-sync.json`，不回退旧 `.skillhub/namespace-sync.json`。作者包中的 `.skillhub/examples.json` 属于已发布的包协议，保留原路径及字节，不作为客户端状态迁移。注册中心安装的 `source` 统一写入并校验为 `"ai-asset"`，不兼容旧的 `"skillhub"` 值；本地导入仍为 `"local-import"`。`registry` 保留实际安装来源地址，不随产品名称改写。发布时仍排除 `.asset`、`.ai-asset` 和 `.skillhub` 下的根级内部安装记录，后端和安装器拒绝包内伪造记录；这属于内容保护，不提供旧目录兼容。旧 CLI/插件无法管理新记录，回退同样需要按目标版本重新安装。

## 已部署实例

Agent 指南源版本已更新为 `skillhub-cli@2.0.4`；匿名接入指南使用新版正文。内置技能的运行清单仍指向已发布的 `2.0.2` 包，新版需要单独发布并更新清单后才会通过内置初始化分发。

站点配置 `system_setting` 中的 `site.presentation` 会跨升级保留。默认名称已改为 AI Asset；部署前检查后台站点展示设置中的名称、首页多语言覆盖、Logo、favicon 和邮件发件人。若曾显式保存旧名称或旧文案，需要通过现有管理入口更新；升级不会覆盖组织自行定制的品牌。

现有 Logo 图形保留，字母标记改为 AI；README 使用 `ai-asset-logo.svg`，旧素材地址继续可用。文档中的历史截图与演示视频展示拍摄时的版本，后续重新拍摄时更新；它们不代表当前界面标题。

## 保留的兼容标识

以下名称承担已有安装的数据、协议或工程身份，保留原值：

- 作者声明 `.skillhub/examples.json` 及其他未另行变更的包文件格式；旧 `.skillhub` 用户状态不再读取。
- Java 包、Maven 模块、内部类型、插件 ID、翻译键、DOM ID、浏览器持久化键。
- HTTP Header、Cookie、SCIM schema、ClawHub 兼容协议、既有 API 路径和权限标识。
- 数据库、Redis 会话命名空间、数据卷、对象存储路径、Kubernetes 资源选择器、镜像仓库和监控指标。
- 历史发布日志、归档方案、第三方 NOTICE/LICENSE 与来源记录。

这些标识仍在源码中出现是兼容策略。对持久化名称或外部坐标进一步改名，必须另外设计数据迁移、双读兼容、发布顺序和回退方案；本次产品改名不迁移或重置现有数据。
