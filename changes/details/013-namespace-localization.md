# 命名空间显示、本地化与公共空间排序

日期：2026-12-05

## 全局空间显示

「我的命名空间」列表及空间详情共享标题组件根据 `GLOBAL` 命名空间类型识别内置空间，并通过翻译资源显示名称和说明。中文、英文、韩文和俄文的内置空间名称及类型标签统一显示为「Semi」，管理页的全局类型标签也使用该拼写；中文说明为「平台级公共命名空间」，其他语言使用各自的翻译。详情头像的替代文字与显示名称一致。

发布页的命名空间下拉框复用内置空间名称，显示为 `Semi (@semi)`。提交仍使用小写标识 `semi`，团队命名空间继续展示用户自定义的名称和说明。迁移与旧坐标兼容限制见[内置命名空间迁移](016-builtin-namespace-semi.md)。

## Skill 详情的命名空间标签

Skill 详情顶部标签及右侧「命名空间」优先显示服务端配置的 `namespaceDisplayName`，例如 `EED` 或「研发部」；缺失或去除首尾空白后为空时回退到命名空间标识 `eed`。显示名称不参与坐标、请求路径或资源身份计算，安装坐标仍为 `@semi/eed/git-commit-push`。

显示名称随已经通过访问检查的 Skill 详情返回，不额外调用只对成员开放的命名空间管理详情接口，因此有权查看 Skill 的非成员也可取得该名称。审核详情复用的响应同样携带显示名称。此处显示配置值，不将任意标识强制大写，也不套用空间管理页的内置名称翻译。

## 公共空间优先排序

「我的命名空间」将当前用户所属的 `GLOBAL` 公共空间固定为列表第一项，其余团队空间继续按 slug 升序排列。传统完整列表和分页接口使用同一优先规则；分页查询在数据库中按 `type`、`slug` 升序排序，再截取页面，避免公共空间被排到后续页。

前端对返回项稳定置顶公共空间，不修改接口原数组或团队顺序。分页接口返回 404 时，沿用原有完整列表回退，并在客户端先排序再切页；401、500 等其他失败不会触发该回退。仅升级前端、仍使用旧分页后端时，只能保证公共空间在所在页内置顶，跨页顺序须配套升级后端。

排序不扩大成员范围，不为没有成员关系的管理员自动加入公共空间，也不改变团队自定义内容、分页总数、空间标识或 `@semi/<slug>` 安装坐标。

## 中文角色与提示

中文翻译资源中的共享角色标签将 `OWNER`、`ADMIN`、`MEMBER` 分别显示为「所有者」「管理员」「成员」，供空间列表、成员管理等使用该翻译键的入口展示。创建空间、确认接受邀请及普通成员只读提示中的对应角色名称也使用中文。

接口角色枚举及 CSV 导入所需的 `MEMBER`、`ADMIN` 值保持不变。

## 主要相关文件

- `web/src/pages/dashboard/my-namespaces.tsx`：列表中全局空间名称和说明的本地化显示。
- `web/src/features/namespace/namespace-header.tsx`：空间详情标题、说明和头像替代文字。
- `web/src/pages/dashboard/publish.tsx`、`web/src/pages/dashboard/publish-display-name.test.tsx`：发布页显示 `Semi (@semi)`，提交值使用命名空间标识。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/NamespacePortalQueryAppService.java`：当前成员范围内的公共空间优先排序及数据库分页。
- `web/src/shared/hooks/use-namespace-queries.ts`：公共空间稳定置顶及旧接口分页回退。
- `web/src/i18n/locales/zh.json`：全局空间文案、中文角色标签及相关提示。
- `web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：全局空间名称与说明的对应翻译。
- `web/src/pages/dashboard/my-namespaces.test.ts`、`web/src/features/namespace/namespace-header.test.ts`：全局空间本地化、角色显示及团队自定义内容保留的回归断言。
- `web/src/shared/hooks/use-my-namespaces-order.test.tsx`、`web/src/shared/hooks/use-namespace-queries.test.ts`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/service/NamespacePortalQueryAppServiceTest.java`：公共项优先、团队顺序、分页与回退边界。
- `docs/frontend-analytics-manifest.json`：同步详情标题组件中既有编辑入口的源码行号。
- `web/src/pages/skill-detail.tsx`、`web/src/pages/skill-detail.test.tsx`：详情两处标签、显示名称回退及坐标保持的断言。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/service/SkillQueryService.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/portal/SkillController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/SkillDetailResponse.java`：复用已解析的命名空间返回显示名称。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/ReviewSkillDetailAppService.java`、`web/src/api/generated/schema.d.ts`、`web/src/api/types.ts`：审核响应与生成的 API 消费类型。
