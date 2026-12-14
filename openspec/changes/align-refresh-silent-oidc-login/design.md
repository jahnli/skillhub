# 公共 Casdoor 刷新静默登录设计

## Context

当前 `web/src/bootstrap.ts` 在 React 挂载前调用 `getCasdoorSignInUrl()`，首页使用普通顶层授权、业务页使用 `silent=true`，并显式跳过 `/login`。这导致登录页无法复用已有 Casdoor 会话，主页面刷新也会发生可见跳转。new-api 的参考实现把静默认证放进隐藏 iframe，通过同源回调页把结果通知父页面，并且失败后不自动顶层跳转。

## Goals / Non-Goals

- 目标：`/login`、首页和普通业务页刷新时统一尝试一次隐藏 iframe 静默登录。
- 目标：保留现有准入、`ALLOW` 自动建号、`PENDING_APPROVAL` 创建待审用户和 `DENY` 不建号行为。
- 目标：静默失败、超时、iframe 阻止、第三方 Cookie 阻止均静默结束，不自动顶层跳转。
- 非目标：修改 Spring Security OIDC 协议、身份绑定、准入规则或组织级企业登录。
- 非目标：在静默失败后自动打开 Casdoor 登录页；用户必须显式点击登录方式。
- 非目标：跨 iframe 传递授权码、token 或用户敏感资料。

## Decisions

### 1. 隐藏 iframe 与同源回调页

静默流程由父页面生成随机 attempt，请求 `/api/v1/auth/providers?returnTo=/auth/casdoor/silent-callback?attempt=...`，选择 `silentSignIn=true` 的公共 Casdoor Provider，并创建隐藏 iframe 访问 OAuth 授权入口，附加 `silent=true`。后端继续使用 Spring Security 将回调写入 HttpOnly Spring Session。

iframe 内加载 `/auth/casdoor/silent-callback?attempt=...`。该页面调用 `/api/v1/auth/me`，只向同源父页面发送 `{type, attempt, authenticated}` 消息并清理 URL。父页面校验消息来源、origin 和 attempt 后再次调用 `/api/v1/auth/me`，成功才继续应用启动。

### 2. 统一入口与路由边界

自动探测放在 TanStack root `beforeLoad`，因此登录页、首页和普通业务页共用同一逻辑。以下路径不探测：认证/退出回调、组织级企业登录和确认、`/access-denied`、`/pending-approval`、CLI/device、密码重置、静默回调自身，以及带组织参数或企业登录状态的登录页。

已有本地 SkillHub 会话优先，不创建 iframe。每个页面文档最多尝试一次；使用 Web Locks（浏览器支持时）避免多个标签页同时探测，获得锁后先复查 `/api/v1/auth/me`。等待锁最多 8 秒，创建 iframe 时单独开始 20 秒授权计时，收到成功回调后父页面另用 5 秒确认会话。

### 3. 失败与退出行为

静默失败只结束当前尝试，不显示错误、不自动顶层跳转，也不阻止普通登录。仅本地退出或未取得联合退出地址时，保留 localStorage 抑制标记，直到显式选择登录或观察到已有会话。联合退出跳转使用 sessionStorage 一次性标记，只跳过返回文档的静默探测，刷新可重新尝试。

已登录会话的 `/auth/me` 轮询或业务请求确认 401 时，转到带安全站内 `returnTo` 的登录页，首次到达不探测，刷新可恢复原业务路径、查询和片段。匿名首次检查、手动更新缓存和网络故障不触发会话失效跳转。禁用账号、认证回调和组织登录保留各自处理。

旧的 `getCasdoorSignInUrl()`、`skillhubSsoChecked` 顶层跳转返回标记和 `signedOut=1` 页面标记移除。用户菜单无联合退出地址时直接进入 `/login`。联合退出仍先访问 Casdoor，由 `/api/v1/auth/logout/callback` 重定向到 `/login`。普通退出也重定向到 `/login`，所有路径保留部署前缀。

### 4. 自动建号

静默认证继续复用 `OAuthLoginFlowService` 和 `IdentityBindingService`。准入为 `ALLOW` 时首次 Casdoor 用户仍自动建号；`PENDING_APPROVAL` 仍只创建待审用户；`DENY` 仍不建号。iframe 不是新的身份决策路径。

## Risks / Trade-offs

- IdP 可能禁止 iframe 或浏览器阻止第三方 Cookie；此时静默登录失败是预期行为，普通登录仍可用。
- `/login` 和公共页面刷新最多等待一次探测超时后才渲染或显示登录页。
- Web Locks、iframe 消息和 sessionStorage/localStorage 在隐私模式下可能不可用；失败必须回退而不阻断页面。
- 静默自动建号保留现有产品策略，匿名页面在已有 IdP 会话时可能创建账号；该行为已由用户确认保留。
