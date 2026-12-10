<p align="center">
  <img src="public/icon/128.png" alt="SideBuddy" width="96" height="96" />
</p>

# SideBuddy

**English** | [简体中文](README.zh-CN.md)

> A bring-your-own-key AI sidebar for Microsoft Edge and Google Chrome. Read the current page, ask about selected text, keep conversations local, and use your own OpenAI, Anthropic, or Gemini key.

SideBuddy is an independent Manifest V3 browser extension.

![SideBuddy sidebar](docs/screenshots/sidepanel.png)

## Features

- **Per-tab sidebar chat**: Click the extension icon to open or close SideBuddy's sidebar for the current tab. In Edge it uses an in-page sidebar whose edge can be dragged and whose width is restored; in Chrome it uses the native side panel so the page always reflows. Switching tabs hides the sidebar; switching back restores that tab's conversation, draft and page-context state. You can turn this off in settings for one shared sidebar across tabs.
- **Four native protocols**: Use Vercel AI SDK 7 `streamText` to connect to OpenAI Responses, OpenAI Chat Completions, Anthropic Messages, and Gemini.
- **BYOK**: API keys stay in local extension storage. With "This session only", keys are cleared when the browser restarts.
- **Current-page context**: Enable "Read this page" per conversation. Readability and Turndown extract the main content only when you send a message; the option is off by default.
- **Selection tools**: Ask, translate, summarize, rewrite, or explain selected text. Actions only prefill the input and never send automatically.
- **Edge-docked launcher**: Open or close SideBuddy from a side tab that stays flush with the page edge by default. Drag it to change its height or switch sides; it snaps back to an edge when released. It can be disabled in settings.
- **Local history**: Store conversations and messages in IndexedDB, with search, rename, delete, and clear.
- **Prompt library**: Use built-in prompts for summaries, translation, rewriting, explanations, and action items, or add custom templates.
- **Full-page chat window**: Open the same chat interface in a resizable standalone window; SideBuddy remembers its last width and height and shares history with the sidebar.
- **Optional usage statistics**: Choose whether to share limited usage statistics. Statistics stay off until you agree; you can turn them off at any time. There is no account or remote code.

## Installation

### Load from source (current method)

```powershell
pnpm install
pnpm build
```

#### Microsoft Edge

1. Open `edge://extensions`.
2. Turn on **Developer mode** in the upper-right corner.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
4. Pin SideBuddy to the toolbar; click its icon to open the sidebar.

> Edge's built-in "Sidebar" button and extension side panels are different entry points. Open SideBuddy from the extension icon, the `Ctrl+Shift+Y` shortcut, the context menu, or the edge-docked page launcher.

#### Google Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** in the upper-right corner.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
4. Pin SideBuddy to the toolbar; click its icon to open the sidebar.

> Requires Chromium 142+ for programmatic side-panel open, close, and open/closed events.

## Configure a model

Open the settings page, click **Add provider**, then choose a protocol and enter:

