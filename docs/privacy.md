# SideBuddy Privacy Policy

Effective date: 2026-12-10

SideBuddy is a browser extension that provides a bring-your-own-key AI sidebar. This policy describes what the extension does with data. It is written for users of the unpacked build and for future Edge Add-ons distribution.

## Summary

- The developer does not operate an account system or model proxy server. Configured builds offer optional usage statistics through the third-party service Umami Cloud, off until the user explicitly agrees.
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
| Usage-statistics choice and random installation ID | `chrome.storage.local` | Remember the choice and associate activity after consent and host permission. Disabling statistics or clearing local data removes the ID. |

API keys are stored in plain text in extension storage. Users on shared devices should choose the session-only option or clear local data when finished.

## Data sent to third parties

When the user sends a message, SideBuddy sends the conversation content to the API endpoint configured by the user. If “Read this page” is enabled, the extracted page text is included. If the user selected text, the selection is included. The request goes directly from the extension to the provider; it does not pass through a developer-operated server.

The provider's own privacy policy and retention practices apply. The user is responsible for the API key, account and usage charges associated with that provider.

### Optional Umami Cloud usage statistics

Builds configured with a public Umami Website ID show a usage-statistics notice in settings. Until the user chooses to enable statistics and grants the optional host permission, no statistics are sent and no installation ID is created. Choosing not to enable, ignoring the notice, or closing settings leaves statistics off. Builds without the Website ID hide the controls and do not report statistics.

After the user agrees, the extension sends the following statistics directly to `https://gateway.umami.is/api/send`.

- A random installation UUID, reused on the same installation across windows and browser restarts until statistics are disabled or local data is cleared.
- A virtual pageview when an initialized sidebar or standalone chat page first becomes visible. The only reported paths are `/sidepanel` and `/chat`.
- A `chat_request_finished` event after an actual chat model request ends. It includes interface type, protocol, extension version, duration, and successful, failed, or user-stopped outcome. Failed requests use only fixed error categories.

These events measure which chat surfaces are used, how often model requests finish, and how long they take. The request success rate divides successful requests by the total of successful and failed requests. User-stopped requests are counted separately.

These payloads exclude API keys, conversation or reasoning content, page text, selections, real page URLs and titles, provider addresses, model names, and original error messages or responses. The extension does not load an analytics script remotely or record sessions.

Umami Cloud receives the connection IP address and browser request headers and uses them to derive visitor and session identifiers, browser, operating system, and approximate location. Umami documents that it processes the IP address without storing it as a field in standard analytics records. The random installation ID can link activity across sessions. Native visitor and retention reports can split the same installation when network, browser, or identifier salts change. [Umami metric definitions](https://docs.umami.is/docs/metric-definitions)

SideBuddy uses these statistics to measure the use and reliability of its chat features. [Umami's privacy policy](https://umami.is/privacy)

## Permissions

- **`sidePanel`**: opens the SideBuddy sidebar.
- **`storage`**: stores settings, API keys and pending actions locally.
- **`contextMenus`**: adds right-click actions for pages and selected text.
- **`scripting`** and **`activeTab`**: restore the content UI in an already-open tab after a user invokes the extension following installation or reload.
- **Content script access to websites**: used only to show the edge-docked side tab, selection toolbar and extract page content when requested.
- **Optional host permissions for API endpoints**: requested when the user saves or tests a provider, so requests can be sent to that provider.
- **Optional host permission for `https://gateway.umami.is/*`**: requested only when the user enables usage statistics, to send the described events to Umami Cloud.

## Data retention and deletion

Conversation history remains until the user deletes a conversation or uses “Clear all local data” in settings. The clear action removes local settings, per-tab sidebar sessions, provider profiles, keys, pending actions and the IndexedDB conversation store.

Turning usage statistics off in “Privacy & about” stops future reporting, attempts to cancel in-progress statistics requests, and removes the local random installation ID. Clearing all local data also disables statistics and removes that ID. Enabling again creates a new ID. Neither action deletes events that Umami Cloud has already received.

The Umami Cloud Hobby plan currently retains analytics for six months. Contact the project with questions about previously collected statistics or deletion. [Umami pricing](https://umami.is/pricing)

The use of information received from Google APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Children

SideBuddy is a general-purpose productivity tool and is not directed to children.

## Changes

Material changes to this policy will be documented in the repository before a store release.

## Contact

Contact the developer using the support contact supplied in the Microsoft Edge Add-ons listing. The developer's public profile is <https://github.com/yidasanqian>.

