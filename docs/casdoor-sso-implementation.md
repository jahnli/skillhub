# Casdoor 单点登录与员工资料同步实现说明

本文记录 `v1-linqiang` 分支中 Casdoor 与 AI Asset 的登录/退出联动和员工资料同步。内容按当前源码和提交整理；它描述的是 AI Asset 当前实现，不代表任意 Casdoor 部署已经完成相应配置或真实账号端到端验收。

## 1. 需求与范围

本次实现围绕三个行为：

1. 用户已在同一浏览器登录 Casdoor 时，打开 AI Asset 自动尝试登录，不要求先点击登录按钮。
2. Casdoor 注销后，AI Asset 对应会话失效；用户在 AI Asset 主动退出时，也发起 Casdoor 注销。
3. Casdoor 登录时导入姓名、邮箱、头像、公司、部门、工号、岗位、手机号；首次建号导入，后续登录更新。

实现仍使用项目已有 OAuth2/OIDC 登录、身份绑定、Spring Session 和用户资料 API。它不是浏览器之间共享 Casdoor Cookie，也不将 Casdoor 的用户 ID 作为 AI Asset 内部用户 ID。

## 2. 主要代码位置

| 范围 | 文件 | 职责 |
|---|---|---|
| OAuth 注册配置 | 仓库根目录的 `.env.local.properties`（本地启动时显式加载） | Casdoor client、issuer、回调地址和 OIDC scope |
| OIDC 登录与身份 | `server/skillhub-auth/src/main/java/com/iflytek/skillhub/auth/oauth/CustomOidcUserService.java`、`OAuthLoginFlowService.java`、`OAuth2LoginSuccessHandler.java` | 读取 OIDC 声明、走现有身份绑定/开户流程、建立 AI Asset 会话并保留 ID Token |
| 自动登录前端 | `web/src/app/router.tsx`、`web/src/features/auth/casdoor-silent-login.ts`、`web/src/main.tsx` | 登录页和普通页面刷新时检查会话，匿名时通过隐藏 iframe 尝试一次 Casdoor 静默授权 |
| Casdoor 注销联动 | `server/skillhub-auth/src/main/java/com/iflytek/skillhub/auth/oauth/CasdoorSessionLogout.java`、`SecurityConfig.java` | 浏览器注销跳转、Back-Channel Logout 验证与会话撤销 |
| 员工资料持久化 | `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/user/UserAccount.java`、`EmployeeProfile.java`、`server/skillhub-app/src/main/resources/db/migration/V129__employee_profile.sql` | 增加员工字段并保存至用户表 |
| 资料 API/UI | `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/UserProfileController.java`、`web/src/pages/settings/profile.tsx` | 向当前用户返回资料并在个人资料页展示 |

主要提交：`2d26e5fb`（会话联动及字段模型）、`39023a95`（员工资料同步）、`dd218def`（静默登录及注销联动调整）。

## 3. 登录流程

### 3.1 用户打开 AI Asset

1. TanStack root `beforeLoad` 在登录页、首页和普通业务页进入前调用统一的 Casdoor 静默登录检查。
2. 前端先请求 `GET /api/v1/auth/me`。已有 AI Asset 会话的用户直接进入原页面，并清除退出抑制标记。
3. 匿名且未被显式退出抑制时，查询提供方列表，只选择 `silentSignIn=true` 的公共 Casdoor 提供方。认证失败、查询失败或没有可用提供方时继续加载普通页面。
4. 前端创建隐藏 iframe，访问 `/oauth2/authorization/{registrationId}?silent=true`。后端设置 OIDC `prompt=none` 并使用 PKCE；iframe 被 IdP `frame-ancestors`、`X-Frame-Options`、第三方 Cookie 或浏览器策略阻止时，本次静默尝试结束，不进行顶层跳转。
5. Spring Security 校验 OAuth `state`、PKCE 与 OIDC 响应后，把浏览器返回位置设为 `/auth/casdoor/silent-callback?attempt=...`。认证成功时回调页请求 `/api/v1/auth/me`。已匹配静默请求的失败回调追加 `failed=true`，直接报告失败。两种情况都只通过同源 `postMessage` 返回随机 attempt 和认证结果布尔值。
6. 父页面校验消息 origin、source 和随机 attempt，只有收到成功通知才再次请求 `/api/v1/auth/me`。成功后直接继续当前路由；`/login` 的有会话守卫会按 `returnTo` 跳转。失败不显示错误，不打开 Casdoor 顶层页面。
7. OIDC 声明仍由 `CustomOidcUserService` 交给既有 `OAuthLoginFlowService`/`IdentityBindingService`。身份绑定以提供方与 `sub` 为准；现有 `OPEN` 自动建号、待审批和拒绝策略保持不变。

