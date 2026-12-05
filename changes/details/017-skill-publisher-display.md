# Skill 卡片上传者头像与信息展示

日期：2026-12-05

## 展示行为

技能市场卡片在更新时间、来源等元信息旁显示上传者头像和名称，其他使用共用 Skill 卡片的入口也采用相同头像。身份沿用 Skill 的 `ownerId` 和 `ownerDisplayName`，普通上传者缺少名称时省略该项。长名称截断，悬停提示保留全文。

头像使用 20px 圆形照片，与旁边的姓名对齐；未提供头像、地址为空白或图片加载失败时，显示姓名的第一个字符。切换到新的头像地址后重新尝试加载。外部头像地址保持原样，站内绝对路径适配 API 地址前缀。头像为姓名的装饰信息，不增加独立焦点或操作，点击仍沿用卡片进入详情的行为。

当上传者 ID 为 `builtin-skill-publisher` 时，市场及其他使用技能卡片的入口统一通过翻译资源显示内置发布者名称。中文为「内置 Skill 发布者」，英文为「Built-in Skill Publisher」，韩文和俄文使用各自的翻译；该展示规则不修改真实上传者身份、归属或服务端记录。

市场卡片的版本标签使用 `text-xs`，下载量、收藏量、评分及底部的时间、姓名和来源使用 `text-sm`，默认根字号下分别为 12px 和 14px。其他卡片样式保留原有字号。

内置空间的名称显示规则见[命名空间显示与本地化](013-namespace-localization.md)，实际坐标继续采用 `@semi/<slug>`；命名空间迁移及旧坐标限制见[内置命名空间迁移](016-builtin-namespace-semi.md)。

## 数据与兼容

列表摘要增加可空的 `ownerAvatarUrl`，与 Skill 自身的 `avatarUrl` 分开。搜索和个人列表查询复用已批量读取的用户资料返回头像，不为每张卡片请求用户详情；补充来源、标签、套件关系、管理状态和空间显示名称时保留头像字段。现有访问权限不变。

前后端需配套更新才能显示用户资料中的头像；旧接口未返回头像字段时，前端使用姓名首字回退。生成的 OpenAPI 类型同步该可选字段。

## 主要相关文件

- `web/src/features/skill/skill-card.tsx`：两种卡片的上传者头像、名称选择及市场卡片元信息字号。
- `web/src/shared/components/user-avatar.tsx`：20px 圆形头像、加载失败回退和地址前缀适配。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/SkillSummaryResponse.java`：可空头像字段及摘要补充时的字段保留。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillSearchAppService.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/repository/JpaMySkillQueryRepository.java`：复用批量用户查询投影头像。
- `web/src/api/generated/schema.d.ts`、`web/src/api/types.ts`：生成的头像字段及前端消费类型。
- `web/src/i18n/locales/zh.json`、`web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：内置发布者名称。
- `web/src/features/skill/skill-card-avatar.test.tsx`、`web/src/features/skill/skill-card-suite-membership.test.tsx`：人员照片与 Skill 图片分离、缺图及失败回退、人员切换、外部地址、姓名展示和卡片导航断言。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/service/SkillSearchAppServiceTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/repository/JpaMySkillQueryRepositoryTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/SkillControllerTest.java`：头像投影、字段保留及 OpenAPI 可空契约断言。
- `docs/frontend-analytics-manifest.json`：同步卡片既有埋点的源码行号。
