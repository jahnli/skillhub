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

### Requirement: 套件成员按各自的目标空间发布
服务端 SHALL 对 Bundle 中新建或更新的每个 Skill 独立校验发布权限和目标空间，保留安全扫描。

#### Scenario: 团队成员上传共享版本
- **WHEN** 成员向自己的 TEAM 空间提交允许的 PUBLIC 或 NAMESPACE_ONLY 版本，且具备提交能力
- **THEN** 扫描期间不进入人工待审列表，当前扫描为 SAFE 且资格复核通过后由系统批准，更新发布指针并记录审计
- **AND** 上传人同时加入 semi 不影响判定，既有待审任务不追加资格

#### Scenario: 自动批准条件不满足
- **WHEN** 当前扫描发现风险、最终失败或成员失去发布资格
- **THEN** 不自动发布，转入原有人工处理流程并至多发送一次待审通知

### Requirement: 保留其他来源处理
服务端 SHALL 保留 GitHub 同步、内置初始化、其他 Bundle 成员和历史版本重新发布的扫描与审核规则。

#### Scenario: 同步共享版本
- **WHEN** GitHub 同步在扫描器启用时创建版本
- **THEN** 保留 GITHUB_SYNC 审核任务并触发扫描，不直接发布

#### Scenario: 同步时扫描器未启用
- **WHEN** GitHub 同步尝试创建版本且扫描器未启用
- **THEN** 拒绝创建版本和审核任务
