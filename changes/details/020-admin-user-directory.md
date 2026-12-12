# 用户管理、空间成员列表与员工资料卡

日期：2026-12-13

## 列表与操作

在 `/admin/users`，管理员可以查看用户 ID、部门、职级、入职日期及账号时间。列表占用页面剩余高度，横向和纵向均在表格内部滚动；表头固定，标题、筛选和分页保持可见。桌面横向滚动时固定用户列，小屏保留全部列。翻页或修改筛选后回到首行。待审核账号直接显示批准按钮，其他账号直接显示角色编辑按钮。管理员可从行内菜单发起密码重置、启用或停用账号。

表格展示 9 列：用户、已发布 / Skill 总数、获赞数、被下载次数、任职概况、账号时间、角色、状态及操作。用户名列宽 9–13rem，已发布与 Skill 总数列默认宽 9rem，任职概况宽度为 18–22rem，账号时间宽 12rem。点击“已发布 / Skill 总数”单元格即可打开该用户的统计弹框。任职概况通过公共 `maxWidth="100%"` 参数利用列宽，部门优先采用完整路径，溢出显示由公共组件负责。桌面与小屏均保留全部列，超出可用宽度时在表格内横向滚动。管理员可在资料卡查看邮箱，也可按邮箱搜索用户。

时间列使用公共组件的创建／更新模式，依次展示 `createdAt` 和 `updatedAt`，按浏览器本地时区以 `YYYY-MM-DD HH:mm:ss` 显示，不再将账号更新时间标为最近登录。聚焦时间图标可查看字段提示，按 Escape 关闭。

角色标签配有图标，未知角色显示原始代码和盾牌图标。

## 空间成员列表

空间成员页与用户管理页共用头像和资料卡。桌面横向滚动时固定用户列，邮箱在资料卡中查看。列表角色列显示成员在该空间的角色，卡片徽标显示成员的平台角色。

团队空间要求查看者是本空间成员，其他类型空间要求用户管理员或超级管理员权限。成员接口随当前页返回已关联账号的 `card`，包含封面、公司、部门路径及任职资料。服务端按查看者的平台角色筛选字段：探亲地仅向用户管理员和超级管理员提供，手机号、生日和民族仅向超级管理员提供。前端按查看者 ID 和平台角色区分成员分页缓存。

关联账号缺失时，接口保留成员记录并省略 `card`，页面使用成员 ID 作为名称。

## 用户管理搜索与分页

关键词匹配用户 ID、用户名或邮箱。输入后停顿 500 毫秒即执行搜索，按回车可立即查询。关键词、账号状态与平台角色可组合筛选，修改任一条件会回到第一页。「重置筛选」清空全部条件。每页显示 10 人，按注册时间从新到旧排序，同一注册时间按用户 ID 升序排列。结果减少导致当前页越界时自动返回最后一个有效页。

`GET /api/v1/admin/users` 接受可选的 `role` 参数。省略或传入空白值时查询全部角色。筛选 `USER` 时包含显式绑定普通用户角色的账号和未绑定任何角色的账号。多角色账号只要具有所选角色即可匹配，同一账号只计一次。服务端先应用全部筛选条件，再统计总人数和分页。

## 用户统计

主表按「已发布 / Skill 总数」展示，例如 `3 / 5` 表示名下共 5 个 Skill，其中 3 个已发布。获赞数和被下载次数各占一列。统计弹框保留表内指标，并显示被收藏、被订阅、近 30 天提交版本、创建套件、待审核申请和最近发布。弹框顶部依次展示已发布数量和 Skill 总数，下方分别展示互动数据与个人贡献。悬停头像或姓名、用键盘聚焦用户均可查看公共资料卡，账号和任职信息沿用列表返回的可见字段。资料卡打开时，按一次 Escape 收起资料卡，再按一次关闭统计弹框。数值使用千位分隔，时间按浏览器本地时区展示。弹框支持键盘打开、焦点限制、Escape 关闭和焦点返回；窄屏内容在弹框内部纵向滚动。

`GET /api/v1/admin/users` 保留 `skillCount`，并增加 `statistics`。空计数返回 0，没有发布时间返回 null；兼容旧接口时缺失字段显示 `—`。应用查询仓储仅对当前页用户执行固定数量的批量聚合，随列表一次返回，不发起逐用户统计请求。

