# Microsoft Edge Add-ons listing draft

## Name

SideBuddy — BYOK AI Sidebar

## Short description

Chat with the current page and selected text in the Edge sidebar using your own OpenAI, Anthropic or Gemini API key.

## Detailed description

SideBuddy puts a focused AI assistant in the Microsoft Edge sidebar.

- Bring your own OpenAI, Anthropic or Gemini API key.
- Keep an independent sidebar conversation per tab, with automatic restore when you return.
- Open the full-page chat in a resizable window that remembers its size.
- Read the current page only when you turn on page context.
- Select text to ask, translate, summarize, rewrite or explain.
- Keep conversations in local browser storage.
- Use the edge-docked side tab or `Ctrl+Shift+Y`.
- Open the same chat in a full-page tab when you need more room.

SideBuddy has no account, model proxy server, or remote code. API keys and conversations remain in the browser. Optional usage statistics through a usage statistics service stay off until you explicitly agree; you can disable them in “Privacy & about” at any time. Statistics include fixed chat-interface paths, a random installation ID, extension version, and request protocol, duration, outcome, and error category. They exclude conversation content, keys, page content, selections, actual browsing URLs, provider addresses, model names, and raw errors. The statistics service receives connection IP and browser headers and derives visitor, browser, and approximate location statistics.

## Category

Productivity

## Languages

English, 简体中文

## Single purpose

Provide a bring-your-own-key AI chat assistant in the Microsoft Edge sidebar, with optional page and selection context.

## Permission justifications

- **sidePanel**: display the assistant in the Edge sidebar.
- **storage**: save provider profiles, local preferences, API keys and pending actions.
- **contextMenus**: provide right-click actions for pages and selected text.
- **scripting**: restore the content UI in an already-open tab when the user opens the assistant after extension installation or reload.
- **activeTab**: obtain temporary access to the current tab after the user invokes the extension, so the content UI can be restored.
- **Host access / content scripts**: show the edge-docked side tab and selection toolbar, and extract page content only after a user action.
- **Optional API host access**: connect to the model endpoint configured by the user.
- **Optional `https://gateway.umami.is/*` access**: requested only when the user enables usage statistics.

## Data usage disclosure

For a release with `telemetryConfigured: false` in `release.json`, usage statistics are unavailable: declare no developer analytics collection for that build. The analytics details below apply only to builds configured with a valid Website ID. In both cases, disclose the user-initiated transmission of messages and selected page context to the user's chosen model service.

- API keys: stored locally; sent only to the configured model endpoint.
- Page content and selected text: sent only to the configured model endpoint when the user sends a message with context enabled.
- Conversation history: stored locally in IndexedDB.
- Developer collection: optional usage and reliability statistics received through a usage statistics service only after consent and permission; no browsing content or model credentials.
- Analytics/telemetry: random installation ID, fixed virtual pageviews (`/sidepanel`, `/chat`), extension version, interface type, model protocol, request duration, result, and fixed error category. The statistics service also processes connection IP and browser headers to derive visitor/session, device/browser, and approximate location information.
- User control: first-use consent notice and a persistent off switch in “Privacy & about”; disabling deletes the local random ID and stops future reporting, but does not delete Cloud history. The statistics service retains data for six months.
- Remote code: none. All JavaScript is bundled in the extension package.

## Store assets

Screenshots in `docs/screenshots/`:

- `sidepanel.png`
- `options.png`
- `selection.png`

Screenshots are optional. Existing development screenshots do not match the store dimensions; capture new screenshots at 1280×800 or 640×480 if using them. Run `pnpm release:edge` to prepare the package, logo, static privacy page and reviewer notes. Host the generated `site/privacy.html` at a public HTTPS URL and replace the placeholder below.

Privacy policy URL: `<HOSTED_PRIVACY_URL>`

## Submission checklist

- [ ] Public privacy policy URL
- [ ] Final name and icon trademark check
- [ ] Optional screenshots, if provided, are at the required size
- [ ] Permission justifications copied into Partner Center
- [ ] Remote-code declaration set to “No”
- [ ] Umami Cloud Website ID configured for the release build, or statistics omitted entirely
- [ ] Usage-statistics disclosure and third-party processing categories accurately declared in Partner Center
- [ ] Verify no statistics requests or installation ID before consent or after permission rejection
- [ ] Verify disabling statistics and clearing local data stop reporting and remove the local ID
- [ ] Verify Umami Chinese dashboard receives only the documented fields; verify return-visitor trends after a subsequent active day
- [ ] Test a clean install with no provider configured
- [ ] Test a real provider with a small request
- [ ] Do not include API keys, `.env` files or test credentials

