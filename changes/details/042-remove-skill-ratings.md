# 移除 Skill 星级评分，保留文字评价

日期：2026-12-10

## 当前行为

移除详情页评分输入、市场卡片的星级展示、评分接口、评分事件及聚合更新。Skill 详情、列表、文字评价及相关 API 类型不再返回 `ratingAvg`、`ratingCount`、`score` 或 `rated`；搜索不再支持评分排序。收藏、订阅、下载和文字评价继续使用各自的规则，新增点赞另见[Skill 点赞](043-skill-likes.md)。

文字评价保留 `GET /skills/{skillId}/reviews` 和 `GET/PUT/DELETE /skills/{skillId}/reviews/me`，支持 `/api/v1` 与 `/api/web`。每个账号对同一 Skill 保留一条文字评价，提交只包含 `reviewText`，最长 2000 字。新增或修改仍要求登录、有权访问且 Skill 正常并已发布；清空文字与治理操作保留原权限。被隐藏的评价在修改、清空后重发时仍隐藏，恢复公开仍须经过原治理入口。

## 数据迁移与兼容

V162 删除 `skill.rating_avg`、`skill.rating_count`、评分排序索引及原表的 `score`，将 `skill_rating` 改名为 `skill_review`，同步调整序列、约束和索引名称。

没有文字且没有治理痕迹的可见纯评分行被清理；文字评价、隐藏状态及已有治理记录保留原 ID、用户关系和时间，既有 `SKILL_REVIEW` 审计引用继续有效。不会把旧评分转换成点赞。

升级前须备份并验证恢复，停止旧应用写入后部署配套后端与 Web。旧客户端和旧应用仍依赖评分接口或字段，不能直接与新数据库混用；恢复评分需使用迁移前备份及匹配版本，不能只回退应用。既有 Flyway 迁移历史与校验和不修改，完整升级约束见[部署文档](../../docs/09-deployment.md)。

## 主要相关文件

- `server/skillhub-app/src/main/resources/db/migration/V162__remove_skill_ratings.sql`：保留文字与治理记录的迁移。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/social/SkillReview.java`、`SkillReviewService.java`：独立文字评价及治理状态。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/portal/SkillReviewController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillReviewAppService.java`：文字评价接口与权限。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/Skill.java`、`server/skillhub-search/src/main/java/com/iflytek/skillhub/search/postgres/PostgresFullTextQueryService.java`：移除聚合字段及评分排序。
- `web/src/features/social/skill-reviews.tsx`、`web/src/features/skill/skill-card.tsx`、`web/src/pages/skill-detail.tsx`：文字评价、卡片与详情展示。
- `web/src/api/generated/schema.d.ts`、`docs/06-api-design.md`：配套接口契约。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/db/SkillRatingRemovalMigrationTest.java`：迁移后的文字、治理记录与评分字段检查。
