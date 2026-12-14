## ADDED Requirements

### Requirement: 普通上传按可见性生效
服务端 SHALL 按调用入口识别普通上传，保留上传权限、包校验、警告确认及变更可见性所需权限。

#### Scenario: 普通上传共享版本
- **WHEN** Web、CLI 或兼容接口通过校验并提交 PUBLIC 或 NAMESPACE_ONLY 的单个 Skill
- **THEN** 版本直接成为 PUBLISHED，更新 latest 并发出发布事件，不创建包审核任务，不依赖或触发扫描

#### Scenario: 普通上传私有候选
- **WHEN** 普通用户通过允许私有候选的入口上传 PRIVATE 版本
- **THEN** 版本保持 UPLOADED，不创建包审核或扫描任务，仍按原权限确认发布

### Requirement: 保留其他来源处理
服务端 SHALL 保留 GitHub 同步、内置初始化、Bundle 和历史版本重新发布的扫描与审核规则。

#### Scenario: 同步共享版本
- **WHEN** GitHub 同步在扫描器启用时创建版本
- **THEN** 保留 GITHUB_SYNC 审核任务并触发扫描，不直接发布

#### Scenario: 同步时扫描器未启用
- **WHEN** GitHub 同步尝试创建版本且扫描器未启用
- **THEN** 拒绝创建版本和审核任务
