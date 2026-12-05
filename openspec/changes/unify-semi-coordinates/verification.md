# 验证记录

2026-12-05，Windows / PowerShell，基线 `fa089b59` 加当前工作区改动。没有提交、推送、发布或部署。

## 已通过

- CLI：`bun run lint`、`bun run typecheck`、`bun run build`。
- 原生坐标解析单测覆盖公共空间、eed、hr、中文空间、空段、多余层级、重复 semi、旧部门坐标和 `--namespace` 冲突。
- `group-coordinate.test.ts`：公共/eed/hr 使用同名技能，真实 CLI 子进程安装、检查升级、删除均正确路由到原 namespace；检查安装文件、元数据及展示坐标；安装、升级、远程删除、套件安装拒绝旧坐标。
- CLI 相关复测命令：`bun run test --timeout 30000 test/integration/auth-commands.test.ts test/integration/outdated-command.test.ts test/integration/repository-upgrade-command.test.ts test/unit/services/skill-target-lock.test.ts test/integration/group-coordinate.test.ts`。67 通过，只有下述未改动锁恢复用例失败；坐标相关用例全部通过。仓库升级和旧 inventory 管理均覆盖新格式。
- Web：`pnpm run lint`、`pnpm run typecheck`、`pnpm run build`；相关坐标、复制、分享、部门套件跳转、安装命令、管理交互及埋点清单检查 102 通过，最后受影响页面/埋点切片另有 13 通过（存在重复覆盖，不相加）。
- 后端定向 `mvnw.cmd -pl skillhub-app -am test -Dtest=SkillSuiteBundleManifestParserTest,SkillSuiteAppServiceTest,SkillSuiteBundleOperationQueryServiceTest,SkillSuiteBundleResponseMapperTest -Dsurefire.failIfNoSpecifiedTests=false`：46 通过。治理查询切片 `JpaGovernanceQueryRepositoryTest`：8 通过。
- 后端套件扩展切片 `-Dtest=*SkillSuite*Test`：domain 91 通过，app 157 通过；5 个数据库测试类受 Docker 环境阻塞，见下文。
- DSH：`bun run lint` 通过。
- 内置指南：使用 `python scripts/build-builtin-skills.py --output .trellis/coordinate-builtin-packages` 成功构建 10 个包；安装版指南与 Web 引导模板逐字节一致。默认输出目录已有旧 ZIP，因此改用本任务独立输出目录，未删除旧产物。
- `node web/scripts/analytics-manifest.mjs --write` 重新生成源位置清单，随后清单契约测试通过；`git diff --check` 通过。

## 未通过及环境阻塞

- CLI 首轮完整测试：1040 通过、9 跳过、29 失败、3 errors。旧格式 fixture 与仓库升级生成坐标的问题已修复并复测通过；认证超时复测通过。未改动的 `skill-target-lock.test.ts` 中 `simultaneous stale recovery admits exactly one owner across processes` 仍因等待子进程 acquired 文件超时失败，增加测试总超时后仍可复现。
- Web 完整测试：2182 通过、3 失败。埋点源行号变化导致的一项已通过重新生成清单修复并复测。另两项未改动测试仍未通过：`dependency-compatibility.test.mjs` 的 Windows 临时目录 glob 匹配失败；`analytics-umami-example.test.ts` 对 Compose 文件的 LF 字符串断言与当前 CRLF 工作副本不匹配。未修改这些无关文件。
- 后端完整 `mvnw.cmd -pl skillhub-app -am test` 被未改动的 `SmtpNotificationEmailSenderTest.actualSmtpMissingResponseAfterCompleteDataRemainsUnknown` 断言失败中断。后续独立运行了套件及治理切片，没有把完整后端检查标为通过。
- 套件数据库切片的 5 个测试类无法找到有效 Docker 环境，包括 `SkillSuiteBundleOperationQueryRepositoryTest`。因此 operation summary SQL 投影没有在真实 PostgreSQL 上完成本轮验证。
- DSH 缺少本地依赖：typecheck 找不到 tsc；两个组件测试无法加载 `react/jsx-runtime`。未安装依赖，未完成插件类型检查/构建/组件验收。
- 文档站 `npm --prefix docs/skillhub run build` 缺少 vitepress，未完成构建。
- 未运行浏览器或真实服务端端到端验收；CLI 集成检查使用隔离 fake registry，不能作为已部署证据。
- 当前没有可用的 OpenSpec CLI，按仓库结构直接维护需求、设计与任务文件，未声称 CLI status/apply/validate 成功。

## 契约与上线边界

完整坐标为 `@semi/slug` 或 `@semi/namespace/slug`。原生旧部门坐标拒绝，不提供别名。内部 namespace/slug、HTTP 路由、资源 ID、权限及持久化套件 ownership key 不迁移。ClawHub 的单 slug 协议仍为独立入口，原生 CLI 不再接受其部门简写作为完整坐标。

坐标调整本身改变已有字符串字段的内容和解析。后续详情页调整另增加 `namespaceDisplayName` 与 `publishedVersionCount` 响应字段，前端类型从当前测试应用的 `/v3/api-docs` 导出重新生成，未手工编辑生成类型。新旧原生 CLI 不兼容，应在发布时协调 CLI、Web、后端及使用方指南的更新；源码验证不等于线上已生效。

## 详情页补充验证

- 命名空间标签优先显示配置名称，缺失或空白时回退到 slug，坐标保持使用 slug。
- 版本标签显示当前 `PUBLISHED` 总数，数据库聚合独立于版本列表分页；不包含待审核、被拒绝和已撤下版本，字段缺失时不显示数量。
- 最终后端切片 `mvnw.cmd -pl skillhub-app -am test -Dtest=SkillQueryServiceTest,SkillControllerTest,SkillVersionDeleteFlowIntegrationTest,ReviewSkillDetailAppServiceTest -Dsurefire.failIfNoSpecifiedTests=false`：domain 64、app 27 通过。JPA/H2 验证覆盖零值、25 个版本、其他状态和 Skill 隔离、撤下后数量减少；未做 PostgreSQL 验收。
- 最终 Web 详情及埋点切片 56 通过，lint、typecheck 和生产构建通过；保留 runtime-config 与 chunk-size 构建警告。
- 浏览器与部署未验证；上述结果不替代先前记录的全量失败或环境阻塞。
