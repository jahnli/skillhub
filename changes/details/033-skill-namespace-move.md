# 单个 Skill 的命名空间迁移

日期：2026-12-07，更新于 2026-12-28

仅允许在不同事业部的团队命名空间之间迁移。全局空间不显示迁移入口，也不能作为目标。此限制同样适用于超级管理员。

## 从详情页迁移

Skill 详情侧栏在「命名空间」下方、「收藏」上方显示整行浅红色「迁移命名空间」按钮。选择目标空间后，弹窗预览新安装坐标，并提醒原链接和安装坐标将失效。确认成功后进入新详情页；目标空间已有相同 Skill 标识时，页面显示冲突并保留原归属。

## 谁可以迁移

- 个人所有的 Skill 可由仍有维护权限的所有者迁入自己担任所有者或管理员的活跃团队。超级管理员也可执行迁移。迁入团队时，Skill 所有者须为目标团队成员。
- 空间所有的 Skill 仅允许超级管理员在团队间迁移。已指定维护人时，维护人须为目标团队成员。
- 查询目标和执行迁移均要求网页登录会话。来源、目标须为不同的活跃空间。隐藏、非活跃、目录托管、GitHub 同步或已有关联推广副本的 Skill 无法迁移。头像或版本待审、版本扫描中、推广或交接待处理时，须先完成相应流程。

## 坐标、权限与审计

迁移沿用 Skill ID 和标识，保留所有者、可见性设置、版本、包内容及收藏。原坐标没有重定向，分享和安装须改用新坐标。空间可见内容按目标空间成员资格授权，原空间的历史审核权限无法用于读取已迁走的文件。

套件按原 Skill ID、版本 ID 和包指纹核对成员，安装时使用当前坐标并重新校验访问权限。迁移成功记录 `SKILL_NAMESPACE_CHANGED` 审计事件，包含来源和目标空间；事务提交后异步更新搜索索引。

## 主要相关文件

- [生命周期说明](../../docs/14-skill-lifecycle.md)
- [详情页迁移弹窗](../../web/src/features/skill/skill-namespace-move-dialog.tsx)
- [迁移权限与冲突校验](../../server/skillhub-domain/src/main/java/com/iflytek/skillhub/domain/skill/service/SkillNamespaceMoveService.java)
- [迁移审计](../../server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillNamespaceMoveAppService.java)
- [套件成员解析](../../server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillSuiteAppService.java)
- [迁移接口测试](../../server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/portal/SkillNamespaceMoveControllerTest.java)