| 字段 | 统计口径 |
| --- | --- |
| `skillCount` | 当前 `ownerId` 下的现存 Skill，总状态、总可见性；不包含仅担任维护人的空间所有 Skill |
| `statistics.publishedSkillCount` | 当前拥有且至少存在一个 `PUBLISHED` 版本的 Skill 去重数量；不依赖 latest 指针，不把 YANKED 当作已发布 |
| `statistics.receivedLikeCount` | 当前拥有 Skill 的现存点赞记录数；取消点赞后不再计入 |
| `statistics.downloadCount` | 当前拥有 Skill 的累计下载计数之和，不是独立用户数或实际调用数 |
| `statistics.receivedStarCount` | 当前拥有 Skill 的现存收藏记录数，与点赞独立 |
| `statistics.receivedSubscriptionCount` | 当前拥有 Skill 的现存订阅记录数 |
| `statistics.lastPublishedAt` | 本人 `createdBy` 的现存 SkillVersion 中最大非空 `publishedAt`，包括后来撤回分发的版本 |
| `statistics.recentVersionCount` | 本人创建的现存 SkillVersion，`createdAt` 位于服务端查询时刻向前 30 天的闭区间；包括草稿等全部状态，不含编辑次数或套件版本 |
| `statistics.createdSuiteCount` | 本人创建的现存 SkillSuite 数量，套件所有权仍属于空间 |
| `statistics.pendingReviewCount` | 本人提交且状态为 `PENDING` 的 ReviewTask 与 PromotionRequest 合计，包含 Skill 发布、资料变更、套件及晋升申请 |

名下资产指标包含私有、隐藏和归档 Skill，随所有权交接转移；贡献指标按创建人／提交人保留归属。硬删除后的记录不作为永久历史统计。核心统计列的表头提示说明资产归属和下载次数的含义。不能把资产统计当作个人历史贡献，也不能把账号更新时间当成最近活跃。

## 资料与权限

用户列的头像、姓名、用户 ID 与资料卡统一使用 `@semi-intl/avatar`。鼠标悬停或键盘聚焦头像可预览资料，按 Escape 可关闭。桌面采用组件默认位置，小屏在头像下方展示。头像缺失或加载失败时显示用户名首字。

资料卡直接使用列表随附的数据。展示字段、顺序、角色图标和多语言标签由共享组件负责，应用仅映射服务端数据；当前使用 npm 发布的 `@semi-intl/avatar@0.7.11`，安装和版本核对方式见[检查清单](../../docs/shared-user-components-audit.md)。空字段隐藏，部门优先分行显示去重后的完整路径，缺少路径时显示部门文本；工号保持字符串，保留前导零。

资料卡将 `USER`、`SKILL_ADMIN`、`USER_ADMIN`、`AUDITOR`、`SUPER_ADMIN` 映射为共享组件的普通用户、审核员、用户管理员、审计员及超级管理员标识，未知角色不生成资料卡徽标。列表的独立角色标签仍保留未知代码回退。

用户管理员（`USER_ADMIN`）和超级管理员（`SUPER_ADMIN`）可查看公司、任职信息、工号、邮箱、简介和性别。手机号、生日和民族仅向超级管理员提供。用户列表和单独的 `GET /api/v1/admin/users/{userId}/profile` 查询均由服务端按查看者角色筛选字段。

这两类管理员也可在资料卡查看个人封面和探亲地。资料卡用 `profile.coverUrl` 设置背景，地址缺失或图片加载失败时显示默认背景。`profile.location` 有值时显示探亲地，空值时隐藏该行。

Flyway V145 在 `user_account` 新增可空的 `employee_cover_url`。Casdoor 登录同步封面时优先采用 UserInfo 中的有效地址，其次采用 ID Token。同一来源内先取顶层 `coverUrl`，再取 `properties.coverUrl`。探亲地沿用已有的 `employee_location` 字段。

## 主要相关文件

组织员工与成员、登录登记和绑定、入会预览和历史、审核人员、评价及点赞名单等现有公开 API 可覆盖的身份展示统一为公共组件。应用中的 `UserSummary` 仅适配姓名、账号、头像 URL 和语言，不设置样式，也不新增资料请求。纯头像、直接展开的完整资料和独立角色／状态展示仍存在公开 API 缺口，详见[检查清单](../../docs/shared-user-components-audit.md)。

- [Casdoor SSO 字段映射](../../docs/casdoor-sso-implementation.md)和 [V145 迁移](../../server/skillhub-app/src/main/resources/db/migration/V145__add_employee_cover_url.sql)记录封面来源和存储字段。

- `web/src/pages/admin/users.tsx`、`web/src/features/admin/admin-user-row.tsx` 负责列表查询、分页和行内操作。
- `web/src/shared/components/user-identity.tsx` 和 `web/src/shared/lib/user-identity-profile.ts` 负责两页共用的头像交互与资料映射。
- `web/src/pages/dashboard/namespace-members.tsx` 和 `web/src/shared/hooks/use-namespace-queries.ts` 负责空间成员列表展示与分页缓存。成员资料接口见 [API 设计](../../docs/06-api-design.md)。
- `web/src/shared/lib/avatar-profile.ts` 负责管理端与上传者资料卡共用的角色映射；`web/package.json`、`web/pnpm-lock.yaml` 固定头像组件依赖。
- `web/src/features/admin/admin-user-profile.test.ts`、`web/e2e/admin-users-userid-column.spec.ts` 包含空字段、工号前导零、头像预览、键盘及窄屏断言。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/admin/UserManagementController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/service/AdminUserAppService.java` 负责管理查询授权与字段筛选。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/repository/AdminUserSearchRepository.java` 负责组合筛选、计数和排序。
