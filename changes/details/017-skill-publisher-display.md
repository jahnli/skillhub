# Skill 卡片与详情页的发布者展示

日期：2026-12-25

## 展示行为

技能市场卡片在更新时间、来源等元信息旁显示上传者头像和名称，其他使用共用 Skill 卡片的入口也采用相同头像。身份沿用 Skill 的 `ownerId` 和 `ownerDisplayName`，普通上传者缺少名称时省略该项。长名称截断。

头像使用 20px 圆形照片，与旁边的姓名对齐；未提供头像、地址为空白或图片加载失败时，显示姓名的第一个字符。切换到新的头像地址后重新尝试加载。外部头像地址保持原样，站内绝对路径适配 API 地址前缀。仅悬停头像或通过键盘聚焦头像时打开资料卡，悬停姓名及周围空白不触发，姓名保持原色。Escape 关闭资料卡，阅读卡内内容不会跳转至 Skill 详情。

资料卡复用 `@semi-intl/avatar`，按其固定字段顺序、国际化标签和角色标识显示已保存的姓名、登录名、平台角色、头像、邮箱及任职和个人资料，空字段隐藏；部门优先显示去重后的完整路径。匿名、内置发布者或列表未提供完整资料时，只显示已有姓名与头像。

当上传者 ID 为 `builtin-skill-publisher` 时，市场及其他使用技能卡片的入口统一通过翻译资源显示内置发布者名称。中文为「内置 Skill 发布者」，英文为「Built-in Skill Publisher」，韩文和俄文使用各自的翻译；该展示规则不修改真实上传者身份、归属或服务端记录。

市场卡片的版本标签使用 `text-xs`，下载量、收藏量及底部的时间、姓名和来源使用 `text-sm`，默认根字号下分别为 12px 和 14px。其他卡片样式保留原有字号。

内置空间的名称显示规则见[命名空间显示与本地化](013-namespace-localization.md)，实际坐标继续采用 `@semi/<slug>`；命名空间迁移及旧坐标限制见[内置命名空间迁移](016-builtin-namespace-semi.md)。

## Skill 详情页

发布者身份位于标题区右侧，使用 24px 圆形头像和 16px 姓名，头像在姓名左侧。可见内容仅为头像和姓名。悬停或键盘聚焦头像可打开已有的资料卡。内置发布者复用卡片的本地化名称，普通发布者缺少名称时隐藏该项。

已登录且发布者身份完整时，详情页通过现有的 `/api/web/skills/{namespace}/{slug}/publisher?skillId=...` 读取普通发布者资料，接口沿用原有访问校验。匿名访问、请求失败或头像不可用时显示姓名首字。详情查询按当前用户、Skill 和发布者隔离，切换会话时清理资料缓存。

## 数据与兼容

市场搜索保留当前用户可见的、归命名空间所有的 Skill。这类 Skill 没有个人所有者，摘要中的 `ownerId`、`ownerDisplayName`、`ownerAvatarUrl` 和 `publisherProfile` 均为空，即使已指定维护者也不使用其资料。匿名用户仍可搜到其中的公开 Skill。批量查询账户时只使用非空且去重的所有者 ID，整页没有个人所有者时跳过查询。

私有 Skill 的搜索摘要仅向个人所有者返回 Skill 自身的头像地址。超级管理员即使是该空间所有的私有 Skill 的维护者，也只能在市场看到该条结果，摘要中的 `avatarUrl` 仍为空。

列表摘要的 `ownerAvatarUrl` 与 Skill 自身的 `avatarUrl` 分开。搜索及个人/收藏/订阅列表复用已批量读取的用户账户，同时返回头像、姓名和可选的 `publisherProfile`；登录名与角色按当前页批量补齐，悬停不发送资料请求。补充来源、标签、套件关系、管理状态和空间显示名称时保留资料字段。

列表仅向已登录且具有该 Skill 查看权限的用户返回完整资料。匿名、系统账户及账户缺失时省略；订阅保留的不可访问 Skill 也不得附带资料，即使同一发布者还有其他可访问 Skill。登录、退出及切换身份时清理或重置相关列表缓存，迟到响应不得恢复旧身份资料。不返回认证数据、身份提供方内部标识、账号控制字段或待审核资料；用户管理接口原有的角色过滤保留。

前后端需配套更新才能显示完整资料；旧接口未返回头像时使用姓名首字回退，未返回完整资料时使用列表已有的姓名与头像。OpenAPI 类型通过当前后端生成。

## 主要相关文件

- `web/src/features/skill/skill-card.tsx`：两种卡片的上传者头像、名称选择及市场卡片元信息字号。
- `web/src/features/skill/skill-publisher.tsx` 负责共享头像、详情资料查询和头像交互；`web/src/shared/lib/skill-directory-profile.ts` 统一发布者与点赞者的目录资料映射。
- `web/src/shared/lib/avatar-profile.ts`：与管理端共用的平台角色映射，资料标签与展示顺序交由共享头像组件处理。
- `web/src/pages/skill-detail.tsx` 在标题区展示发布者头像和姓名。
- `web/src/features/skill/skill-publisher.test.tsx`、`web/src/pages/skill-detail.test.tsx`、`web/src/features/notification/notification-session.test.ts` 覆盖详情资料、标题区布局及会话缓存。
- `web/src/index.css`：上传者身份的文字颜色和头像间距。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/SkillSummaryResponse.java`：可空头像字段及摘要补充时的字段保留。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillSearchAppService.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/repository/JpaMySkillQueryRepository.java`：复用批量用户查询，校验资料投影的可见范围。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/repository/SkillPublisherProfileQueryRepository.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/SkillPublisherProfileResponse.java`：批量登录名、角色查询及显式字段投影。
- `web/src/features/notification/notification-session.ts`：身份变化时重置包含发布者资料的列表缓存并清理独立资料查询。
- `web/src/api/generated/schema.d.ts`、`web/src/api/types.ts`：生成的头像字段及前端消费类型。
- `web/src/i18n/locales/zh.json`、`web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：内置发布者名称。
- `web/src/features/skill/skill-card-avatar.test.tsx`、`web/src/features/skill/skill-card-suite-membership.test.tsx`：人员照片与 Skill 图片分离、缺图及失败回退、人员切换、外部地址、姓名展示和卡片导航断言。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/service/SkillSearchAppServiceTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/repository/JpaMySkillQueryRepositoryTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/SkillControllerTest.java`：头像投影、字段保留及 OpenAPI 可空契约断言。
- `docs/frontend-analytics-manifest.json`：同步卡片既有埋点的源码行号。
