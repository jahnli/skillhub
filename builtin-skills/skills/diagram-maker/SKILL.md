---
name: diagram-maker
description: 为概念、架构、流程、数据流和白板创建独立 SVG/HTML 或可编辑 Excalidraw 图表。
version: 1.0.0
license: MIT
---

# 图表制作

生成图表文件，而非只用文字描述。选择一种输出模式：

- `clean-svg`：教学概念、物理系统、流程、生命周期、简单数据流。
- `architecture-svg`：软件、云和基础设施拓扑，服务、数据库、队列、信任区域。
- `excalidraw`：可编辑的手绘白板、流程图、时序图、架构草图。

模式选择：

- 要求可编辑或协作：选择 Excalidraw。
- 要求精致、独立的浏览器输出：选择 SVG/HTML。
- 涉及基础设施组件的软件架构：选择架构 SVG。
- 科学、产品、流程、概念图、物理对象：选择简洁 SVG。
- 不确定时，只有格式确实重要才简短询问，否则选择简洁 SVG。

工作流程：

1. 提取节点、分组、标签和有向关系。
2. 先选布局：从左到右、自上而下、中心辐射、泳道、分层堆叠或时序。
3. 标签简短，优先 5–9 个主要元素，避免拥挤。
4. 在请求路径生成文件。未给路径时，在当前目录使用 `diagram.html` 或 `diagram.excalidraw`。
5. 默认不覆盖已有文件。选择未占用的后缀名称，如 `diagram-2.html`，或先询问是否替换。
6. 条件允许时，打开或解析输出以验证语法。

SVG/HTML 规则：

- 单个独立 `.html` 文件，内联 CSS 和 SVG。
- 不使用外部字体、JS、图片、渐变、发光效果、装饰色块或远程资源。
- 使用具有语义的颜色，而非彩虹序列：中性、输入、处理、存储、外部、风险。
- 先绘制连线，再绘制节点，使箭头位于方框后方。
- 每条连线路径设置 `fill="none"`，有方向时使用箭头标记。
- 方框内文字留出 24px 内边距，不能贴边。
- 仅在符号或颜色含义不明显时添加图例。

SVG 模板：

使用 `references/svg-template.md` 作为外层结构，替换 `<!-- SVG -->`。

Excalidraw 规则：

- 保存包含 `type`、`version`、`source`、`elements` 和 `appState` 的 `.excalidraw` JSON。
- 形状标签使用绑定文本，不使用非标准 `label` 属性。
- 在 elements 数组中，绑定文本紧跟其容器。
- 带标签形状最小为 120x60，正文最小 16px。
- 使用粗糙度 `1`、`fontFamily: 1` 和简单填充。

具体 Excalidraw 元素片段见 `references/excalidraw-patterns.md`。
