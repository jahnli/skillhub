# 审核警告与人工批准

日期：2026-11-29

## 许可证警告

GitHub 同步审核中的许可证缺失、未识别或无法预览仅显示警告，目录空间和团队空间使用相同规则。具有现有审核权限的审核者可单项或批量批准，批准意见可选；驳回仍须填写原因。批准保留原始许可证证据及其状态，不自动标记为已识别。

## 批量审核

审核列表的批量通过窗口允许有权审核人直接确认待审版本，即使安全扫描报告缺失、未完整确认安全或包含风险结论。预检查显示警告，审核者无需逐项进入详情处理。批准沿用原人工审核与审计链路，不修改扫描结论、发现项或历史记录。

扫描进行中仍禁止批准；任务和版本须处于待审状态。权限、最新来源目标校验及同一技能已有更新版本发布时的批量限制继续生效。提交时会重新检查条件，预检查可操作不保证最终全部成功。

## 主要相关文件

- `server/skillhub-app/src/main/java/com/iflytek/skillhub/listener/GithubSyncReviewResolutionListener.java` 保留来源复核，移除许可证处理依据的必填限制。
- `server/skillhub-app/src/main/java/com/iflytek/skillhub/service/BatchReviewAppService.java` 定义批量预检查警告及执行条件。
- `web/src/pages/dashboard/review-detail.tsx` 与 `web/src/features/review/batch-review.tsx` 展示警告并提供人工批准入口。
- 完整批量语义见 [批量审核说明](../../docs/15-batch-review.md)，GitHub 同步审核见 [管理接口说明](../../docs/api/github-sync-admin.md)。