| Protocol | Example Base URL | Example model |
|---|---|---|
| OpenAI Responses | `https://api.openai.com/v1` | `gpt-4.1-mini` |
| OpenAI Chat Completions | `https://api.openai.com/v1` | `gpt-4.1-mini` |
| Anthropic Messages | `https://api.anthropic.com/v1` | `claude-sonnet-4-5` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta` | `gemini-2.5-flash` |

After entering the Base URL and API key, click **Load models** to fetch `/v1/models`. Click models in the flat list to select one or more; the selected models appear in the chat model menu. You can still type a custom model ID directly.

The chat model menu also sets the reasoning level (`Auto`, `Off`, `Low`, `Medium`, `High`, or `Max`).

Custom Base URLs are supported, but the proxy must implement the selected protocol. When you save a provider, the browser requests access to that API origin.

**Test connection** sends a small real request and may incur a minimal charge. Automated tests use local mocks only and never real keys.

## Usage

- Press `Enter` to send and `Shift+Enter` for a new line. IME composition does not send by mistake.
- Click the globe icon next to the input to enable **Read this page**. Page content is extracted only when you send a message.
- Select text on a page to use the selection toolbar. Actions prefill the sidebar prompt and wait for you to send it.
- Use the history button in the sidebar header to manage conversations. Use the settings button to configure providers and general options.
- Use the maximize button in the sidebar header to open full-page chat in a separate window. It uses the page that opened it as context and restores the last window size.
- In **Settings → General**, keep **Sidebar per tab** enabled for independent sidebar sessions. Turning it off reloads the extension and restores one sidebar shared by all tabs.

## Privacy

- API keys are stored in plain text in `chrome.storage.local`, or only in `chrome.storage.session`.
- Page content and selected text are sent only to the model endpoint you configure, and only when you send a message.
- Conversation history stays in local IndexedDB and is never uploaded to a developer server.
- In builds with usage statistics configured, settings explain optional usage statistics before you enable them. Enabling requests access only to the statistics service and creates a random installation ID locally.
- Statistics contain fixed chat-interface paths and request results, protocol, duration, and extension version. They exclude API keys, conversations, page content, selections, real page URLs, provider URLs, model names, and raw errors. The statistics service can derive browser and approximate location information from the connection IP and request headers.
- Turn statistics off in **Settings → Privacy & about** to stop further reporting and delete the local ID. This does not delete data already received by the statistics service.
- The extension loads no remote scripts or CDN assets. The bundled extension code sends statistics directly to the service. See the [privacy policy](docs/privacy.md).

See [docs/privacy.md](docs/privacy.md) for details.

## Development

```powershell
pnpm install
pnpm dev        # WXT development mode
pnpm typecheck
pnpm lint
pnpm test       # Vitest unit and integration tests
pnpm test:e2e   # Playwright + local Edge
pnpm build
pnpm zip
```

Stack: WXT 0.21.5, React 19, TypeScript, Tailwind CSS 4, Zustand, IndexedDB (`idb`), Vercel AI SDK 7, and Radix UI.

### Configure optional usage statistics

Create an Umami Cloud website and set its public Website ID in `.env.local` before building. [Umami Cloud](https://cloud.umami.is/)

```dotenv
WXT_UMAMI_WEBSITE_ID=<website-uuid>
```

The variable accepts the public collection identifier. Without a configured Website ID, the statistics controls are hidden and no statistics are reported. A configured build still requires user consent and the optional host permission before reporting to `https://gateway.umami.is/api/send`.

The Cloud Hobby plan currently includes 100,000 events per month and six months of retention. [Umami pricing](https://umami.is/pricing)

The `/sidepanel` and `/chat` virtual pageviews show interface usage. The `chat_request_finished` event records successful, failed, or user-stopped requests. Calculate success rate as successful requests divided by successful plus failed requests. Use native visitor and retention reports to track trends because changing networks, browsers, or identifier salts can split one installation into multiple visitors.

Core structure:

```text
entrypoints/
  background.ts       # side panel, context menus, commands, pending actions
  content/index.tsx   # edge-docked launcher, selection toolbar, page extraction
  sidepanel/          # sidebar UI
  chat/               # full-page chat
  options/            # settings page
src/
  lib/ai/             # AI SDK provider factory, streamText adapter, prompts
  lib/storage/        # chrome.storage, IndexedDB, keys, and pending actions
  stores/             # settings and chat state
  components/         # chat, settings, and content-script UI
```

## Testing

- Unit tests cover URLs, prompts, truncation, conversation repositories, the provider factory, and AI SDK stream event mapping.
- Playwright tests launch local Edge, load the unpacked extension, and verify the sidebar, settings page, content script, page extraction, and mocked OpenAI Responses streaming.
- Test keys use the `sk-test-*` prefix and never call real models.

## Known limitations

- Side-panel open, close, and open/closed events require Chromium 142+.
- Content scripts cannot read restricted pages such as `edge://`, `chrome://`, extension stores, or the PDF viewer.
- v1 does not support PDF or YouTube parsing, web search, image generation, voice, cloud sync, attachments, or automatic page actions.
- There is no toolbar popup; the sidebar is the primary entry point.
- There is no account system, so conversations do not sync across devices.

## Roadmap

1. More complete writing tools and custom prompt management.
2. PDF and YouTube content extraction.
3. Conversation import/export and optional end-to-end encryption.
4. More precise page-context budgets and token estimation.

## License

MIT. See [LICENSE](LICENSE).
