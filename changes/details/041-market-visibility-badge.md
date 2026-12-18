# Skill 市场可见范围徽章

日期：2026-12-19

## 显示规则

使用 `market` 变体的 Skill 卡片在标题行右侧展示可见范围。平台和 GitHub 来源沿用相同规则，徽章直接读取摘要中的 `visibility` 字段。

| 值 | 中文文案 | 图标与样式 |
| --- | --- | --- |
| `PUBLIC` | 公开 | 地球图标、绿色浅底 |
| `NAMESPACE_ONLY` | 仅空间成员 | 成员图标、蓝色浅底 |
| `PRIVATE` | 私有 | 锁图标、弱化底色 |

字段缺失或值未知时不显示徽章。该变化只展示实际范围，不改变服务端授权、列表可见性或发布权限；其他卡片变体保持原有展示。

## 排列与交互

范围徽章最多占标题行的 60%，文案可换行。[空间标签](013-namespace-localization.md)在标题下方单独一行靠左显示，长名称截断并提供完整提示。

徽章为静态展示，提供「可见范围：范围名称」可访问名称，图标不重复朗读；不创建按钮、链接或额外焦点停靠点。点击徽章沿用父卡片导航，不修改范围。

中文、英文、韩文和俄文均有对应文案。「仅空间成员」使用卡片专用翻译键，管理及发布设置中的既有范围文案保持不变。

## 主要相关文件

- `web/src/features/skill/skill-card.tsx`：范围映射、徽章展示与响应式排列。
- `web/src/i18n/locales/zh.json`、`web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：卡片专用范围文案。
- `web/src/features/skill/skill-card-suite-membership.test.tsx`：三种范围、缺值及未知值、静态徽章与卡片导航断言。
