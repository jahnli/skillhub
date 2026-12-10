# Web 发布结果页继续发布

日期：2026-12-10

提交取得版本收据后，结果面板在「查看本次版本」与「返回我的 Skills」之间提供「继续发布」按钮。已发布、扫描中、待审核及其他已接收结果共用此入口，各状态仍展示本次提交的实际结果。

点击后返回不带查询参数的 `/dashboard/publish`，重新创建发布表单，清空上一轮文件、名称、简介、概览、变更说明和头像草稿，同时清除命名空间、可见性、更新 Skill 及重提版本的预填参数。新表单恢复默认公开范围与 PATCH 变更类型，需要重新选择文件和命名空间；页面滚动至表单标题并恢复键盘焦点。

此操作只准备下一轮表单，用户仍须核对并确认新的提交。提交中、版本冲突、失败及结果未知时沿用原有操作入口；发布权限、扫描、审核与版本分配继续由既有流程处理。

按钮复用共享次要按钮样式，随操作区在窄屏换行，提供中文、英文、韩文和俄文文案。

## 主要相关文件

- `web/src/features/publish/publish-result-panel.tsx`：已接收结果中的继续发布入口。
- `web/src/pages/dashboard/publish.tsx`：清除路由参数、重建表单及恢复焦点。
- `web/src/i18n/locales/zh.json`、`en.json`、`ko.json`、`ru.json`：四种语言的按钮文案。
- `web/src/features/publish/publish-result-panel.test.tsx`、`web/src/pages/dashboard/publish-display-name.test.tsx`：结果面板回调及新发布、更新 Skill 后连续提交的回归验证。
