# 统一 Skill 产品术语与计数文案

日期：2026-12-03

## 产品术语

中文界面用 `Skill` 表示单项、产品类型和复合名称，用 `Skills` 表示集合，带量词的计数使用「3 个 Skill」。例如「发布 Skill」「Skill 市场」「Skill 套件」和「探索 Skills」。该术语同步用于首页快速开始、市场、发布、审核、套件、通知、隐私政策和服务条款，以及相关服务端中文提示。技能审核、发布和订阅变更的中文邮件标题沿用同一术语。英文 Agent 快速开始统一称为 `AI Asset Registry`，品牌名称及兼容范围见[产品改名](025-ai-asset-branding.md)。

## 计数文案

市场和搜索结果、同步审核、技能详情中的套件入口、套件成员及版本快照、推荐列表和筛选结果按语言和数量选择文案。英文区分 `1 skill` 与 `2 skills`，俄文按数量选择相应词形，中文使用「个 Skill」，韩文使用「스킬 …개」。CLI 示例只调整说明文字，命令、参数和安装坐标沿用既有格式。

## 主要相关文件

- `web/src/i18n/locales/{zh,en,ko,ru}.json` 和 `web/src/i18n/suite-locale.test.ts` 负责翻译与计数形式。
- `web/src/shared/components/quick-start.tsx`、`web/src/pages/privacy.tsx` 和 `web/src/pages/terms.tsx` 更新内嵌中文说明。
- `server/skillhub-app/src/main/resources/messages_zh.properties` 和 `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/notificationemail/NotificationEmailContent.java` 更新中文提示与邮件标题。
- `design-system/skillhub/specs/content-i18n.md` 记录术语规则。
