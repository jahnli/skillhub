# 用户管理、空间成员列表与员工资料卡

日期：2026-12-11

## 列表与操作

在 `/admin/users`，管理员可以查看用户 ID、部门、职级、入职日期及账号时间。桌面端横向滚动时固定用户列，小屏按用户分块显示。待审核账号直接显示批准按钮，其他账号直接显示角色编辑按钮。管理员可从行内菜单发起密码重置、启用或停用账号。

桌面表格保留六列，用户列宽 17rem，任职概览占表宽的 26%，较长的部门名称可换行。小屏用户块在身份信息下方并排展示角色和状态，随后展示任职概览和时间。桌面与小屏均移除独立邮箱栏，管理员可在资料卡查看邮箱，也可按邮箱搜索用户。

时间列依次展示「最近登录」和「创建时间」，按浏览器本地时区以 `YYYY-MM-DD HH:mm:ss` 显示。「最近登录」取自账号更新时间 `updatedAt`，无法据此确认用户实际登录的时刻。「创建时间」取自 `createdAt`。聚焦时间图标可查看字段提示，按 Escape 关闭。入职日期也提供字段提示。

角色标签配有图标，未知角色显示原始代码和盾牌图标。

## 空间成员列表

空间成员页与用户管理页共用头像和资料卡。桌面横向滚动时固定用户列，邮箱在资料卡中查看。列表角色列显示成员在该空间的角色，卡片徽标显示成员的平台角色。

团队空间要求查看者是本空间成员，其他类型空间要求用户管理员或超级管理员权限。成员接口随当前页返回已关联账号的 `card`，包含封面、公司、部门路径及任职资料。服务端按查看者的平台角色筛选字段：探亲地仅向用户管理员和超级管理员提供，手机号、生日和民族仅向超级管理员提供。前端按查看者 ID 和平台角色区分成员分页缓存。

关联账号缺失时，接口保留成员记录并省略 `card`，页面使用成员 ID 作为名称。

## 用户管理搜索与分页

关键词匹配用户 ID、用户名或邮箱。输入后停顿 500 毫秒即执行搜索，按回车可立即查询。关键词、账号状态与平台角色可组合筛选，修改任一条件会回到第一页。「重置筛选」清空全部条件。每页显示 20 人，按注册时间从新到旧排序，同一注册时间按用户 ID 升序排列。结果减少导致当前页越界时自动返回最后一个有效页。

`GET /api/v1/admin/users` 接受可选的 `role` 参数。省略或传入空白值时查询全部角色。筛选 `USER` 时包含显式绑定普通用户角色的账号和未绑定任何角色的账号。多角色账号只要具有所选角色即可匹配，同一账号只计一次。服务端先应用全部筛选条件，再统计总人数和分页。

## 资料与权限

用户列的头像、姓名、用户 ID 与资料卡统一使用 `@semi-intl/avatar`。鼠标悬停或键盘聚焦头像可预览资料，按 Escape 可关闭。桌面采用组件默认位置，小屏在头像下方展示。头像缺失或加载失败时显示用户名首字。

资料卡直接使用列表随附的数据。展示字段、顺序、角色图标和多语言标签由共享组件负责，应用仅映射服务端数据；当前依赖为 `@semi-intl/avatar` 0.5.2，不再保留本地头像库补丁或自定义详情布局。空字段隐藏，部门优先分行显示去重后的完整路径，缺少路径时显示部门文本；工号保持字符串，保留前导零。

资料卡将 `USER`、`SKILL_ADMIN`、`USER_ADMIN`、`AUDITOR`、`SUPER_ADMIN` 映射为共享组件的普通用户、审核员、用户管理员、审计员及超级管理员标识，未知角色不生成资料卡徽标。列表的独立角色标签仍保留未知代码回退。

用户管理员（`USER_ADMIN`）和超级管理员（`SUPER_ADMIN`）可查看公司、任职信息、工号、邮箱、简介和性别。手机号、生日和民族仅向超级管理员提供。用户列表和单独的 `GET /api/v1/admin/users/{userId}/profile` 查询均由服务端按查看者角色筛选字段。

这两类管理员也可在资料卡查看个人封面和探亲地。资料卡用 `profile.coverUrl` 设置背景，地址缺失或图片加载失败时显示默认背景。`profile.location` 有值时显示探亲地，空值时隐藏该行。

Flyway V145 在 `user_account` 新增可空的 `employee_cover_url`。Casdoor 登录同步封面时优先采用 UserInfo 中的有效地址，其次采用 ID Token。同一来源内先取顶层 `coverUrl`，再取 `properties.coverUrl`。探亲地沿用已有的 `employee_location` 字段。

## 主要相关文件

- [Casdoor SSO 字段映射](../../docs/casdoor-sso-implementation.md)和 [V145 迁移](../../server/skillhub-app/src/main/resources/db/migration/V145__add_employee_cover_url.sql)记录封面来源和存储字段。

- `web/src/pages/admin/users.tsx`、`web/src/features/admin/admin-user-row.tsx` 负责列表查询、分页和行内操作。
- `web/src/shared/components/user-identity.tsx` 和 `web/src/shared/lib/user-identity-profile.ts` 负责两页共用的头像交互与资料映射。
- `web/src/pages/dashboard/namespace-members.tsx` 和 `web/src/shared/hooks/use-namespace-queries.ts` 负责空间成员列表展示与分页缓存。成员资料接口见 [API 设计](../../docs/06-api-design.md)。
- `web/src/shared/lib/avatar-profile.ts` 负责管理端与上传者资料卡共用的角色映射；`web/package.json`、`web/pnpm-lock.yaml` 固定头像组件依赖。
- `web/src/features/admin/admin-user-profile.test.ts`、`web/e2e/admin-users-userid-column.spec.ts` 包含空字段、工号前导零、头像预览、键盘及窄屏断言。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/admin/UserManagementController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/service/AdminUserAppService.java` 负责管理查询授权与字段筛选。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/repository/AdminUserSearchRepository.java` 负责组合筛选、计数和排序。
