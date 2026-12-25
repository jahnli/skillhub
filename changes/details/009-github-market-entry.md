# GitHub 技能与仓库统一市场入口

日期：2026-12-19

## 入口与内容范围

原独立“开源技能”页面并入“技能市场 → GitHub 同步”，在该来源下提供“技能”和“仓库”两种浏览视图，桌面及移动导航移除重复入口。来源选项依次为「全部来源」「平台 Skills」「GitHub 同步」；未指定来源和命名空间时默认选中「平台 Skills」，选项顺序不决定默认来源。URL 显式指定的来源及已有命名空间搜索规则继续生效。

技能视图沿用市场的可见范围和查询方式，展示当前用户可见的已发布 GitHub 同步技能，包括其有权访问的团队同步技能，支持关键词、命名空间、标签、收藏和排序。卡片统一使用市场样式；版本带同步修订号时展示修订号，否则仍展示版本号。

仓库视图继续仅展示 `@github` 公共目录，并显示范围提示；团队同步技能通过技能视图查看。仓库模式隐藏仅适用于技能的标签、收藏和排序控件，主搜索框用于搜索仓库。

## 来源数量徽章

技能视图的三个来源按钮在右上角显示当前用户可见的 Skill 总数。数量随已提交的关键词、命名空间、公开范围和标签更新，翻页或继续加载不改变计数范围。「仅看收藏」隐藏来源选择，仓库视图保留来源按钮但不显示技能数量。

三个徽章等高等宽，两位数以内为 20 × 20 px，超过两位时按最长数字一起加宽。选中项以主色突出，点击数字与点击所属来源按钮效果相同。已确认的零值显示为 `0`，尚无可用总数时隐藏对应徽章。

平台与 GitHub 两类互斥。页面先读取列表总数，再按相同筛选条件查询另一来源的第一页，每页只取一条，使用响应中的总数计算其余两项。选中「全部来源」时补查 GitHub 并用总数减去 GitHub 数得到平台数。全部来源为零时直接显示三个零，省去补查。补查无可用结果，或 GitHub 数大于全部来源总数时，仅显示当前来源的已知总数。

## 仓库功能与导航

仓库浏览继续使用原有查询和操作组件，保留仓库列表搜索与分页、仓库详情、成员技能搜索与分页、快照历史及对比、快照归档下载，以及安装、检查和升级命令清单。查看快照中的技能时保留固定版本及返回仓库的上下文。

在市场内打开仓库、切换快照或历史分区时，将仓库、成员搜索、快照及页码保存在 URL 中；返回列表保留原仓库搜索和列表页码。切换来源或回到技能视图时清理仓库详情状态。后台同步、审核及权限规则沿用原实现。

## 旧链接与列表加载

旧 `/github` 地址兼容跳转至 `/search` 的 GitHub 同步来源：

- 旧技能链接继续限定 `@github`，保留关键词、原支持的排序及指定页码。
- 旧仓库链接保留仓库搜索、列表与成员页码、仓库 ID、成员搜索、快照及历史分区。
- 无效页码回退为第一页，无效资源 ID 被丢弃；仓库参数仅在 GitHub 仓库视图下生效。

技能列表采用市场的连续加载方式；带页码的链接从指定页开始，支持加载前后页或在保留筛选条件的情况下返回第一页。加载前页失败时保留已展示结果，并提供对应重试；尚有前页未加载时，不提示已展示全部技能。返回技能列表沿用市场的缓存和滚动位置恢复机制。

## 主要相关文件

- `web/src/app/layout.tsx`、`web/src/app/router.tsx`、`web/src/features/search/market-route-search.ts`：统一导航、市场参数及旧地址跳转。
- `web/src/pages/search.tsx`、`web/src/features/search/market-search-controls.tsx`、`web/src/features/search/use-market-skills.ts`：视图切换、筛选、分页链接与连续加载。
- `web/src/features/github-sync/github-repository-results.tsx`：市场内的仓库、成员、快照及返回导航；安装和下载继续复用该目录下的原组件。
- `web/src/features/skill/skill-card.tsx`、`web/src/i18n/locales/`：同步修订号展示及四种语言的范围提示和前页加载文案。
- `web/src/features/search/market-search-controls.test.tsx`、`web/src/pages/search.test.tsx`、`web/src/features/search/use-market-skills.test.tsx` 覆盖来源徽章等宽、零值、筛选参数与计数回退。
- `web/src/features/search/use-market-skills.test.tsx`、`web/src/pages/search-infinite.test.tsx`、`web/src/features/github-sync/github-repository-results.test.tsx`：页码请求、缓存隔离、前页失败恢复及仓库导航回归覆盖。
- `docs/08-frontend-architecture.md`、`docs/skillhub/guide/cli.md`、`docs/skillhub/en/guide/cli.md`、`openspec/changes/add-github-skill-sync/specs/github-source-management/spec.md`：市场入口、仓库安装说明与行为契约。
- `docs/frontend-analytics-manifest.json`：移除独立导航和页面埋点，更新市场内实际入口的来源记录。
