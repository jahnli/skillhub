# 设计

- `semi` 是唯一集团前缀，也是现有公共命名空间 slug。公共空间省略重复的空间段；部门空间保留空间段。
- 原生完整坐标仅接受 `@semi/slug` 和 `@semi/namespace/slug`。拒绝 `@eed/slug`、多余层级、空段及重复公共段 `@semi/semi/slug`。保留裸技能名和 `--namespace` 组合；ClawHub 的 `namespace--slug` 是独立兼容协议，不作为原生完整坐标。
- 格式化与解析集中到 CLI/Web 共享函数；Java 领域共享格式化由套件及应用层使用。套件清单输入使用同一新规则。
- 不迁移数据库 namespace、现有 HTTP 路由或本地安装目录。内部套件 ownership 标识保持稳定，避免让显示格式变化破坏已安装资源管理。
- 所有命令提示、复制、分享、套件清单及当前使用文档同步更新。历史发布日志和已归档设计不追溯改写。
- 本次只改变坐标值及消费逻辑，没有 DTO 结构变化，不手工编辑生成类型。

工程依据：`.trellis/spec/cli/index.md`、`frontend/index.md`、`frontend/directory-structure.md`、`frontend/quality-guidelines.md`、`backend/api-contracts.md`、`backend/directory-structure.md`、`backend/quality-guidelines.md`、`testing/index.md` 及前后端测试正文；业务依据 `docs/00-product-direction.md`、`docs/07-skill-protocol.md`。旧文档两段部门坐标由本次用户确认的新契约替代。
