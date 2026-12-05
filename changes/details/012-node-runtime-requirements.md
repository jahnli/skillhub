# Node.js 默认版本与前端支持范围

日期：2026-12-04

仓库根目录 `.nvmrc` 使用 `24`，供 nvm 开发环境选择默认主版本；前端 `web/package.json` 的 `engines.node` 为 `^22.18.0 || ^24.11.0`，即支持 Node.js 22.18+（22.x）或 24.11+（24.x）。其他主版本不在前端声明的支持范围内。

`.nvmrc` 仅选择主版本，不保证已安装的 Node.js 24 满足最低小版本；前端开发需同时核对依赖声明。README、贡献说明与开发工作流同步该要求，pnpm 版本继续以 `web/package.json` 为准。

## 相关文件

- `.nvmrc`、`web/package.json`：默认主版本与前端运行时支持范围。
- `README.md`、`README_zh.md`、`CONTRIBUTING.md`、`docs/dev-workflow.md`：开发环境与贡献要求。
