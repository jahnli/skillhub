# 统一集团资产坐标

部门资产需要同时表达集团和部门归属。用户确认公共资产使用 `@semi/slug`，部门资产使用 `@semi/namespace/slug`，不兼容旧的 `@namespace/slug` 部门坐标。

统一原生 CLI、Web 展示/复制、套件清单及服务端返回的资产坐标。内部 namespace/slug、权限、资源 ID、HTTP 分段参数和 ClawHub 单 slug 协议保持各自的职责。
