# SkillHub 二开变更日志

已集成上游基线：`6d8d07c8aa47284c5705407c9cc91b627a6a278e`（由合并提交 `00755794d1ace7cede5d74af2ba50315fdd0de09` 引入）。本表记录相对该基线的本地定制。

| 编号 | 日期 | 说明 | 详情 |
| --- | --- | --- | --- |
| 001 | 2026-11-27 | 本地 Vite 代理保留 Casdoor 认证请求的浏览器主机和端口，并移除 `form_post` 回调适配和 PFX HTTPS 配置。容器端 Nginx 增大 API 响应头缓冲区，以容纳较长的 Casdoor 联合登出地址。 | [详情](details/001-casdoor-dev-callback.md) |
| 002 | 2026-11-29 | 本地开发支持自定义前端、后端和扫描服务端口；Windows 启动器复用当前后端，Scanner 独立入口支持 WSL 保活、回环网络和 Windows 健康核验，默认使用 8002 避开 Casdoor。 | [详情](details/002-dev-service-ports.md) |
| 003 | 2026-11-28 | 前端采用 Azure Sky 蓝色主题，统一亮暗模式的操作、导航、状态提示与内容表面配色；普通控件及卡片、弹窗、弹层分别使用共享圆角变量，并改善首页操作区和通知分类的小屏换行。 | [详情](details/003-azure-sky-theme.md) |
| 004 | 2026-11-28 | 登录页优先展示已配置的集团账号入口，可切换至密码或其他身份源。桌面品牌区使用水晶球展示五类 AI 资产。 | [详情](details/004-login-entry.md) |
| 005 | 2026-11-28 | 移除本地账号自助注册页面、公开接口及管理和部署开关。已有本地账号仍可按配置登录，外部身份首次登录沿用原准入策略。 | [详情](details/005-retire-self-registration.md) |
| 006 | 2026-11-29 | 移除本地账号自助找回密码入口和公开发码接口。忘记密码时须由管理员发起重置，旧自助验证码失效。 | [详情](details/006-admin-assisted-password-reset.md) |
| 007 | 2026-11-29 | 移除全站共享页脚中的品牌介绍、导航分组和版权信息，保留首页源码与文档入口。旧页脚配置仍保留，但不再控制页脚显示；埋点清单同步移除对应链接。 | `web/src/app/layout.tsx`、`web/src/app/layout-console.test.tsx`、`docs/frontend-analytics-manifest.json` |
| 008 | 2026-11-29 | GitHub 同步项许可证未确认仅提示警告，批准意见可选；待审版本的扫描结果未完整确认安全时，可在批量审核窗口确认批准，无需进入详情，扫描进行中仍禁止批准。 | [详情](details/008-review-warning-approval.md) |
| 009 | 2026-11-29 | 开源技能入口并入技能市场的 GitHub 同步标签，统一技能与仓库浏览，保留快照、下载和安装能力；旧链接保留原技能范围、页码及仓库上下文。 | [详情](details/009-github-market-entry.md) |
