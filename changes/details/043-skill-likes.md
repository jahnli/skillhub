# Skill 点赞、人员名单与悬停资料卡

日期：2026-12-12

## 入口与交互

点赞位于 Skill 详情右侧信息卡片的「分享 / 安装到 Agent」下方，上方为圆形点赞按钮，下方居中横排最多 5 个最近点赞者头像，不显示“+N”人数标记或“X 人点赞”文案。摘要加载期间不显示加载文字或占位块；无人点赞或头像列表尚未返回时只显示按钮，读取失败可重试。

头像出现时以 200ms 轻微上浮、淡入落定，退出时以 160ms 轻微下移、淡出收尾，不回弹、不排队错峰。人数变化时其余头像平滑移至新的居中位置；头像区域以 200ms 展开或收起，外层卡片边框随高度连续变化。后台刷新保留同一点赞记录的头像，不重复入场；中途反向操作从当前可见位置衔接。退出中的头像立即停止交互并隐藏于辅助技术，动画结束后移除；键盘聚焦立即落定，启用减少动态时直接形成终态，不等待动效才能操作。

点击头像打开完整名单，标题人数使用数字 Badge，人员按点赞时间从新到旧分页；头像与姓名复用公共 `UserAvatarInline`，同时显示本地化时间。名单每页默认 20 人，支持键盘关闭及焦点返回。下方纯头像行保留现有动效与交互，其公开组件缺口见[检查清单](../../docs/shared-user-components-audit.md)。

点赞按钮保留 40px 圆形与拇指图标，按压时呈果冻形变，点赞后气泡和星光独立向上散开；取消点赞以较轻回弹及退色收尾。按压为 55ms，点赞回弹为 240ms，取消回弹为 180ms，颜色和图标填充过渡为 100ms；气泡持续 360–440ms，错峰最多 30ms。中途再次按压从当前形态衔接，拖出、取消指针操作或失焦会收尾；保留键盘操作和焦点提示，系统启用减少动态时停止装饰动画与形变。

点赞、取消点赞立即显示目标按钮状态并标示处理中，动效不延迟请求；写入期间禁用重复操作，人数在写入确认前保留原值。写入成功后更新当前 Skill、当前查看者的缓存状态与计数，即可再次操作，摘要及已打开的名单在后台刷新；新写入开始和成功确认时取消过期摘要读取，避免迟到响应覆盖后续状态。写入失败恢复服务端缓存状态并显示错误；已有摘要的后台刷新失败时保留缓存与按钮可操作性，不将整个点赞区域替换为加载错误。

单个头像复用已安装的 `@semi-intl/avatar`，悬停或键盘聚焦打开资料卡，鼠标可以移入卡片阅读，Escape 关闭。头像悬停无背景底色，保留键盘焦点提示；缺图由头像组件回退展示。中、英、韩、俄文案与现有主题配套。

## 资料与权限

点赞针对 Skill，不针对某个版本。新增点赞要求登录、通过 Skill 可见性检查，且 Skill 为正常状态、最新版本已发布；未登录点击提示登录。取消只删除本人关系，即使之后失去 Skill 访问权也可以撤回。点赞不自动收藏、订阅或通知，不改变搜索排序和推荐权重。

摘要与名单读取先检查 Skill 可见性，不可访问返回 403，不存在返回 404。匿名仅获得点赞记录 ID、姓名、头像和点赞时间；已认证且有 Skill 访问权时附带可选的 `profile`，复用发布者资料卡的目录字段白名单：保存的登录名、角色、公司、部门路径、任职信息、邮箱及个人资料。未填写字段隐藏，系统账户或账户缺失时不返回完整资料；不返回内部账号 ID、认证数据或未审核变更。

资料按当前页批量读取，悬停不再发送额外资料请求。前端共用目录映射与 semi-intl 字段显示规则，部门优先展示完整路径；旧响应未提供 `profile` 时回退姓名与头像。读取响应为 `Cache-Control: no-store`，查询按查看者隔离，退出登录或切换账号时清理缓存，匿名界面不展示目录字段。

## 接口与持久化

- `GET /skills/{skillId}/likes`：人数、本人点赞状态及最近 5 人。
- `GET /skills/{skillId}/likes/users`：人员分页，`page` 从 0 开始，`size` 默认 20、范围 1–100。
- `PUT /skills/{skillId}/like`、`DELETE /skills/{skillId}/like`：无请求体，分别幂等点赞和撤回，身份来自认证上下文。

上述接口均提供 `/api/v1` 与 `/api/web` 前缀。V163 新增独立 `skill_like` 表，使用 Skill 与用户的唯一约束及冲突忽略写入防止并发重复；重复点赞保留原时间，撤回后重新点赞生成新时间。名单按时间与记录 ID 倒序稳定分页，计数与人员使用同一读取快照，不增加 Skill 聚合计数字段。技能或用户物理删除时由外键级联清理关系，既有技能删除审计保持不变。

收藏、文字评价和旧评分均不迁移为点赞。完整资料需要配套后端与 Web 才能显示；V163 为增量建表，旧应用可忽略新表，但从 V161 或更早版本升级仍须遵守 [V162 的备份与不兼容约束](042-remove-skill-ratings.md)。本条不代表迁移已经在业务数据库执行或功能已部署。

## 主要相关文件

- `server/skillhub-app/src/main/resources/db/migration/V163__add_skill_likes.sql`：独立关系表、唯一索引和级联清理。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/portal/SkillLikeController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillLikeAppService.java`：接口、可信身份、可见性与状态校验。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/repository/JpaSkillLikeQueryRepository.java`、`SkillPublisherProfileQueryRepository.java`：分页及批量目录资料投影。
- `server/skillhub-infra/src/main/java/com/iflytek/skillhub/infra/jpa/JpaSkillLikeRepository.java`：幂等写入和本人撤回。
- `web/src/features/social/skill-likes.tsx`、`web/src/features/social/skill-likes.css`、`web/src/features/social/use-skill-likes.ts`：布局、名单、资料卡、按压与气泡动效、缓存及操作状态。
- `web/src/shared/lib/skill-directory-profile.ts`、`web/src/features/notification/notification-session.ts`：共用资料映射及会话隔离。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/repository/SkillLikePostgresTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/SkillLikeControllerTest.java`、`web/src/features/social/skill-likes.test.tsx`：迁移、并发、权限、资料展示及交互验证。
