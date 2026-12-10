# SideBuddy Privacy Policy

Effective date: 2026-12-08

SideBuddy is a browser extension that provides a bring-your-own-key AI sidebar. This policy describes what the extension does with data. It is written for users of the unpacked build and for future Edge Add-ons distribution.

## Summary

- The developer does not operate an account system, analytics service, telemetry endpoint or proxy server.
- API keys and conversations stay in the user's browser.
- Page content and selected text are sent only to the API endpoint configured by the user, and only when the user sends a message with context enabled.
- The extension does not load remote code, remote fonts or CDN assets.

## Data stored locally

| Data | Storage | Purpose |
|---|---|---|
| Provider settings (name, protocol, Base URL, model, headers) | `chrome.storage.local` | Recreate model requests |
| API key | `chrome.storage.local`, or `chrome.storage.session` when “This session only” is selected | Authenticate to the provider chosen by the user |
| Conversation history and messages | IndexedDB in the extension origin | Local chat history |
| Per-tab sidebar session (current conversation, draft, selection, page-context toggle) | `chrome.storage.local` | Restore the sidebar when returning to a tab; cleared on browser startup or “Clear all local data” |
| Side tab position | `chrome.storage.local` | Restore the user's chosen side and height |
| Full-page chat window width and height | `chrome.storage.local` | Reopen the chat window at the last size |
| Sidebar width | `chrome.storage.local` | Reopen the in-page sidebar at the last width |
| Pending selection/page action | `chrome.storage.session` | Prefill the matching sidebar or chat tab after a user action |

API keys are stored in plain text in extension storage. Users on shared devices should choose the session-only option or clear local data when finished.

## Data sent to third parties

When the user sends a message, SideBuddy sends the conversation content to the API endpoint configured by the user. If “Read this page” is enabled, the extracted page text is included. If the user selected text, the selection is included. The request goes directly from the extension to the provider; it does not pass through a developer-operated server.

The provider's own privacy policy and retention practices apply. The user is responsible for the API key, account and usage charges associated with that provider.

## Permissions

- **`sidePanel`**: opens the SideBuddy sidebar.
- **`storage`**: stores settings, API keys and pending actions locally.
- **`contextMenus`**: adds right-click actions for pages and selected text.
- **Content script access to websites**: used only to show the edge-docked side tab, selection toolbar and extract page content when requested.
- **Optional host permissions for API endpoints**: requested when the user saves or tests a provider, so requests can be sent to that provider.

## Data retention and deletion

Conversation history remains until the user deletes a conversation or uses “Clear all local data” in settings. The clear action removes local settings, per-tab sidebar sessions, provider profiles, keys, pending actions and the IndexedDB conversation store.

## Children

SideBuddy is a general-purpose productivity tool and is not directed to children.

## Changes

Material changes to this policy will be documented in the repository before a store release.

## Contact

Open an issue at <https://github.com/yidasanqian/sidebuddy/issues>.

