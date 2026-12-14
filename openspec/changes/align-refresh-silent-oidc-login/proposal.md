## Why

SkillHub 当前只在部分非登录页面通过顶层跳转尝试 Casdoor 会话复用。用户在其他子系统已登录 Casdoor 后刷新 `/login` 不会自动恢复，且主页面刷新会经历可见的整页往返。产品要求与 new-api 的刷新自动登录效果对齐：登录页和普通业务页都应先尝试隐藏 iframe 静默登录。

## What Changes

- 用统一的隐藏 iframe 静默探测替换现有顶层 Casdoor 自动跳转和 `/login` 排除。
- `/login`、首页和普通业务页刷新时均先检查 SkillHub 会话；匿名时尝试一次 Casdoor `prompt=none`。
- 静默成功后就地建立/恢复登录，不整页跳转；失败、超时、iframe 被阻止时结束本次尝试，不自动顶层跳转。
- 保留现有准入、待审批、拒绝和自动建号策略。
- 主动退出后统一进入 `/login`，仅本地退出持续抑制静默登录。联合退出或其他子系统注销导致当前会话失效时，只跳过返回页首次探测。会话失效转到登录页时保留原业务地址，刷新后可用新 Casdoor 会话恢复。
- 组织级 OIDC、LDAP、CAS、CLI/device、认证回调和异常页不参与公共 Casdoor 自动探测。

## Capabilities

### New Capabilities

- `public-casdoor-refresh-login`: 公共 Casdoor Provider 在登录页和业务页刷新时的隐藏 iframe 会话恢复、失败回退、退出抑制和路由边界。

### Modified Capabilities

无既有 OpenSpec capability 需要修改；公共 OAuth 的准入和身份关联规则保持不变。

## Impact

- 影响 Web 启动、路由初始化、登录页、公共 OAuth 按钮、退出偏好和 Casdoor 回调。
- 复用 Spring Security 的 `/oauth2/authorization/{registrationId}`、`silent=true`、PKCE、回调、Session 和 `/api/v1/auth/me`。
- 不改数据库、准入策略、自动建号规则或生成 API 类型。
- iframe 可用性受 IdP `frame-ancestors` / `X-Frame-Options`、浏览器第三方 Cookie 和 Cookie SameSite 配置影响；这些失败必须安全回退到普通登录。
