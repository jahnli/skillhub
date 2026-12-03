# Web 发布页的私有选项仅限超级管理员

日期：2026-12-03

## 发布权限

- Web 发布页仅为拥有平台角色 `SUPER_ADMIN` 的用户提供可选的「私有」。普通用户和技能管理员可以选择公开或仅命名空间，仍须通过既有发布权限和审核检查。
- 编辑已有私有 Skill 时，非超级管理员看到表单中的原可见性和权限提示。上传新版本前须主动选择允许的范围。仅保存头像沿用头像流程。
- `POST /api/web/skills/{namespace}/publish` 及其 `/api/v1/skills/{namespace}/publish` 别名按当前请求主体的角色校验。其他角色提交 `PRIVATE` 返回 HTTP 403，拒绝发生在发布和头像写入前。
- CLI 与兼容接口的私有候选上传沿用各自的角色、Token 能力和生命周期规则。具体发布与审核条件见[生命周期文档](../../docs/14-skill-lifecycle.md#41-首次上传)。

## 主要相关文件

- `web/src/pages/dashboard/publish.tsx`、`web/src/pages/dashboard/publish-display-name.test.tsx` 覆盖选项显示、已有私有值和提交控制。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/SkillPublishAppService.java` 校验 Web 发布请求主体的角色。
- `server/skillhub-app/src/test/java/com/iflytek/skillhub/controller/portal/SkillPublishControllerTest.java` 验证超级管理员发布和其他角色提交私有值时的 403 响应。
