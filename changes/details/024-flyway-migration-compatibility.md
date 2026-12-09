# 避免 Flyway 迁移版本重号

日期：2026-12-09

Casdoor V132–V136 保留原脚本和校验和。命名空间令牌显式授权迁移使用 V137，SCIM 目录连接迁移使用 V138。两条迁移的 SQL 正文沿用原内容。

已执行 Casdoor V136 的数据库可按顺序执行新增迁移。如果数据库在其他分支执行过命名空间令牌或 SCIM 的原 V132、V133，升级前须备份并在副本上核对迁移历史和校验和，再制定转换方案。保持 Flyway 历史原样，按[部署文档](../../docs/09-deployment.md)处理不同脚本的版本冲突。

V139–V145 的技能归属与员工资料迁移同样保留原文件和校验和。后续企业身份与默认入会迁移使用 V146–V161，对应上游 V135–V150；只调整新增脚本文件名，SQL 正文不变。已有本分支 V145 数据库按顺序升级；已在其他分支执行同号异义迁移的数据库须单独核对转换路径，不能直接套用或使用 `repair`。完整映射见部署文档的数据迁移表。

## 主要相关文件

- `server/skillhub-app/src/main/resources/db/migration/V137__explicit_namespace_token_grants.sql`
- `server/skillhub-app/src/main/resources/db/migration/V138__directory_connection_scim_users.sql`
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/db/NamespaceTokenGrantMigrationTest.java`
- `docs/09-deployment.md`
