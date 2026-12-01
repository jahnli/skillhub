# 控制台导航与头像菜单

日期：2026-11-30

## 个人入口

头像菜单依次提供「个人资料」「我的技能」「我的套件」「工作台」和「退出登录」，为各项增加图标。个人资料仍指向 `/settings/profile`，中文显示名称由「个人设置」统一为「个人资料」，英文为「Profile」；页面的只读行为见[个人资料说明](010-read-only-profile.md)。

安全设置、审核及管理入口不再占用头像菜单，改由控制台侧栏访问。菜单保留悬停、点击、关闭及原有退出登录流程；图标作为装饰，不替代文本标签。

## 管理入口与条件

控制台侧栏集中展示管理导航，按当前平台角色过滤：

| 入口 | 可见角色 |
| --- | --- |
| 用户管理 `/admin/users` | `USER_ADMIN` 或 `SUPER_ADMIN` |
| 标签管理 `/admin/labels` | `SUPER_ADMIN` |
| 系统配置 `/admin/system-config` | `SUPER_ADMIN` |
| 命名空间管理 `/admin/namespaces` | `SUPER_ADMIN` |
| 审计日志 `/admin/audit-log` | `AUDITOR` 或 `SUPER_ADMIN` |

审核中心、治理与 GitHub 同步入口继续遵循各自现有可见条件；密码安全入口仅在 `canChangePassword === true` 时显示。上述条件只控制前端导航可见性，不授予后端权限。管理页面使用控制台布局，见[布局说明](014-console-scroll-layout.md)。

## 主要相关文件

- `web/src/shared/components/user-menu.tsx`、`web/src/shared/components/user-menu.test.tsx`：精简菜单、图标及交互断言。
- `web/src/pages/dashboard.tsx`、`web/src/app/layout.tsx`：侧栏管理入口与角色、账号能力过滤。
- `web/src/pages/dashboard.test.tsx`、`web/src/app/layout-console.test.tsx`：导航及布局相关断言。
- `web/src/i18n/locales/zh.json`、`web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：个人资料等导航文案。
- `docs/frontend-analytics-manifest.json`：菜单和侧栏入口的埋点来源。
