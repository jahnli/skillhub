# 避免 Flyway 迁移版本重号

日期：2026-12-02

Casdoor V132–V136 保留原脚本和校验和。命名空间令牌显式授权迁移使用 V137，SCIM 目录连接迁移使用 V138。两条迁移的 SQL 正文沿用原内容。

已执行 Casdoor V136 的数据库可按顺序执行新增迁移。如果数据库在其他分支执行过命名空间令牌或 SCIM 的原 V132、V133，升级前须备份并在副本上核对迁移历史和校验和，再制定转换方案。保持 Flyway 历史原样，按[部署文档](../../docs/09-deployment.md)处理不同脚本的版本冲突。

## 主要相关文件

- `server/skillhub-app/src/main/resources/db/migration/V137__explicit_namespace_token_grants.sql`
- `server/skillhub-app/src/main/resources/db/migration/V138__directory_connection_scim_users.sql`
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/db/NamespaceTokenGrantMigrationTest.java`
- `docs/09-deployment.md`
