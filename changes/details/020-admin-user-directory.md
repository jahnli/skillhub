# 用户管理列表与员工资料卡

日期：2026-12-03

## 列表与操作

在 `/admin/users`，管理员可以复制用户 ID，查看部门、职级、入职日期、注册时间和更新时间。桌面端横向滚动时固定用户列，小屏按用户分块显示。待审核账号直接显示批准按钮，其他账号直接显示角色编辑按钮。管理员可从行内菜单发起密码重置、启用或停用账号。

用户名、用户 ID 和邮箱被截断时，可通过鼠标悬停或键盘聚焦查看全文。角色标签配有图标，未知角色显示原始代码和盾牌图标。注册时间、更新时间和入职日期均可通过提示查看字段含义。

## 搜索与分页

关键词匹配用户 ID、用户名或邮箱。输入后停顿 500 毫秒即执行搜索，按回车可立即查询。关键词、账号状态与平台角色可组合筛选，修改任一条件会回到第一页。「重置筛选」清空全部条件。每页显示 20 人，按注册时间从新到旧排序，同一注册时间按用户 ID 升序排列。结果减少导致当前页越界时自动返回最后一个有效页。

`GET /api/v1/admin/users` 接受可选的 `role` 参数。省略或传入空白值时查询全部角色。筛选 `USER` 时包含显式绑定普通用户角色的账号和未绑定任何角色的账号。多角色账号只要具有所选角色即可匹配，同一账号只计一次。服务端先应用全部筛选条件，再统计总人数和分页。

## 资料与权限

鼠标悬停头像可预览资料，点击可固定资料卡，再次点击即可关闭。头像缺失或加载失败时显示用户名首字。资料卡使用列表随附的数据，隐藏空字段，优先分行显示去重后的完整部门路径，缺少路径时显示部门文本。

用户管理员（`USER_ADMIN`）和超级管理员（`SUPER_ADMIN`）可查看公司、任职信息、工号、邮箱、简介和性别。手机号、生日和民族仅向超级管理员提供。用户列表和单独的 `GET /api/v1/admin/users/{userId}/profile` 查询均由服务端按查看者角色筛选字段。

## 主要相关文件

- `web/src/pages/admin/users.tsx`、`web/src/features/admin/admin-user-row.tsx` 负责列表查询、分页和行内操作。
- `web/src/features/admin/admin-user-avatar.tsx`、`web/src/features/admin/admin-user-profile-details.tsx` 负责头像交互与资料展示。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/admin/UserManagementController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/service/AdminUserAppService.java` 负责管理查询授权与字段筛选。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/repository/AdminUserSearchRepository.java` 负责组合筛选、计数和排序。
