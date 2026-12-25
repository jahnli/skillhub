# 共享 Tooltip 与空间选项提示

日期：2026-12-18

## 覆盖范围

Skill 卡片与详情、Suite 资源及版本记录、搜索筛选、审核与合规信息、邀请记录、成员与令牌列表，以及复制、主题切换等操作入口使用共享 Tooltip。

[空间名称与坐标](013-namespace-localization.md)组件默认通过原生 `title` 提供完整名称与坐标。审核中心的空间选项显式启用共享 Tooltip。下述焦点和 Escape 交互仅适用于共享 Tooltip。

Skill 卡片简介保留三行展示，鼠标悬停或键盘聚焦时可查看完整内容。Markdown 链接与图片的 `title` 同样作为 Tooltip 文案，保留原有链接地址、点击处理和图片替代文字。页面、弹窗及章节标题等用于内容结构的 `title` 属性保留原义。

市场卡片的更新时间已直接按固定格式精确显示到秒，不再附加重复 Tooltip 或额外焦点停靠点；时间格式、时区及缺值处理见[变更清单 040](../CHANGELOG.md)。其他仍需补充说明的时间入口继续使用共享 Tooltip。

## 展示与交互

- 应用共享 Tooltip Provider，默认悬停延迟为 400 毫秒；独立使用组件时提供相同默认配置。键盘聚焦可显示提示，Escape 可关闭。
- 提示颜色随亮暗主题变化，长文本自动换行，最大宽度取 15rem 与视口可用宽度中的较小值。
- 静态文本提示支持键盘聚焦并显示焦点轮廓。禁用操作通过可聚焦的外层查看说明，按钮仍保持禁用，点击外层不会触发父卡片导航。
- 缺失或仅含空白的提示文案不创建提示或额外焦点停靠点。使用 `onlyWhenTruncated` 的入口同时检测横向溢出和多行高度截断，未截断时不显示提示；其余入口按原有说明展示。
- Tooltip 弹层中的点击不触发父卡片导航。菜单和选择器保留原有选择及焦点行为，纯图标按钮保留可访问名称。

用户头像资料预览继续由头像组件负责，详见[上传者展示](017-skill-publisher-display.md)及[用户管理](020-admin-user-directory.md)。

## 主要相关文件

- `web/src/shared/ui/tooltip.tsx`、`web/src/app/providers.tsx`：共享提示、全局配置、键盘与禁用状态处理。
- `web/src/shared/components/namespace-badge.tsx`：空间标签通过 `tooltip` 属性提供提示内容。
- `web/src/shared/components/namespace-select.tsx` 与 `web/src/features/review/review-center-filter-form.tsx` 区分默认原生提示和审核范围选项的共享提示。
- `web/src/features/skill/skill-card.tsx`、`web/src/pages/skill-detail.tsx`、`web/src/features/skill/markdown-renderer.tsx`：Skill 信息及 Markdown 链接、图片说明。
- `web/src/features/suite/`、`web/src/features/review/`、`web/src/features/search/`、`web/src/pages/dashboard/`：套件、审核、搜索及工作台入口的提示替换。
- `web/src/shared/ui/tooltip.test.tsx`、`web/src/shared/ui/tooltip.test-utils.ts`：延迟、焦点、Escape、截断、空文案、禁用按钮、菜单与选择器组合的回归覆盖及测试辅助。
- `web/src/features/skill/markdown-renderer.test.tsx`、`web/src/features/skill/skill-card-copy.test.tsx`、`web/src/pages/dashboard/my-skills-interactions.test.tsx`：Markdown 提示、复制及卡片操作回归覆盖。

本条描述代码行为与测试覆盖，不代表浏览器视觉验收或部署已经完成。