组织级 OIDC/LDAP/CAS、认证和退出回调、CLI/device、密码重置、拒绝/待审批页以及静默回调自身不执行公共 Casdoor 自动探测。仅本地退出（包括未取得联合退出地址）后，`localStorage` 持续抑制自动登录，直到用户显式选择登录方式或观察到已有平台会话。

本地开发必须让浏览器、SkillHub 和 Casdoor 使用相同主机名。例如 Casdoor 的 issuer 为 `http://localhost:8000`、授权页为 `http://localhost:7001` 时，应访问 `http://localhost:3000`，不要在 SkillHub 与 Casdoor 之间混用 `localhost` 和 `127.0.0.1`。Casdoor 应用的 Redirect URI 必须精确登记 `http://localhost:3000/api/v1/auth/login/callback`。前端 CSP 的 `frame-src` 还必须允许 Casdoor 授权页 origin；否则浏览器会在发出 OAuth 请求前直接阻止隐藏 iframe。

### 3.2 登录失败反馈

主动登录失败时，登录页通过 `oauthFailure` 标识跳过自动登录，保留安全的 `returnTo` 供用户重试。平台待审批和访问受限账号仍进入各自的提示页。Casdoor 用户名冲突等本地错误由平台提供本地化说明。上游 OAuth 授权或令牌端点返回的可公开 `error_description` 直接显示为纯文本。说明缺失、超过 240 个字符或疑似包含凭据、内部诊断信息时使用通用提示。

错误说明通过限于当前部署 `/login` 路径的短时 Cookie `AI_ASSET_LOGIN_ERROR` 传递。登录页核对随机标识，读取后清除，最长保留 60 秒。重定向地址不包含错误原文。Cookie 不可用或已过期时仍显示通用提示。

静默认证失败只结束等待。若会话丢失导致 iframe 落到同源登录失败页，父页面也会取消这次尝试。等待期间显示登录状态提示，未收到结果时仍使用原有超时。

## 4. 登录退出联动

### 4.1 AI Asset 注销 Casdoor

用户菜单调用 `POST /api/v1/auth/logout?federated=true`。后端先注销 AI Asset session 并删除会话 Cookie；仅当当前认证身份来自配置的 Casdoor registration 时，才根据 OIDC provider metadata 中的 `end_session_endpoint` 生成 Casdoor 注销 URL。响应通过 `X-SkillHub-Logout-Url` 返回地址，前端再让浏览器导航到该地址。

跳转会携带可用的 `id_token_hint`（旧会话没有保留 ID Token 时使用 `client_id`），以及独立的退出回调 `post_logout_redirect_uri`（`/api/v1/auth/logout/callback`）。因此 Casdoor 应用必须允许该确切的登出后跳转 URI；AI Asset 不接受 Casdoor 任意指定的回跳地址。

取得联合退出地址时，前端用 `sessionStorage` 标记本标签页的下一次返回。Casdoor 通过退出回调返回 `/login` 时跳过一次静默探测，此后刷新可以复用其他子系统新建的 Casdoor 会话。用户在非 Casdoor 登录方式下退出，只清除 AI Asset 会话，不尝试退出 Casdoor。无联合退出地址时，用户菜单直接进入 `/login`。普通 `POST /api/v1/auth/logout` 也重定向至当前部署下的 `/login`。

### 4.2 在 Casdoor 注销 AI Asset

Casdoor 应配置 OIDC Back-Channel Logout 指向：

```text
POST /api/v1/auth/back-channel-logout
```

后端使用 Casdoor issuer 的 JWK 验证签名，并校验 issuer、audience、Logout Token 时间、`jti`、无 `nonce` 以及 Back-Channel Logout event。合法通知在 Redis 写入以 `sid` 为优先、否则以 `sub` 为键的撤销时间标记；Lua 脚本只推进时间，不允许重放旧 token 撤销更新的登录会话。

