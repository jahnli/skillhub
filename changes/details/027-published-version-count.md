# Skill 详情显示已发布版本总数

日期：2026-12-05

## 展示与统计口径

Skill 详情的「版本」标签显示为「版本 · 已发布 N 个」，中文、英文、韩文和俄文同步提供对应文案。点击仍进入原版本列表，保留选项卡的键盘与选中行为。

数量仅统计当前 Skill 中状态为 `PUBLISHED` 的版本，不包含待审核、被拒绝、扫描中或已撤下等其他状态；不是历史累计发布次数，也不是可下载版本数量。撤下一个已发布版本后，重新获取详情时数量相应减少。

数量随 `GET /api/web/skills/{namespace}/{slug}` 的 `publishedVersionCount` 返回。后端先沿用现有 Skill 访问检查，再按 Skill ID 和状态执行数据库计数，不扩大可见范围，不通过下载全部版本或当前页条数估算。超过 20 个版本时仍返回完整总数。

## 零值、兼容与边界

- 返回 `0` 时显示「已发布 0 个」；字段缺失或为 null 时保留普通「版本」标签，不把未知数量显示成零。
- 数量跟随现有详情查询与操作后的缓存失效刷新，没有新增独立统计接口或轮询。
- 版本列表仍沿用现有默认前 20 条读取；本项补充准确总数，不声称已增加列表分页。
- API 类型由当前后端 OpenAPI 生成；只有前端升级而后端尚未提供字段时，不显示数量。

## 主要相关文件

- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/SkillVersionRepository.java`、`server/skillhub-infra/src/main/java/com/iflytek/skillhub/infra/jpa/SkillVersionJpaRepository.java`：按 Skill ID 和发布状态计数，生产 JPA 使用聚合查询。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/service/SkillQueryService.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/controller/portal/SkillController.java`、`server/skillhub-app/src/main/java/com/iflytek/skillhub/dto/SkillDetailResponse.java`：在已有授权详情响应中携带总数。
- `web/src/pages/skill-detail.tsx`、`web/src/i18n/locales/`、`web/src/api/generated/schema.d.ts`、`web/src/api/types.ts`：版本标签、四语文案和 API 消费类型。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/portal/SkillVersionDeleteFlowIntegrationTest.java`：零值、25 个版本、状态与 Skill 隔离、撤下后数量减少的 JPA/H2 验证。
- `server/skillhub-domain/src/test/java/com/iflytek/skillhub/domain/skill/service/SkillQueryServiceTest.java`、`server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/SkillControllerTest.java`、`web/src/pages/skill-detail.test.tsx`：响应总数及页面独立于已加载列表、未知值回退的断言。
- `docs/06-api-design.md`：字段及统计口径说明。

相关定向测试、前端类型检查、lint 和构建已通过；未做浏览器或 PostgreSQL 验收，也不表示已部署。
