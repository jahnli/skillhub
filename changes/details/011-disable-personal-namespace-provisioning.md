# 默认关闭个人空间自动创建

日期：2026-11-29

## 默认行为

后端 `skillhub.namespace.personal-provisioning.enabled` 的应用配置和 Java 配置默认值均改为 `false`。首次外部身份登录、管理员审批或解封触发账号激活时，默认不再自动为用户创建个人空间。

已有空间、成员和技能保留，不自动迁移或删除。本次变更不自动为用户分配组织或部门空间，也不改变现有空间的成员管理、邀请和技能可见性规则。

## 部署与显式开启

集团部署保持开关未设置或设为 `false`。后端进程若显式配置 `SKILLHUB_NAMESPACE_PERSONAL_PROVISIONING_ENABLED=true`，仍会启用自动创建，因此升级时需检查现有覆盖配置。运行环境变量修改后需重启后端才能生效；本条不表示已部署。

显式开启时沿用原激活事件机制，仅为符合条件的账号创建空间：跳过系统账号和已拥有团队空间的用户，不批量回填已有账号。创建失败不回滚账号激活。

## 草稿边界

当前创作草稿仍通过 authoring API 保存，创建时要求选择本人有权限的命名空间。独立的「我的草稿」Web 页面及不依赖空间的草稿保存尚未实现，不属于本次已完成能力。

## 主要相关文件

- `server/skillhub-app/src/main/resources/application.yml`：环境变量回退值改为关闭。
- `server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/namespace/PersonalNamespaceProvisioningProperties.java`：Java 配置默认关闭，保留显式开启能力。
- `server/skillhub-domain/src/test/java/com/iflytek/skillhub/domain/namespace/PersonalNamespaceProvisioningServiceTest.java`：默认关闭时不访问空间和用户仓储、不创建空间的断言，以及显式开启后的既有行为覆盖。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/config/PersonalNamespaceProvisioningConfigurationTest.java`：加载实际应用 YAML，检查默认关闭及显式开关绑定。
- `docs/2026-08-13-personal-namespace-provisioning.md`：默认值、已有数据、组织分配和草稿边界说明。
