# 只读个人资料、3D 工牌与活动统计

日期：2026-12-09

## 桌面侧栏的本人资料卡

控制台和账号设置的桌面侧栏常驻显示本人头像、姓名和用户 ID。悬停或用键盘聚焦头像可查看邮箱、平台角色及已提供的任职和个人资料，包括岗位说明、生日、民族、探亲地和个人封面。按 Escape 可关闭预览。

侧栏先使用当前会话信息，打开预览时如缺少详情才请求本人资料。个人设置页与侧栏按用户 ID 共用查询缓存；清理会话时一并清除本人资料缓存。

## 个人设置

`/settings/profile` 以只读方式展示当前用户的头像、用户 ID、昵称和简介，下方集中展示已提供的公司、部门、岗位、工号、职级、入职日期、账号邮箱和手机号。空白字段隐藏；资料查询显示加载、失败及无详情状态。部门优先显示 Casdoor 提供的完整路径，多条路径去重并分行展示；无法提取路径时沿用资料中的部门文本。显示名称依次回退到非空的资料昵称、会话昵称和用户 ID，邮箱优先使用账号资料，再回退到会话邮箱。

页面不提供编辑、保存、取消或密码重置入口，相关翻译与操作埋点同步清理。历史昵称变更的待审核或拒绝提示继续显示。登录同步与资料接口仍限定 Casdoor 扩展字段范围；个人页面只消费上述展示字段，不再逐项展示岗位说明、外部用户 ID、Open ID、性别、生日、民族或 Casdoor 标识符，也不展示旧响应中的用户名、群组、教育、语言及注册来源等字段。这是页面展示边界，不删除服务端已保存的扩展资料。

## 工牌与活动入口

头像区域使用 `@semi-intl/avatar` 的 `AvatarCard3D`，按需加载本地 Three.js 挂绳渲染器。工牌进场摆动，可拖拽后松手回摆，短按可翻转；启用减少动态效果的系统偏好时，渲染器停用进场摆动和微风效果。工牌沿用姓名、用户 ID、头像和岗位信息，拖拽与翻转不修改资料。

我的 Skill、收藏和订阅分别链接 `/dashboard/skills`、`/dashboard/stars`、`/dashboard/subscriptions`。数量取现有分页接口的 `total`，仅请求各列表第一页一条记录，不以当前页条数估算；按界面语言格式化数字，零值显示 `0`，尚未取得总数时显示 `—`。

## 接口与兼容

保留需登录的 `GET /api/v1/user/profile`，继续返回个人资料及最近的待审或被拒绝的资料变更记录。待审昵称和头像仍沿用原有本人预览规则。兼容字段 `fieldPolicies` 保留，各字段的 `editable`、`requiresReview` 均返回 `false`。

移除 `PATCH /api/v1/user/profile`。已认证且携带有效 CSRF 的请求返回 `405 Method Not Allowed`，不更新资料、不刷新会话，也不创建审核记录；匿名请求仍受认证保护。对应更新请求、响应 DTO、前端客户端方法和生成的 OpenAPI 更新契约移除，旧客户端须停止调用该接口。

历史资料审核记录和审计日志保留。安全设置中的密码修改及管理员发起的密码重置仍按各自独立流程执行，见[密码重置说明](006-admin-assisted-password-reset.md)。

## 主要相关文件

- `web/src/pages/dashboard.tsx`、`web/src/features/auth/self-profile.ts`、`web/src/features/notification/notification-session.ts` 负责侧栏预览、本人资料映射与会话缓存清理。`web/e2e/dashboard-shell.spec.ts` 覆盖侧栏按需加载与键盘预览。

- `server/skillhub-auth/src/main/java/com/iflytek/skillhub/auth/oauth/CasdoorProfileClaims.java`、`server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/user/CasdoorEmployeeProfile.java`：Casdoor 登录同步、员工扩展资料的持久化映射与返回字段。
- `web/src/pages/settings/profile.tsx`、`web/src/pages/settings/profile.test.ts`、`web/e2e/settings-pages.spec.ts`：只读页面及相关断言。
- `web/src/pages/settings/profile-lanyard/Lanyard.tsx`、`web/src/pages/settings/profile-lanyard/profile-lanyard.css`、`web/src/pages/settings/profile-lanyard/Lanyard.LICENSE`：工牌渲染、拖拽及翻转、动效偏好与来源许可。
- `web/src/shared/hooks/use-user-queries.ts`：活动总数复用的个人 Skill、收藏和订阅分页查询。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/UserProfileController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/UserProfileResponse.java`：保留查询与历史审核提示，返回只读字段策略。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/UpdateProfileRequest.java`、`UpdateProfileResponse.java`、`ProfileUpdateStatus.java`：移除的更新契约文件。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/UserProfileControllerTest.java`、`UserProfileControllerUnitTest.java`：接口移除、认证保护、无写入副作用及查询兼容断言。
- `web/src/api/client.ts`、`web/src/api/generated/schema.d.ts`、`docs/06-api-design.md`：客户端与接口说明。
- `web/src/i18n/locales/{zh,en,ko,ru}.json`、`docs/frontend-analytics-manifest.json`：只读文案和操作埋点清理。
