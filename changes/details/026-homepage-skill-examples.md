# 首页示例 Skill 展示

日期：2026-12-05

## 首页静态预览

首页首屏预览固定展示 `@semi` 下的四个示例：`documentation-writer`（1.0.0）、`event-planner`（1.0.1）、`diagram-maker`（0.9.2）和 `sandbase`（0.1.17）。活动策划示例介绍方案、预算与应急预案，sandbase 示例介绍通过 MCP 接入 AI 模型与 API 工具；简介支持中文、英文、韩文和俄文。

预览保留示例说明，名称、版本及状态圆点来自前端静态数据，不表示当前环境已发布对应版本或已获取实时状态。点击首屏示例按该名称进入搜索；实际搜索结果由当前注册中心返回。

## Web 快速开始

Web 接入方式的模拟列表展示 `documentation-writer`、`event-planner` 和 `diagram-maker`，命名空间均为 `@semi`。该列表用于说明界面，不执行安装或发布操作。

## 相关文件

- `web/src/pages/landing.tsx`：首屏示例、固定版本与点击搜索。
- `web/src/shared/components/landing-quick-start.tsx`：Web 接入方式模拟列表。
- `web/src/i18n/locales/zh.json`、`web/src/i18n/locales/en.json`、`web/src/i18n/locales/ko.json`、`web/src/i18n/locales/ru.json`：示例简介。
