# 精简全站页脚与首页底部

日期：2026-12-03

## 访客可见行为

- 全站公共布局移除共享页脚内的品牌介绍、导航分组和版权信息。
- 首页移除「为团队和企业而建」区块及其自托管部署示意图和能力卡片，同时移除「构建团队自己的 Skill Registry」区块及「查看源码」「查看文档」按钮。默认布局以「最新发布」区块收尾。
- 埋点清单同步移除首页两处链接的点击事件。

## 设置与兼容

站点外观设置移除企业介绍和底部引导的显示开关。既有 `enterprise`、`cta` 和 `footer` 设置值仍可保留，公开首页和公共布局不会用它们恢复已移除的区块。

## 主要相关文件

- `web/src/app/layout.tsx`、`web/src/app/layout-console.test.tsx` 负责公共布局与页脚断言。
- `web/src/pages/landing.tsx`、`web/src/pages/landing-presentation.test.tsx` 负责首页布局及旧配置的兼容断言。
- `web/src/features/site-presentation/site-presentation-settings.tsx`、`web/src/features/site-presentation/site-presentation-settings.test.tsx` 负责后台开关与测试。
- `docs/frontend-analytics-manifest.json` 记录仍在使用的埋点。