此端点只接受 `application/x-www-form-urlencoded` 中唯一的 `logout_token` 字段，并单独从 CSRF 检查中豁免，因为它是服务端到服务端的协议回调。其他请求不因此放宽 CSRF。

AI Asset 在该用户后续请求时检查其保存的 ID Token 是否早于 Redis 撤销标记；匹配时失效本地 session 并清理 Security Context。前台页面每 60 秒检查一次 `/api/v1/auth/me`，切回标签页或网络恢复也会重新检查。此前已登录的业务页收到会话失效的 401，或业务请求进入全局 401 处理时，前端跳到 `/login`，以 `returnTo` 保留站内路径、查询和片段。邀请页只保留 `/join`，认证回调和组织登录等独立流程不复制参数。

首次到达登录页跳过静默探测。其他子系统重新登录后，刷新该页即可尝试恢复原页面。匿名首次检查、网络错误或 5xx 不触发失效跳转。账号禁用时保留 `reason=accountDisabled` 并跳过静默登录。

## 5. 员工资料同步

### 5.1 数据字段与来源

资料在 AI Asset `user_account` 中保存。主要字段及映射如下。

| AI Asset 字段 | 数据库列 | 当前 Casdoor 声明读取位置 |
|---|---|---|
| 公司 `company` | `employee_company` | `affiliation` |
| 部门 `department` | `employee_department` | `properties.department` |
| 工号 `employeeNumber` | `employee_number` | `properties.job_number` |
| 岗位 `jobTitle` | `employee_job_title` | `properties.job_type` |
| 个人封面 `casdoorProfile.coverUrl` | `employee_cover_url`（V145） | `properties.coverUrl`，或 JWT-Custom 释放的 `coverUrl` |
| 探亲地 `casdoorProfile.location` | `employee_location`（V143） | `location` 或标准 OIDC `address.locality` |
| 手机号 `phone` | `employee_phone` | `phone` |
| 姓名 `displayName` | 既有显示名列 | `displayName`，为空时取 `name` |
| 邮箱 `email` | 既有邮箱列 | `email` 且 `email_verified=true` 才作为可信邮箱 |
| 头像 `avatarUrl` | 既有头像列 | `avatar`，为空时取 `avatar_url`；OIDC `picture` 会归一化为 `avatar_url` |

字段映射以 `IdentityBindingService.updateCasdoorProfile()` 实际使用的声明为准。若 Casdoor 应用释放的名称不同，需要调整 Casdoor claim/property 映射或代码映射；Scope 包含 `profile,email,phone` 并不自动保证自定义员工属性已在 UserInfo/ID Token 中释放。

标准 OIDC 模式下，SkillHub 的 Casdoor 注册需要请求 `address` scope。若应用配置了 Token Fields 白名单，需包含 `Location`。该字段只取探亲地，空值保留已同步的值。

### 5.2 首次登录与后续更新

首次通过 Casdoor 建立 AI Asset 用户和身份绑定时，初始化姓名、可信邮箱、头像及员工字段。已有身份再次登录时，`IdentityBindingService` 重新读取并保存 Casdoor 资料；并发登录发生唯一键冲突时，会重新读取获胜绑定并刷新资料。Casdoor 用户资料变更后，需要下一次成功登录才能同步到 AI Asset。

自定义员工字段采用“未提供或为空白时保留既有值、提供非空字符串时更新”的语义；当前不能通过空字符串清空已有员工字段。姓名和头像在未提供时不会被清空；邮箱未验证时不写入可信邮箱。

用户管理页面使用 `profile.coverUrl` 作为头像资料卡的背景图。Casdoor 应用需要在 UserInfo 或 ID Token 中释放个人封面地址；两者都有有效值时以 UserInfo 为准。未设置或图片加载失败时显示默认背景。

个人资料 API 通过 `casdoorProfile.location` 返回探亲地。同步到有效值后，员工可以在自己的个人资料页查看探亲地。用户管理员和超级管理员也可在用户管理的头像资料卡中查看 `profile.location`，没有值时隐藏该行。该字段由 Casdoor 维护。

## 6. 配置与部署检查

本地以 `local` profile 运行时，通过 `--spring.config.additional-location=file:../.env.local.properties` 从外部文件加载注册信息。当前注册名为 `oidc`，以下为该文件的部分键：

