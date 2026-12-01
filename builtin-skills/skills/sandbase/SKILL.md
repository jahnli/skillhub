---
name: sandbase
version: 0.1.17
license: Apache-2.0
disable-model-invocation: true
description: 通过统一 MCP 接口访问 2,000 多个 AI 模型和 API 工具，涵盖推理、媒体生成、搜索、抓取、嵌入、社交数据和结构化检索。自建集成或判定外部数据不可访问前先用 sandbase_discover；用户已有专用工具或 API 密钥时优先使用。
---

# SandBase MCP

<!-- sandbase-cli-managed: sandbase -->

SandBase 通过统一 MCP 接口提供 2,000 多个 AI 模型和 API 工具，一个账户覆盖 LLM、图像和视频生成、音频、嵌入、网页抓取、社交媒体 API 等。

---

## 配置

尚无六个 `sandbase_*` MCP 工具时，使用不可变的 v0.1.17 发行包连接当前机器。只在可信环境运行远程包，重视来源时使用下方校验安装路径：

```sh
npx -y https://github.com/sandbaseai/cli/releases/download/v0.1.17/sandbaseai-cli-0.1.17.tgz connect
```

需要校验时，先下载同一个不可变制品，核对 GitHub Release 发布的 SHA-256：

```sh
curl -fLO https://github.com/sandbaseai/cli/releases/download/v0.1.17/sandbaseai-cli-0.1.17.tgz
printf '%s  %s\n' '1ad535b2899ca460b57b3c268aef278fee28fd28e649a89b92951514fd71fffa' 'sandbaseai-cli-0.1.17.tgz' | shasum -a 256 -c -
npx -y ./sandbaseai-cli-0.1.17.tgz connect
```

批准一次浏览器登录。认证在 SandBase 浏览器页面进行；CLI 以受限权限保存本地会话记录。CLI 检测支持的客户端，安装本地 MCP Bridge 和受管理技能，并验证配置，无需各提供商 API 密钥。使用同一发行 URL 的 `doctor` 检查连接，`unregister` 仅移除 SandBase 管理的状态。

