# CLI 工程规范

正文读取与换会话接续遵循[有界读取规则](../workflow/context-reading.md)，按本页触发条件选资料，不批量加载整个目录。

修改 `cli/` 的命令、安装、配置或凭证时读取。CLI 使用自己的 Bun 工具链和 Node 运行产物，
不套用 Web 的 pnpm、React 规则。命令说明见 [CLI README](../../../cli/README.md)，
工具和构建入口见 [package.json](../../../cli/package.json)与[Makefile](../../../Makefile)。

## 分层与输出契约

- 命令负责参数和展示，业务编排复用 services，持久化使用 stores，系统能力使用 platform；
  新行为先查对应模块和测试，不在命令中复制下载、凭证或安装逻辑。
- 输出走现有 [output.ts](../../../cli/src/shared/output.ts) 与 [CliError](../../../cli/src/shared/errors.ts)。
  人类格式与 `--json` 是不同消费契约；JSON 模式不能混入提示/进度导致无法解析。
- 人类输出使用 [i18n.ts](../../../cli/src/shared/i18n.ts) 的模板与诊断翻译；文案集中在
  `shared/messages.ts` 和 `shared/diagnostic-messages.ts`。系统语言检测位于 `platform/locale.ts`，
  优先级为 `--lang` → `AI_ASSET_LANG` → 非空 `LC_ALL` / `LC_MESSAGES` / `LANG` → 系统语言 → 英文；
  `auto` 跳过应用环境变量覆盖。所有中文区域使用简体中文，其余暂回退英文。
  只在展示边界翻译诊断、状态和提示；不得对整段 stdout、用户描述、路径或授权码做替换，
  也不得改变 services 返回的规范诊断或 JSON 字段和值。新增带参数诊断时同步登记完整模板，
  未登记的服务端文字保留原文。语言切换须覆盖帮助、提示、退出码及 JSON 不变性，
  参考 `test/integration/language-output.test.ts`。
- 保持各命令 stdout/stderr 和退出码语义。参数解析失败的既有契约为 stderr、退出码 5；
  其他失败从现有错误映射核对，不擅自把所有失败归为 1。
- 错误区分参数、认证、服务响应、网络和本地文件失败；只输出安全的上下文和可执行下一步，
  不泄露 token、完整凭证或内部堆栈。服务 requestId 存在时沿现有字段传递。
- 交互判断复用 [tty.ts](../../../cli/src/shared/tty.ts)：stdin/stdout 都是 TTY 且非 JSON。
  无人值守时按命令契约要求显式参数或安全失败，不能偷偷选择破坏性默认值。

## 配置、身份与本地状态

[registry-service.ts](../../../cli/src/services/registry-service.ts) 定义 registry 优先级：
显式参数 → 非空 `AI_ASSET_REGISTRY` → `SKILLHUB_REGISTRY` → config → 内置默认；token 为显式参数 → 非空 `AI_ASSET_TOKEN` → `SKILLHUB_TOKEN` → 对应 registry 的存储凭证。
主命令为 `ai-asset`，保留 `skillhub` 可执行别名。用户状态只读写主目录下的 `.asset`，工作区同步记录只读写 `.asset/namespace-sync.json`；不读取、回退或自动迁移旧 `.skillhub` 状态。更新配置和凭证保留当前文件中的未知字段，inventory 保留既有 schema 迁移和锁机制。Skill 内安装记录只读写 `.asset/metadata.json`，不读取 `.ai-asset/metadata.json` 或 `.skillhub/metadata.json`；旧记录和 inventory 均不能替代当前安装记录，`--force` 不接管旧目录。指纹只排除 `.asset` 安装记录，发布和解压仍保护全部三种内部记录。注册中心安装的 `source` 为 `ai-asset`，不接受旧 `skillhub` 值，`registry` 保留实际来源地址；本地导入与作者 `.skillhub/examples.json` 协议不变。改名边界见[升级说明](../../../docs/product-name-migration.md)。
修改时同步子进程集成测试，不只测 resolver。不同 registry 凭证不能串用；登出只移除目标凭证，
不删除其他 registry、配置或安装记录。配置写入保留不属于本次更新的字段。

安装、升级、删除、同步修改需明确源身份、目标目录、已有用户修改和失败后状态。
复用现有目标锁、inventory 和 archive 能力；并发操作不得丢失另一安装的记录，
中途失败不能伪报完成或遗留与实际文件不符的成功状态。具体 overwrite/force 行为以命令正式契约为准，
不在规范迁移时改变用户数据策略。

## 测试与验收

CLI 行为或工具链变化运行 `make lint-cli`、`make typecheck-cli`、`make test-cli`、`make build-cli`；
仅帮助显示文案按[测试矩阵](../testing/index.md)执行相关输出测试，文档修改检查来源与链接。
CI 另做多平台和 Node 产物运行，其实际必需检查不因本地按影响选测而豁免。
单元测试覆盖规则，子进程测试同时断言退出码、stdout/stderr、目标文件和状态记录。
复用 [临时环境](../../../cli/test/helpers/temp-env.ts)、[进程 helper](../../../cli/test/helpers/run-cli.ts)
及 fake registry，隔离 home/cwd/凭证/宿主 `SKILLHUB_*` 环境；清理本次资源，测试不调用真实桌面应用或发布服务。

回归锚点：[错误输出](../../../cli/test/integration/error-output.test.ts)、
[身份优先级](../../../cli/test/integration/auth-resolution.test.ts)、
[多进程并发](../../../cli/test/integration/concurrency.test.ts)。mock registry 的通过仅证明 CLI 消费契约，
不能标为真实服务端验收。公共 API 变化追加[后端接口契约](../backend/api-contracts.md)和[测试入口](../testing/index.md)。

### 例：修改参数错误或身份配置解析

| 改动 | 现有代表用例与结果 | 容易漏掉的验证 |
|---|---|---|
| 未知命令的 JSON 输出 | `runCli(['foo', '--json'])`：退出码 `5`，stderr 可解析为 `{ok: false, message: 'unknown command "foo" for "ai-asset"', exitCode: 5}` | 只匹配错误文字会漏掉 JSON 前混入提示或退出码被改成 `0` |
| token 优先级 | fake registry 仅接受显式参数的假 token，环境变量放另一假值；`whoami` 应成功返回该 registry 的用户 | 只测 resolver，不能证明命令将参数传入了 resolver |
| registry 优先级 | 两个 fake registry 使用不同用户和 token；显式 registry 胜过环境变量，环境变量胜过 config | 不同 registry 返回相同 fixture 会掩盖请求发往错误服务的问题 |

上表来自链接的集成测试；新增 stdout 纯净性等断言时另行实现，不把表格当成所有检查都已有覆盖。
在已按 CLI 工具链安装依赖的环境，从仓库根目录执行局部反馈：

```bash
cd cli
bun run test test/integration/error-output.test.ts test/integration/auth-resolution.test.ts
```

`bun run test` 保留 package.json 的 pretest 元数据生成步骤；测试会派生本地 CLI 进程、
启动本地 fake HTTP registry 并使用临时配置，不应访问真实 registry。
此命令验证这两种行为，不能代替 CLI 行为改动所需的完整 lint/typecheck/test/build。
