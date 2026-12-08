# AI Asset — 智能体入口

AI Asset 包含 Java 后端、React Web 界面、CLI 和安全扫描集成。
环境搭建请阅读 [README](./README.md)，参与贡献请阅读 [CONTRIBUTING](./CONTRIBUTING.md)。

## 修改代码前必读

1. 从 [.trellis/spec/index.md](./.trellis/spec/index.md) 开始。
2. 仅阅读适用领域的索引，以及本次改动涉及的专题文档。
3. 实现和评审使用相同的适用契约。
4. 在将文档描述视为已实现行为之前，先阅读实际源码、schema 和脚本。
   报告冲突和已知偏差，不要默默重新定义业务规则。

| 改动 | 入口 |
|---|---|
| 前端界面、状态、请求、类型 | [前端](./.trellis/spec/frontend/index.md) |
| 后端模块、API、持久化、扫描 | [后端](./.trellis/spec/backend/index.md) |
| 配置、容器、发布、迁移 | [部署](./.trellis/spec/deployment/index.md) |
| CLI | [CLI](./.trellis/spec/cli/index.md) |
| 开发、PR、收尾 | [工作流](./.trellis/spec/workflow/index.md) |
| 复用或跨层决策 | [思考指南](./.trellis/spec/guides/index.md) |

## 项目核心规则

- 注册中心是核心产品；CLI 和智能体集成是入口。
- 保持 SKILL.md 包兼容性，以及现有命名空间和 CLI 契约。
- 搜索和对象存储必须通过可替换的接口访问。
- 身份认证必须保持可扩展性，不能局限于单一身份提供方。
- 修改发布、下载、删除或授权行为时，必须检查所需的审计记录是否保留。

## 后端要点

- 控制器负责传输层处理和可信身份提取；应用服务编排用例；领域服务负责业务规则。
- 复杂联表查询和面向展示的投影放在 app 查询仓储中。
  领域服务返回领域对象，不返回 app DTO。
- 领域仓储接口放在 domain，持久化适配器放在 infra。
  不得引入违反模块边界的新依赖。
- 现有 domain 对 storage 的依赖是已知偏差，不能作为继续添加跨模块依赖的先例。
- 用户身份在认证、API 和持久化中统一使用 String。
  这不意味着所有资源 ID 都使用 String。
- 使用现有的本地化领域异常和请求追踪机制。
- 使用现有的安全哈希机制存储 API 令牌，严禁明文存储。

## 前端要点

- 服务端状态使用 TanStack Query，界面状态使用 Zustand 或本地状态。
  不得引入基于 useEffect 的 API 数据获取。
- 复用现有共享 UI 组件、变体和 cn() 工具函数。
- 使用生成的 API 类型；不要手动编辑生成的 schema 文件。
- 面向用户的文案放在翻译资源中。
- 错误使用 console.error，弃用警告使用 console.warn；
  避免在生产环境使用 console.log 调试，严禁记录凭据。

## 重点检查

- API 契约变更必须检查生成类型和受影响的消费方。
- 生命周期变更必须对照文档和源码；报告不一致之处，不要默默修改业务规则。
- 搜索相关改动：阅读 docs/04-search-architecture.md。
- 业务流程改动：阅读 docs/05-business-flows.md。

## 按工作规模选择方式

- 小改动：阅读相关规则，直接修改；无需任务记录。
- 多步骤工作：使用任务记录保存需求、上下文和进度；尊重用户已有的不创建任务记录的选择。
- 大型需求或架构调整：OpenSpec 负责正式需求和设计，Trellis 组织执行与接续。
- 需要在会话入口可见的关键规则可在此重复。
  详细契约保留在相关规范和权威文档中。
  修改重复规则时，检查两处是否一致。
- 每个 worktree 独立管理任务记录。已跟踪的规范以当前检出分支为准；
  本地模板更新必须显式进行，不得默默覆盖已跟踪的规范。

## 工具与交付

使用现有 Makefile 和包管理工具。不要手动编辑生成的 OpenAPI 类型。
执行前先阅读命令：staging 和 schema 漂移检查可能启动或停止服务。
保留无关改动；未经授权，不得提交、推送、发布、部署或移除 worktree。
不得提交或记录凭据；不得为通过验证而重置数据。

## 来源与维护

- 工程约定：[.trellis/spec/](./.trellis/spec/index.md)。
- 架构、业务语义和运维：[docs/](./docs/)，包括[生命周期](./docs/14-skill-lifecycle.md)。
- 正式变更：[OpenSpec 工作流](./.trellis/spec/workflow/openspec.md)。
- 版本、命令和当前行为：依赖清单、Makefile、schema 和源码。
- Trellis 相关内容仅 `.trellis/spec/` 通过 Git 共享；任务、运行状态和个人 Trellis 工具保留在本地。
- 执行类 Skill 可以辅助运行工作流，但不应维护另一套项目约定。
- 获准清理后，先保留并核验现有任务记录；参见[归档要求](./.trellis/spec/workflow/task-archive.md)。
