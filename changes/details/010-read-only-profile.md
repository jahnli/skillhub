# 个人资料仅支持查看

日期：2026-12-01

## 个人设置

`/settings/profile` 以只读方式展示当前用户的头像、用户 ID、昵称、邮箱及已提供的公司、部门、工号、岗位和手机号。部门优先显示 Casdoor 提供的完整路径，多条路径去重并分行展示；无法提取路径时沿用资料中的部门文本。移除编辑、保存、取消和该页的密码重置入口，相关翻译与操作埋点同步清理。历史昵称变更的待审核或拒绝提示继续显示。

Casdoor 扩展资料按需展示职级、入职日期、岗位说明、外部用户 ID、Open ID、个人简介、性别、生日、民族及 Casdoor 标识符。登录同步与资料接口均限定扩展字段范围。即使旧响应包含 Casdoor 用户名、姓氏、名字、群组、教育、语言、标题、主页、封面、注册应用、注册类型、注册来源、用户类型或标签，页面也会忽略这些字段。

## 接口与兼容

保留需登录的 `GET /api/v1/user/profile`，继续返回个人资料及最近的待审或被拒绝的资料变更记录。待审昵称和头像仍沿用原有本人预览规则。兼容字段 `fieldPolicies` 保留，各字段的 `editable`、`requiresReview` 均返回 `false`。

移除 `PATCH /api/v1/user/profile`。已认证且携带有效 CSRF 的请求返回 `405 Method Not Allowed`，不更新资料、不刷新会话，也不创建审核记录；匿名请求仍受认证保护。对应更新请求、响应 DTO、前端客户端方法和生成的 OpenAPI 更新契约移除，旧客户端须停止调用该接口。

历史资料审核记录和审计日志保留。安全设置中的密码修改及管理员发起的密码重置仍按各自独立流程执行，见[密码重置说明](006-admin-assisted-password-reset.md)。

## 主要相关文件

- `server/skillhub-auth/src/main/java/com/iflytek/skillhub/auth/oauth/CasdoorProfileClaims.java`、`server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/user/CasdoorEmployeeProfile.java`：Casdoor 登录同步、员工扩展资料的持久化映射与返回字段。
- `web/src/pages/settings/profile.tsx`、`web/src/pages/settings/profile.test.ts`、`web/e2e/settings-pages.spec.ts`：只读页面及相关断言。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/UserProfileController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/UserProfileResponse.java`：保留查询与历史审核提示，返回只读字段策略。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/UpdateProfileRequest.java`、`UpdateProfileResponse.java`、`ProfileUpdateStatus.java`：移除的更新契约文件。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/UserProfileControllerTest.java`、`UserProfileControllerUnitTest.java`：接口移除、认证保护、无写入副作用及查询兼容断言。
- `web/src/api/client.ts`、`web/src/api/generated/schema.d.ts`、`docs/06-api-design.md`：客户端与接口说明。
- `web/src/i18n/locales/{zh,en,ko,ru}.json`、`docs/frontend-analytics-manifest.json`：只读文案和操作埋点清理。
