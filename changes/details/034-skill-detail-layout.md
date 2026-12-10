# Skill 详情标题与侧栏操作布局

日期：2026-12-10

## 标题与元信息

详情顶部的命名空间、状态和可见性标签等高。Skill 图标为 56px，坐标及复制按钮与标题沿基线排列，窄屏时可成组换行。发布者展示见[发布者头像与资料](017-skill-publisher-display.md)。

## 侧栏操作

侧栏信息卡片以两列排列操作：收藏在左、订阅在右，下一行为分享和「安装到 Agent」。收藏和订阅仍仅在允许交互且详情未重新获取时显示；分享入口保留，Agent 安装按钮在未选中版本、归档、版本不可安装或版本号不支持时禁用。

评分已移除，数据迁移及兼容要求见[评分移除](042-remove-skill-ratings.md)。操作组下方的点赞按钮、头像与资料卡见[Skill 点赞](043-skill-likes.md)。

分享和 Agent 安装使用共享 outline 小号按钮，长文案可换行、按钮随内容增高。Agent 安装复制成功后的中文按钮和无障碍名称均为「指令已复制」。分享仍复制资产坐标、简介和详情链接；Agent 安装仍复制包含接入指南、坐标及版本的指令。

标签管理面板移至安装卡片之后、所属套件之前，继续按原管理权限显示。安装卡片的条件及顺序见索引 031；当前标签名称的简化展示见索引 036。

## 相关文件

- `web/src/pages/skill-detail.tsx`、`web/src/pages/skill-detail.test.tsx`：标题、操作分组、标签管理位置与相关布局断言。
- `web/src/features/skill/share-button.tsx`、`web/src/features/skill/install-for-agent-button.tsx`：共享按钮、复制反馈和禁用条件。
- `web/src/i18n/locales/zh.json`：中文复制成功提示。
- `docs/frontend-analytics-manifest.json`：同步组件及源码行号，保留事件标识。
