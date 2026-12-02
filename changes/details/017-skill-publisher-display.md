# 技能卡片显示上传者

日期：2026-11-30

## 展示行为

技能市场卡片在更新时间、来源等元信息旁补充上传者图标和名称。长名称截断，悬停提示保留全文；普通上传者沿用接口返回的显示名称，缺少名称时省略该项。

当上传者 ID 为 `builtin-skill-publisher` 时，市场及其他使用技能卡片的入口统一通过翻译资源显示内置发布者名称。中文为「内置技能发布者」，英文为「Built-in Skill Publisher」，韩文和俄文使用各自的翻译；该展示规则不修改真实上传者身份、归属或服务端记录。

内置空间的名称显示规则见[命名空间显示与本地化](013-namespace-localization.md)，实际坐标继续采用 `@semi/<slug>`；命名空间迁移及旧坐标限制见[内置命名空间迁移](016-builtin-namespace-semi.md)。

## 主要相关文件

- `web/src/features/skill/skill-card.tsx`：市场卡片上传者信息及内置发布者名称选择。
- `web/src/i18n/locales/zh.json`、`web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：内置发布者名称。
- `web/src/features/skill/skill-card-suite-membership.test.tsx`：上传者展示及相关卡片行为断言。
