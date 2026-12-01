# 个人资料仅支持查看

日期：2026-11-29

## 个人设置

`/settings/profile` 仅展示当前用户的头像、用户 ID、昵称、邮箱及已提供的公司、部门、工号、岗位和手机号。移除编辑、保存、取消和该页的密码重置入口，相关翻译与操作埋点同步清理。历史昵称变更的待审核或拒绝提示继续显示。

## 接口与兼容

保留需登录的 `GET /api/v1/user/profile`，继续返回个人资料及最近的待审或被拒绝的资料变更记录。待审昵称和头像仍沿用原有本人预览规则。兼容字段 `fieldPolicies` 保留，各字段的 `editable`、`requiresReview` 均返回 `false`。

移除 `PATCH /api/v1/user/profile`。已认证且携带有效 CSRF 的请求返回 `405 Method Not Allowed`，不更新资料、不刷新会话，也不创建审核记录；匿名请求仍受认证保护。对应更新请求、响应 DTO、前端客户端方法和生成的 OpenAPI 更新契约移除，旧客户端须停止调用该接口。

历史资料审核记录和审计日志保留。安全设置中的密码修改及管理员发起的密码重置仍按各自独立流程执行，见[密码重置说明](006-admin-assisted-password-reset.md)。

## 主要相关文件

- `web/src/pages/settings/profile.tsx`、`web/src/pages/settings/profile.test.ts`、`web/e2e/settings-pages.spec.ts`：只读页面及相关断言。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/UserProfileController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/UserProfileResponse.java`：保留查询与历史审核提示，返回只读字段策略。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/UpdateProfileRequest.java`、`UpdateProfileResponse.java`、`ProfileUpdateStatus.java`：移除的更新契约文件。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/UserProfileControllerTest.java`、`UserProfileControllerUnitTest.java`：接口移除、认证保护、无写入副作用及查询兼容断言。
- `web/src/api/client.ts`、`web/src/api/generated/schema.d.ts`、`docs/06-api-design.md`：客户端与接口说明。
- `web/src/i18n/locales/{zh,en,ko,ru}.json`、`docs/frontend-analytics-manifest.json`：只读文案和操作埋点清理。
