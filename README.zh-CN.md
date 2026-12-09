<p align="center">
  <img src="public/icon/128.png" alt="SideBuddy" width="96" height="96" />
</p>

# SideBuddy

[English](README.md) | **简体中文**

> 自带密钥的 Edge / Chrome 边栏 AI 助手。读取当前网页、划词提问、保留本地会话，用你自己的 OpenAI、Anthropic 或 Gemini Key。

SideBuddy 是一个独立的 Manifest V3 浏览器扩展。

![SideBuddy 边栏](docs/screenshots/sidepanel.png)

## 功能

- **按标签页独立边栏**：点击扩展图标打开或关闭当前标签页的 `chrome.sidePanel`。切到其他标签页时边栏隐藏，切回时恢复该标签页的对话、草稿和页面上下文；可在设置中关闭，改为跨标签页共享同一侧边栏。
- **四种原生协议**：基于 Vercel AI SDK 7 的 `streamText`，统一接入 OpenAI Responses、OpenAI Chat Completions、Anthropic Messages 和 Gemini。
- **BYOK**：API Key 只保存在本机扩展存储；可选择“仅本次会话”，浏览器重启后自动清除。
- **当前页上下文**：按会话开启“读取此页”，使用 Readability + Turndown 提取正文；默认关闭，发送时才读取。
- **划词工具**：选中网页文字后可提问、翻译、总结、改写或解释；动作只预填输入框，不会自动扣费。
- **浮动球**：网页中可拖动的 SideBuddy 入口，会自动吸附左右边缘并跟随页面宽度变化；可在设置中关闭。
- **本地历史**：IndexedDB 保存会话和消息，支持搜索、重命名、删除和清空。
- **提示词库**：内置总结、翻译、改写、解释、行动项提取等提示词，可添加自定义模板。
- **全页聊天窗口**：把同一套聊天界面打开为可调整大小的独立窗口，自动记住上次宽高，并与边栏共享历史。
- **无遥测**：没有账号、没有开发者服务器、没有分析统计、没有远程代码。

## 安装

### 从源码加载（当前方式）

```powershell
pnpm install
pnpm build
```

#### Microsoft Edge

1. 打开 `edge://extensions`
2. 开启右上角“开发人员模式”
3. 点击“加载解压缩的扩展”，选择 `.output/chrome-mv3`
4. 将 SideBuddy 固定到工具栏；点击图标即可打开边栏

> Edge 自己的“边栏”按钮和扩展边栏不是同一个入口。SideBuddy 使用扩展图标、快捷键 `Ctrl+Shift+Y`、右键菜单或网页浮动球打开。

#### Google Chrome

1. 打开 `chrome://extensions`
2. 开启右上角“开发者模式”
3. 点击“加载已解压的扩展程序”，选择 `.output/chrome-mv3`
4. 将 SideBuddy 固定到工具栏；点击图标即可打开边栏

> 需要 Chromium 114+；从右键菜单、快捷键和网页浮动球打开边栏建议使用 Edge/Chrome 116+，更低版本会回退到全页聊天标签页。

## 配置模型

打开设置页，点击“添加供应商”，选择协议并填写：

| 协议 | Base URL 示例 | 模型示例 |
|---|---|---|
| OpenAI Responses | `https://api.openai.com/v1` | `gpt-4.1-mini` |
| OpenAI Chat Completions | `https://api.openai.com/v1` | `gpt-4.1-mini` |
| Anthropic Messages | `https://api.anthropic.com/v1` | `claude-sonnet-4-5` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta` | `gemini-2.5-flash` |

填写 Base URL 和 API Key 后，点击“拉取模型”会请求 `/v1/models`。在下方平铺列表中可多选模型，选中的模型会出现在聊天输入区的模型菜单中；也可以直接填写自定义模型 ID。

聊天模型菜单还可以设置推理等级（默认、关闭、低、中、高、最高）。

自定义 Base URL 也可以使用，但代理必须实现所选的对应协议。保存时浏览器会请求该 API 域名的访问权限。

“测试连接”会发送一个很小的真实请求，可能产生极少量费用；自动化测试全部使用本地 mock，不使用真实 Key。

## 使用

- `Enter` 发送，`Shift+Enter` 换行；中文输入法组合态不会误发送。
- 点击输入框左侧地球图标开启“读取此页”；只有发送消息时才会提取页面正文。
- 选中网页文字后使用浮动工具栏；动作会把提示词填入边栏，需手动发送。
- 点击边栏右上角历史按钮管理会话；点击设置按钮打开模型和通用设置。
- 边栏右上角最大化按钮会在独立窗口中打开全页聊天；窗口会使用打开它时的网页作为页面上下文，并记住上次宽高。
- 在“设置 → 通用”中保持“边栏跟随标签页”开启，可让每个标签页拥有独立边栏现场。关闭后会重新加载扩展，并恢复所有标签页共用的单一侧边栏。

## 隐私

- API Key 以明文保存在 `chrome.storage.local`，或仅在 `chrome.storage.session` 中保存。
- 页面正文和选中文本只在你发送消息时发送到你配置的模型接口。
- 会话历史保存在本地 IndexedDB，不上传到任何开发者服务器。
- 扩展不加载远程脚本、不使用 CDN、不注入分析 SDK。

完整说明见 [docs/privacy.md](docs/privacy.md)。

## 开发

```powershell
pnpm install
pnpm dev        # WXT 开发模式
pnpm typecheck
pnpm lint
pnpm test       # Vitest 单元/集成测试
pnpm test:e2e   # Playwright + 本机 Edge
pnpm build
pnpm zip
```

技术栈：WXT 0.21.5、React 19、TypeScript、Tailwind CSS 4、Zustand、IndexedDB（`idb`）、Vercel AI SDK 7、Radix UI。

核心结构：

```text
entrypoints/
  background.ts       # sidePanel、右键菜单、命令、待处理动作
  content/index.tsx   # 浮动球、划词工具栏、页面正文提取
  sidepanel/          # 边栏
  chat/               # 全页聊天
  options/            # 设置页
src/
  lib/ai/             # AI SDK provider 工厂、streamText 适配、prompt
  lib/storage/        # chrome.storage、IndexedDB、密钥和待处理动作
  stores/             # 设置与聊天状态
  components/         # 聊天、设置、内容脚本 UI
```

## 测试

- 单元测试覆盖 URL、prompt、截断、会话仓储、provider 工厂和 AI SDK 流事件映射。
- Playwright 测试会启动本机 Edge、加载 unpacked 扩展，验证边栏、设置页、内容脚本、正文提取和 OpenAI Responses mock 流式回包。
- 测试中的密钥固定为 `sk-test-*`，不会调用真实模型。

## 已知限制

- 按标签页独立边栏需要 Edge/Chrome 116+；Chromium 114–115 会继续使用旧有的单侧边栏行为。
- `edge://`、`chrome://`、扩展商店、PDF 阅读器等受限页面无法被内容脚本读取。
- v1 不支持 PDF/YouTube 解析、联网搜索、图片生成、语音、云同步、附件和页面自动操作。
- 没有工具栏 popup；边栏是唯一主入口。
- 没有账号系统，因此不提供跨设备同步。

## Roadmap

1. 更完整的写作工具和自定义提示词管理。
2. PDF/YouTube 内容提取。
3. 会话导入/导出与可选的端到端加密。
4. 更细的页面上下文预算和 token 估算。

## License

MIT. See [LICENSE](LICENSE).