```properties
spring.security.oauth2.client.registration.oidc.provider=oidc
spring.security.oauth2.client.registration.oidc.scope=openid,profile,email,address
spring.security.oauth2.client.provider.oidc.issuer-uri=https://<casdoor-host>
spring.security.oauth2.client.registration.oidc.redirect-uri=http://localhost:3000/api/v1/auth/login/callback
```

`oidc` 是 Spring 注册名，用于授权入口和已有身份绑定。本部署的提供方也命名为 `oidc`，其 `issuer-uri` 指向公司 Casdoor。静默登录、联动注销和员工资料同步共用这项提供方配置。实际 redirect URI 必须与 Casdoor 应用许可列表及 Spring 当前注册配置一致，协议、主机、端口和路径均须完全匹配。本地 Casdoor 重定向列表还需登记 `http://localhost:3000/api/v1/auth/logout/callback`。切换前先登记两个新地址。

不要把 client secret 写入前端变量、提交到 Git 或粘贴到日志。部署 Casdoor scope/claim 时，需确保所需字段真的进入 OIDC UserInfo 或 ID Token；启用 Back-Channel Logout 并将 URL 配置到可由 Casdoor 服务端访问的 AI Asset 公网地址；确认 Redis 可用及 session namespace 在各实例间一致。应用/迁移部署时还需确认 `V129` 已由 Flyway 执行。

若数据库曾在 `v1-linqiang` 上执行员工资料迁移 `V127__employee_profile.sql`，其 Flyway 历史会与 `v1` 的 `V127__github_sync_ingestion_source_tag.sql` 冲突。切换到 `v1` 前，请备份并在数据库副本上核对迁移历史、验证升级方案。

### 升级到 Casdoor 用户名 ID（Flyway V135）

V132–V134 保留已发布的 Casdoor 扩展员工资料迁移。已执行这三条迁移的数据库会先校验原脚本，再执行待应用的 V135。

新注册的 Casdoor 用户以 Casdoor 用户管理页的 **名称（Name）** 为 AI Asset 用户 ID。标准 OIDC 令牌使用 `preferred_username`，原始 Casdoor 令牌使用账号 `name`。新绑定的 `login_name` 同样保存账号用户名。UserInfo 中用于展示的 `name` 只用于员工资料。已绑定账号继续用身份提供方的注册名和稳定的 `sub` 登录，Casdoor 后续改名时，已分配的 AI Asset ID 保持原值。AI Asset ID 最多为 128 个字符，并用作管理 API 的 URL 路径参数，因此百分号等无法安全用于现有路径的字符、保留账号 ID 和 `usr_<uuid>` 格式不接受为 Casdoor 用户 ID。

V135 只迁移有 Casdoor 绑定的历史 `usr_<uuid>` 用户。此分支部署历史使用了 `oidc` 和 `casdoor` 两个注册名，执行前确认这两个注册名的历史绑定都来自公司 Casdoor。迁移以 `identity_binding.login_name` 为目标 ID。旧登录在缺少 `preferred_username` 时可能回退到显示名称、邮箱或 `sub`，并且绑定保存的是创建时的值。升级前按 `provider_code + subject` 在 Casdoor 核对历史绑定，把其中与真实 **名称（Name）** 不一致的 `login_name` 修正为确认后的名称。

```sql
SELECT binding.user_id, binding.provider_code, binding.subject, binding.login_name
FROM identity_binding binding
JOIN user_account account ON account.id = binding.user_id
WHERE binding.provider_code IN ('casdoor', 'oidc')
  AND NOT account.system_account
  AND binding.user_id ~ '^usr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
ORDER BY binding.user_id, binding.provider_code, binding.subject;
```

停掉仍在写入该数据库的 AI Asset 实例并备份 PostgreSQL，再启动新版，由 Flyway 在同一个事务中迁移账号主键和登录绑定、权限、所有权、审计等引用。V135 在一条 SQL 语句里更新主键和外键引用，迁移账号需要相关表的读写权限，外键在迁移期间继续生效。发现目标 ID 已占用或映射存在歧义时，迁移回滚。上线后已有 Casdoor 浏览器会话需要重新登录，已签发的 AI Asset API Token 保留原令牌并关联到新 ID。

