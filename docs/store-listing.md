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
- Use a draggable floating entry point or `Ctrl+Shift+Y`.
- Open the same chat in a full-page tab when you need more room.

SideBuddy has no account, no developer server, no telemetry and no remote code. API keys and conversations remain in the browser.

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
- **Host access / content scripts**: show the floating entry and selection toolbar, and extract page content only after a user action.
- **Optional API host access**: connect to the model endpoint configured by the user.

## Data usage disclosure

- API keys: stored locally; sent only to the configured model endpoint.
- Page content and selected text: sent only to the configured model endpoint when the user sends a message with context enabled.
- Conversation history: stored locally in IndexedDB.
- Developer collection: none.
- Analytics/telemetry: none.
- Remote code: none. All JavaScript is bundled in the extension package.

## Store assets

Screenshots in `docs/screenshots/`:

- `sidepanel.png`
- `options.png`
- `selection.png`

Before submission, capture a configured sidebar conversation and a page-summary flow at 1280×800 or 640×480. Host `docs/privacy.md` at a public HTTPS URL and replace the placeholder below.

Privacy policy URL: `<HOSTED_PRIVACY_URL>`

## Submission checklist

- [ ] Public privacy policy URL
- [ ] Final name and icon trademark check
- [ ] At least one screenshot at the required size
- [ ] Permission justifications copied into Partner Center
- [ ] Remote-code declaration set to “No”
- [ ] Test a clean install with no provider configured
- [ ] Test a real provider with a small request
- [ ] Do not include API keys, `.env` files or test credentials

