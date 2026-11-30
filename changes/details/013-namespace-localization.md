# 命名空间名称与角色本地化

日期：2026-11-30

## 全局空间显示

「我的命名空间」列表及空间详情共享标题组件根据 `GLOBAL` 命名空间类型识别内置空间，并通过翻译资源显示名称和说明。各语言的内置空间名称统一显示为「semi」；中文说明为「平台级公共命名空间」，英文、韩文和俄文说明使用各自的翻译。详情头像的替代文字与显示名称一致。

团队命名空间继续展示用户自定义的名称和说明。本地化仅作用于上述展示入口，不修改命名空间类型、权限或治理规则。内置空间标识及存储引用已迁移为 `semi`，迁移与旧坐标兼容限制见[内置命名空间迁移](016-builtin-namespace-semi.md)。

## 中文角色与提示

中文翻译资源中的共享角色标签将 `OWNER`、`ADMIN`、`MEMBER` 分别显示为「所有者」「管理员」「成员」，供空间列表、成员管理等使用该翻译键的入口展示。创建空间、确认接受邀请及普通成员只读提示中的对应角色名称也使用中文。

接口角色枚举及 CSV 导入所需的 `MEMBER`、`ADMIN` 值保持不变。

## 主要相关文件

- `web/src/pages/dashboard/my-namespaces.tsx`：列表中全局空间名称和说明的本地化显示。
- `web/src/features/namespace/namespace-header.tsx`：空间详情标题、说明和头像替代文字。
- `web/src/i18n/locales/zh.json`：全局空间文案、中文角色标签及相关提示。
- `web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：全局空间名称与说明的对应翻译。
- `web/src/pages/dashboard/my-namespaces.test.ts`、`web/src/features/namespace/namespace-header.test.ts`：全局空间本地化、角色显示及团队自定义内容保留的回归断言。
- `docs/frontend-analytics-manifest.json`：同步详情标题组件中既有编辑入口的源码行号。
