# CLI 输出语言自动选择

日期：2026-12-08

## 覆盖范围

`ai-asset` 与 `skillhub` 两个 CLI 入口的帮助、命令及参数说明、交互问题与键盘操作提示、登录授权进度、操作结果、状态、警告和错误支持简体中文与英文。安装、删除、发布、查询、升级、Suite、命名空间同步及健康诊断沿用各自操作流程，只在面向用户的展示环节选择语言。[访问拒绝时的登录引导](037-cli-access-login-guidance.md) 同样跟随所选语言。

## 选择顺序与回退

1. 全局参数 `--lang auto|zh|en`，可放在命令前或后。
2. 非空的 `AI_ASSET_LANG` 环境变量。
3. `LC_ALL`、`LC_MESSAGES`、`LANG` 中第一个非空的终端语言设置。
4. 操作系统语言：Windows 用户界面语言、macOS 首选界面语言，其他平台使用运行时区域设置。
5. 检测失败或语言不支持时使用英文。

`--lang auto` 跳过 `AI_ASSET_LANG`，从终端语言继续检测；环境变量本身为 `auto` 时也按终端及系统语言选择。所有 `zh` 区域（包括繁体中文区域）统一输出简体中文，其他语言暂用英文，`C` 和 `POSIX` 选择英文。终端已明确设置的语言优先于桌面语言。

系统语言查询在同一进程内缓存；Windows 与 macOS 的外部查询设置 2 秒超时，Windows 查询隐藏辅助窗口。查询失败后尝试运行时区域设置，仍失败则回退英文。`--lang` 缺少值、值无效或重复指定时沿用参数错误退出码 `5`；不支持的环境语言值则回退英文。

例如 `ai-asset help install --lang zh` 显示中文帮助，`ai-asset login --lang en` 使用英文提示。PowerShell 可用 `$env:AI_ASSET_LANG = 'en'` 设置环境覆盖。

## 数据与兼容边界

- 命令名、参数名、Skill 坐标、标识、路径、授权码及用户撰写的描述等内容保持原值。
- 服务层保留规范诊断，在人类输出边界匹配完整且已登记的模板后翻译；未知服务端和包管理器消息保留原文。
- `--json` 的字段、错误码、诊断值及事件内容保持既有契约，不随语言改变；stdout/stderr 分工和退出码保持不变。

## 主要相关文件

- [语言检测](../../cli/src/platform/locale.ts)：环境优先级、系统语言读取与回退。
- [展示翻译](../../cli/src/shared/i18n.ts)、[展示文案](../../cli/src/shared/messages.ts)、[诊断文案](../../cli/src/shared/diagnostic-messages.ts)、[交互标签](../../cli/src/shared/prompt-labels.ts)：模板、插值、诊断及交互提示。
- [CLI 入口](../../cli/src/index.ts)、[命令实现](../../cli/src/commands/)、[错误输出](../../cli/src/shared/output.ts)、[Agent 目标选择](../../cli/src/agents/resolver.ts)：帮助、参数与人类输出的翻译入口。
- [CLI 使用说明](../../cli/README.md)：语言设置、示例与兼容范围。
- [语言子进程测试](../../cli/test/integration/language-output.test.ts)、[检测单元测试](../../cli/test/unit/platform/locale.test.ts)、[翻译单元测试](../../cli/test/unit/shared/i18n.test.ts)：选择顺序、帮助与诊断、数据保留及 JSON 一致性。

## 验证与分发

当前 CLI 全量测试 1152 项通过、9 项跳过、0 项失败；lint、类型检查及构建通过。构建产物的 Node 冒烟检查覆盖中英文帮助、JSON 错误一致性及本机 Windows `zh-CN` 自动识别。登录测试使用本地模拟注册中心，不代表真实服务端 OAuth 授权验收。

本项记录源码行为，不表示新版 CLI npm 包已发布。