V136 将仍在使用的 11 个员工资料列对齐到当前实体命名，例如 `casdoor_job_level` 改为 `job_level`，`casdoor_id` 改为 `oidc_id`。迁移需要对 `user_account` 执行 `ALTER TABLE` 的权限。已手工改名的列可直接沿用。新旧列并存时补齐新列的空值，非空值冲突时回滚 V136 并报告列名。历史遗留列保留。若数据库曾执行其他内容的 V135、V136 或 V137，升级前请在备份副本上核对 Flyway 版本和校验和，单独处理迁移历史差异。

## 7. 测试与验收

本次实现增加/更新了以下测试：

- `CasdoorSessionLogoutTest`：Logout Token 校验、撤销时间及浏览器退出相关逻辑。
- `OAuth2AuthorizationRequestResolverTest`：Casdoor 静默请求、`prompt=none` 与 PKCE 行为。
- `OAuth2LoginHandlersTest`：认证成功/失败处理和会话行为。
- `IdentityBindingServiceTest`：首次绑定、已绑定用户的员工资料同步与更新行为。
- `UserProfileControllerTest`、`profile.test.ts`：资料 API 与界面字段。
- `casdoor-silent-login.test.ts`：登录页和业务页静默探测、同源回调和消息校验、失败/超时、退出抑制、单页面单次尝试。

**本地验证（2026-12-14）** 在 Edge 中使用已有的本地 Casdoor 会话刷新 `/login`。首次 `/api/v1/auth/me` 返回 401，约 10 秒后授权回调返回 302，后续 `/api/v1/auth/me` 返回 200，页面自动进入已登录首页。前端等待其他标签页的锁最多 8 秒，创建 iframe 后另计 20 秒，避免授权回调尚未完成时提前关闭 iframe。

本次验证未覆盖生产配置、真实跨系统注销后重新登录的完整流程、首次建号或员工属性映射。

建议部署验收按以下顺序逐项确认：

1. 用已登录 Casdoor 的浏览器新开标签页直接访问 AI Asset 根页面，确认最终用户资料 API 返回本人，而不是只检查首页加载成功。
2. 在 AI Asset 退出，确认浏览器被引导到 Casdoor 的 end-session endpoint，通过退出回调返回 AI Asset 登录页，再访问其他 Casdoor 应用验证 SSO 会话状态。
3. 另一个浏览器会话登录 AI Asset 后，在 Casdoor 执行全局退出；确认 Casdoor 日志中 Back-Channel Logout 成功，再请求 AI Asset 受保护 API，预期失去认证。
4. 修改 Casdoor 员工属性后重新登录，确认资料 API/个人资料页显示新值；另确认 Casdoor 未释放或释放空值时 AI Asset 保留旧字段值。
5. 在业务页打开带查询和片段的地址，从 Gateway 或 Casdoor 退出。确认 AI Asset 进入登录页且保留原业务地址。在同一浏览器重新登录 Gateway，刷新该登录页并确认恢复原页面。另行刷新 `/login`、首页和公开业务深链，确认 `/api/v1/auth/me` 返回本人且不发生顶层 Casdoor 跳转。没有可复用的 Casdoor 会话、iframe 被阻止或匿名打开公开详情页时，确认页面仍可浏览和手动登录。

真实账号测试时不要记录授权码、state、Cookie、ID Token 或 client secret；只记录 URL scheme/path、参数是否存在、响应状态及脱敏用户结果。

## 8. 实现边界与后续建议

- 免输凭据登录依赖浏览器能访问 Casdoor、Casdoor 允许被隐藏 iframe 加载，并且浏览器允许 iframe 使用现有 Casdoor 会话。任何一项不满足时，自动登录失败但普通登录仍可用。
- Casdoor 退出联动依赖 Back-Channel Logout 的服务端配置与网络可达；前端轮询不是 Casdoor 全局注销的替代品。
- AI Asset 主动注销是否能清除 Casdoor 全局会话，取决于 Casdoor 发布 `end_session_endpoint`、接受 `id_token_hint`/`client_id` 并允许回跳 URI。
- 员工字段 claim 名称须与实际 Casdoor 应用配置核对，特别是公司 `affiliation`、工号 `properties.job_number`、岗位 `properties.job_type`。
- 下一步优先补齐一套使用专用 Casdoor 测试账号和隔离 AI Asset 环境的真实 E2E/Smoke，把两个方向的注销、静默成功/失败、员工字段更新和数据库最终状态作为验收断言。
