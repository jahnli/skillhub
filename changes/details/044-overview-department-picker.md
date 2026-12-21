# 044 数据总览部门筛选

审核员（`AUDITOR`）和超级管理员（`SUPER_ADMIN`）可在「数据总览」顶部按部门筛选。默认选中「全部部门」，选择后立即按部门 ID 更新当前日期范围内的统计。

- 可直接选择上级部门，也可展开选择下级部门。搜索结果显示上级路径，便于区分同名部门。选中后，筛选框显示从「全部部门」开始的完整路径。
- 「本部直属」和「未归属」是独立选项。「本部直属」只统计直属成员，不包含下级部门。
- 部门缺少上级或找不到上级时，直接列在「全部部门」下。名称缺失时显示部门 ID。
- 页面将当前界面语言传给 `@semi-intl/avatar` 的 `DepartmentTreeSelect`，由共享组件提供搜索、展开和无匹配结果提示。

## 相关文件

- 页面与统计范围见 `web/src/pages/admin/skill-overview.tsx` 和 `web/src/features/overview/model.ts`。
- 选择器和样式见 `web/src/features/overview/department-picker.tsx` 和 `web/src/pages/admin/skill-overview.css`。
- 翻译资源见 `web/src/i18n/locales/{zh,en,ko,ru}.json`。
- 同名部门、选中路径和独立筛选范围的测试见 `web/src/features/overview/department-picker.test.tsx`。
