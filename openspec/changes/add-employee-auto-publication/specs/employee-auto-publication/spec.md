## ADDED Requirements

### Requirement: 普通上传按可见性生效
服务端 SHALL 按调用入口识别普通上传，保留上传权限、包校验、警告确认及变更可见性所需权限。

#### Scenario: 普通上传内置空间共享版本
- **WHEN** Web、CLI 或兼容接口向系统内置 semi（GLOBAL）提交 PUBLIC 或 NAMESPACE_ONLY 的单个 Skill，包括管理员提交和更新
- **THEN** 版本进入 PENDING_REVIEW，创建版本审核任务并通知平台审核人，不触发扫描，不切换已发布版本或发出发布事件

#### Scenario: 平台管理员决定
- **WHEN** 有权审核的 SKILL_ADMIN 或 SUPER_ADMIN 批准全局版本，且自审仅限 SUPER_ADMIN
- **THEN** 版本成为 PUBLISHED，应用申请的可见范围、展示信息和 latest，发出发布事件并保留审核记录

#### Scenario: 拒绝全局版本
- **WHEN** 平台管理员拒绝全局版本
- **THEN** 本次版本成为 REJECTED，已有发布版保持不变

#### Scenario: 普通上传其他空间共享版本
- **WHEN** Web、CLI 或兼容接口通过校验并向非 GLOBAL 空间提交 PUBLIC 或 NAMESPACE_ONLY 的单个 Skill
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