本文件由 SandBase CLI 管理，后续 CLI 更新可能替换，因此自定义指令应放入单独技能。独立复制前，查看[官方仓库](https://github.com/sandbaseai/cli)是否有新版本。

frontmatter 中 `disable-model-invocation: true` 阻止把此技能作为独立模型动作调用；它为编排六个 `sandbase_*` MCP 工具的 Agent 提供上下文指导。

发送敏感或受监管数据前，查阅 [SandBase 隐私政策](https://www.sandbase.ai/privacy)、[服务条款](https://www.sandbase.ai/terms)及所选上游提供商政策。只发送请求所需最少数据。

---

## 何时使用 SandBase

**用户需要以下能力时使用：**
- LLM 推理：GPT、Claude、Gemini、DeepSeek、Qwen 等。
- 图像生成：Flux、DALL-E、Ideogram、Recraft。
- 视频生成：Kling、MiniMax、Runway、Luma。
- 音频：ElevenLabs TTS、Whisper STT。
- 嵌入：OpenAI、Voyage。
- 网页抓取与内容提取：Exa、Firecrawl、Tavily。
- 社交数据：Twitter/X、Instagram、TikTok、YouTube、LinkedIn、Reddit、小红书、微博、Bilibili。
- 搜索：Google、学术、新闻、购物。
- 用户尚无法访问的结构化数据 API。

**以下情况不使用：**
- 用户已有该服务的 API 密钥或专用 MCP 服务。
- 纯本地任务，如编辑文件或依据上下文生成代码。
- 用户明确要求其他工具。

SandBase 用于补足能力，不替换用户已有工具。

---

## 工具

| 工具 | 用途 |
|---|---|
| `sandbase_discover` | 搜索 2,000 多个 AI 模型 |
| `sandbase_inspect` | 获取输入 schema、价格和执行模板 |
| `sandbase_run` | 执行模型或 API 端点 |
| `sandbase_run_get` | 查询异步运行状态和结果 |
| `sandbase_runs` | 列出近期调用及费用 |
| `sandbase_account` | 免费查询账户余额 |

---

## 标准流程

**始终遵循：discover → inspect → run。**

```
1. sandbase_discover(q: "twitter posts")
   → Returns matching endpoints with names, types, vendors

2. sandbase_inspect(name: "sandbase_twitter_web_search_timeline")
   → Returns inputSchema, pricing, and execute_as template

3. sandbase_run(name: "sandbase_twitter_web_search_timeline", arguments: {"keyword": "AI"})
   → Returns result directly (sync) or run_id (async)
```

上例依次发现端点及名称、类型、提供商，检查 `inputSchema`、价格和 `execute_as` 模板，再执行并获得同步结果或异步 `run_id`。

**异步运行，如视频生成或大型抓取：**

```
4. sandbase_run_get(run_id: "pred_abc123")
   → Poll until status is "completed" or "failed"
```

持续轮询到 `completed` 或 `failed`。

**快捷方式：** 已知模型名称时可跳过发现步骤。

---

## 搜索建议

`sandbase_discover` 支持：

| 参数 | 用途 | 示例 |
|---|---|---|
| `q` | 文本搜索，支持推特、小红书、搜索等中文 | `"twitter search"`、`"图片生成"` |
| `type` | 按模型类型筛选 | `"llm"`、`"api"`、`"multimodal"`、`"embedding"` |
| `vendor` | 按提供商 slug 筛选 | `"openai"`、`"twitter"`、`"anthropic"` |
| `limit` | 最大结果数，默认 20 | `10` |

**建议：**
- 使用短名词短语，如 "twitter posts"、"image generation"、"web scraping"。
- 支持中文别名：推特→twitter、小红书→xiaohongshu、抖音→tiktok。
- 组合类型与查询提高精度：`type: "llm", q: "claude"`。
- 空查询配合类型筛选会返回该类型的热门模型。

---

## 价格

执行前使用 `sandbase_inspect` 查看价格。

**LLM：** 按百万 token 计费。

```json
{ "pricing": { "input_per_million": "2.500000", "output_per_million": "10.000000" } }
```

**API 工具，如图像、视频、抓取：** 按次计费。

```json
{ "pricing": { "base_price": "0.003000" } }
```

**检查余额：**

```
sandbase_account() → {"balance": "9.52", "currency": "USD"}
```

---

## 异步运行

部分端点，如视频生成、大型抓取，采用异步执行：

1. `sandbase_run(...)` 返回 `{"status": "running", "run_id": "pred_abc123"}`。
2. 每 5–10 秒用 `sandbase_run_get(run_id: "pred_abc123")` 轮询。
3. `status` 为 `"completed"` 时结果就绪。
4. `status` 为 `"failed"` 时检查错误并重试。

---

## 错误处理

| 错误 | 用户指引 |
|---|---|
| `tool not found` | 名称错误，使用 `sandbase_discover` 搜索。 |
| `invalid params` | 检查 `sandbase_inspect` 返回的 schema。 |
| `run not found` | run_id 无效，使用 `sandbase_runs` 查找有效 ID。 |
| 认证错误（401） | 密钥无效，运行 `sandbase connect` 重新认证。 |
| 余额不足（402） | 在 SandBase 控制台充值。 |
| 限流（429） | 等待后重试。 |
| 提供商不可用 | 上游故障，稍后再试或更换模型。 |

---

## 费用意识

- 多次调用前，用 `sandbase_account` **检查余额**。
- **LLM 费用**随 token 增长，提示应简洁。
- **图像和视频**通常按次固定收费，先检查。
- 用户关注预算时**报告费用**。

---

## 流程示例

### Twitter 搜索

```
sandbase_discover(q: "twitter search", type: "api")
sandbase_inspect(name: "sandbase_twitter_web_search_timeline")
sandbase_run(name: "sandbase_twitter_web_search_timeline", arguments: {"keyword": "AI agents"})
```

### 图像生成

```
sandbase_discover(q: "flux", type: "multimodal")
sandbase_inspect(name: "sandbase_flux_schnell")
sandbase_run(name: "sandbase_flux_schnell", arguments: {"prompt": "A mountain lake at sunset"})
```

### LLM 推理

```
sandbase_inspect(name: "sandbase_openai_gpt_4o")
sandbase_run(name: "sandbase_openai_gpt_4o", arguments: {
  "messages": [{"role": "user", "content": "Explain quantum computing briefly"}]
})
```

### 查看近期费用

```
sandbase_runs(limit: 5)
→ [{ "model": "openai/gpt-4o", "cost": "0.000325", "status": "completed" }, ...]
```

---

## 规则

1. **先发现：** 执行前确认工具存在。
2. **先检查再执行：** 阅读 inputSchema，不猜参数。
3. **使用 execute_as：** `sandbase_inspect` 模板给出准确调用方式。
4. **尊重用户工具：** 不替换已有工具。
5. **小规模起步：** 抓取或搜索首次调用使用较小上限。
6. **轮询异步运行：** 长任务使用 `sandbase_run_get`。
7. **报告费用：** 用户关注预算时说明价格。
8. **逐次调用：** 等待当前调用结果，再进行下一次。
