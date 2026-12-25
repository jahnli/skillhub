# OAuth 登录失败反馈与 Casdoor 静默登录

日期：2026-12-24

## 主动登录

平台待审批和访问受限账号仍进入对应提示页。其他 OAuth 登录失败时，浏览器返回 `/login`。登录页识别 `oauthFailure` 后跳过自动登录，保留安全的站内 `returnTo`，供用户手动重试。

Casdoor 用户名已占用、属于保留名称或无效，以及 OIDC 缺少用户标识时，平台提供中、英、韩、俄四种语言的说明。身份提供方在授权或令牌端点返回的 `error_description` 通过检查后按原文显示为纯文本。说明缺失、超过 240 个字符或疑似包含凭据、内部诊断信息时，页面提示重试或联系管理员。

重定向地址不含错误原文。服务端通过当前部署 `/login` 路径下的 `AI_ASSET_LOGIN_ERROR` Cookie 传递说明，有效期 60 秒。登录页核对随机标识，读取后清除。Cookie 不可用、已过期或标识不匹配时显示通用提示。

## 静默登录

等待 Casdoor 验证时，页面显示「正在验证登录状态…」。匹配静默请求的失败回调携带 `failed=true`，回调页直接报告失败，父页面结束等待，不再请求 `/api/v1/auth/me`，也不显示错误或跳转到 Casdoor。会话丢失导致 iframe 返回同源登录失败页时也结束等待。未收到结果时沿用原有超时。

## 主要相关文件

- `server/skillhub-auth` 中的 `IdentityBindingService`、`CustomOidcUserService` 和 `LocalizedOAuthLoginException` 标识可本地化的登录错误，`OAuth2LoginFailureHandler` 和 `OAuthLoginFlowService` 处理错误说明与跳转。
- `web/src/app/router.tsx`、`web/src/pages/login.tsx`、`web/src/features/auth/oauth-login-failure.ts` 和 `web/src/features/auth/casdoor-silent-login.ts` 处理状态提示、错误读取与静默回调。
- `server/skillhub-app/src/main/resources/messages*.properties` 和 `web/src/i18n/locales/*.json` 分别提供平台错误说明与页面提示。
- [Casdoor 单点登录实现说明](../../docs/casdoor-sso-implementation.md) 记录回调流程与失败处理规则。
