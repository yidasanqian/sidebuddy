# Notes for certification

SideBuddy is a bring-your-own-key AI assistant. No SideBuddy account, subscription, developer-operated model proxy, or remote executable code is required.

## Clean-install test

1. Install the extension in Microsoft Edge 142 or later.
2. Open a regular HTTPS webpage. Click the extension icon or press Ctrl+Shift+Y to open the assistant. Internal browser pages, extension stores and PDF viewers do not support page access.
3. Open Settings and switch between General, Models and Privacy & about. A fresh installation should show no conversation or provider credentials.
4. Select text on the webpage and use the selection toolbar or context menu. The selected text should appear in the assistant; it is not sent to any model until a message is sent.

## Model-request test

1. In Settings → Models, configure a provider using a test API key belonging to the reviewer, the appropriate protocol, Base URL and model ID. Supported protocols include OpenAI Responses, OpenAI Chat Completions, Anthropic Messages and Gemini.
2. Approve the optional host permission for that provider and save it.
3. Open the assistant, choose the configured model and send a short message. The response should stream into the conversation.
4. Enable page context on a regular article and ask for a summary. Only a user-initiated model request transmits conversation/page context to the selected endpoint.
5. Reload the page and verify conversation history remains local. Use Settings → Privacy & about → Clear all local data to remove profiles, credentials and conversations.

The developer does not distribute a shared API key. Model providers may charge the reviewer's account. If additional access is needed, contact the developer through the support contact supplied in the store listing.

## Usage statistics

The submission's `release.json` records `telemetryConfigured`. When false, usage-statistics controls are hidden and no analytics events are sent. When true, statistics remain disabled until the user explicitly consents and grants the separate host permission. Declining or closing the notice must leave them disabled. Turning them off removes the local installation ID and stops future reporting.

## Permissions

See the permission-by-permission explanations in `store-listing.md`. Website content scripts implement the launcher, selection toolbar and page extraction. `scripting` and `activeTab` allow the user's toolbar action to restore the content UI in an already-open tab after installation or extension reload.
