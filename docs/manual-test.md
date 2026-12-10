# SideBuddy manual test checklist

Run after `pnpm build` and load `.output/chrome-mv3` in `edge://extensions`.

## First install

- [ ] Extension loads without an error badge.
- [ ] Options page opens in a tab.
- [ ] Models tab opens the “Add provider” form when no provider exists.
- [ ] Manifest name and description are localized in English and Chinese.

## Provider setup

- [ ] Add an OpenAI Responses provider with a test key and a small model.
- [ ] Add an OpenAI Chat Completions provider and confirm the protocol is stored.
- [ ] The API domain permission prompt appears on save.
- [ ] With a valid Base URL and key, “Load models” lists models flat and clicking toggles selection.
- [ ] Multi-select two or more models; they all appear in the chat model menu.
- [ ] A custom model ID can still be entered manually after loading models.
- [ ] Change the reasoning level in the chat model menu and confirm it is applied to the next request.
- [ ] “Test connection” returns success or a clear provider error.
- [ ] Add an Anthropic Messages provider and confirm the protocol is stored.
- [ ] Add a Gemini provider and confirm the protocol is stored.
- [ ] Set a default provider and confirm the badge moves.
- [ ] Delete a provider and confirm its key is removed.

## Sidebar chat

- [ ] Click the toolbar icon; the sidebar opens for the active tab.
- [ ] When the sidebar opens, the webpage content reflows into the remaining width instead of being covered.
- [ ] Drag the sidebar's left edge to resize it; the webpage follows the new width, and close/reopen restores the same width.
- [ ] In Chrome, the toolbar icon opens the native side panel, and no in-page overlay covers the page.
- [ ] Click the toolbar icon again; the sidebar closes.
- [ ] `Ctrl+Shift+Y` opens the sidebar.
- [ ] Send a short prompt and confirm streaming text appears.
- [ ] Stop a stream; partial text remains and is marked stopped.
- [ ] Retry a stopped/error response.
- [ ] Copy a code block and the whole assistant response.
- [ ] Switch provider from the composer dropdown.
- [ ] Restart Edge; a local key still works.
- [ ] Use a session-only key; after restart the UI asks for the key again.

## Per-tab sidebar

- [ ] In General settings, “Sidebar per tab” is enabled by default.
- [ ] Open the sidebar on tab A, switch to conversation X, type a draft and enable “Read this page”.
- [ ] Switch to conversation Y and back to X; the draft remains and X is still the active conversation.
- [ ] Create tab B. The sidebar is not expanded on tab B.
- [ ] Open the sidebar on tab B; it starts with its own blank/independent session.
- [ ] Switch between A and B; each tab restores its own sidebar, conversation, draft, selection and page-context toggle.
- [ ] Close the sidebar on tab A, switch away and back; it remains closed until opened again.
- [ ] Use the toolbar icon immediately after creating a new tab; the sidebar opens on that tab.
- [ ] Use a right-click selection action in tab A while tab B has an open sidebar; only tab A receives the prefilled prompt.
- [ ] Open full-page chat from tab A, then use “Open in sidebar”; tab A is activated and its sidebar opens.
- [ ] Turn off “Sidebar per tab”; the extension reloads once and one sidebar remains open across tab switches.
- [ ] Turn it back on; each tab uses an independent sidebar again.
- [ ] Close a tab with an open sidebar and confirm pending actions/session state are not applied to another tab.

## Page context and selection

- [ ] Open a normal article page and click “Read this page”; the title chip appears.
- [ ] Ask a question and confirm the answer uses page content.
- [ ] Try `edge://extensions`; page context fails with a friendly message.
- [ ] Select 1–4,000 characters; the floating selection toolbar appears above the selection.
- [ ] Click “Translate”; the sidebar opens with the prompt prefilled but no request sent.
- [ ] Press Enter manually and confirm the request runs.
- [ ] On first load the side tab is flush against the right edge, with no gap and no isolated floating button.
- [ ] Drag the side tab vertically; it stays attached while dragging and the chosen height survives a reload.
- [ ] Drag the side tab to the left half; it snaps flush to the left edge. Drag it back to the right; it snaps flush to the right edge.
- [ ] Open the sidebar from the side tab; click the same tab again to close it.
- [ ] Manually close the sidebar; the side tab returns to the page edge.
- [ ] Open and close the sidebar repeatedly; the side tab remains attached to the same side.
- [ ] Disable the side tab in settings; it disappears without a page reload.

## History and full page

- [ ] Create multiple conversations; open the history drawer and switch between them.
- [ ] Rename and delete a conversation.
- [ ] Open full-page chat in a separate window; history and messages match the sidebar.
- [ ] Resize the full-page chat window, close it, and open it again; the same width and height are restored.
- [ ] Use “Open in sidebar” from full-page chat.
- [ ] Confirm an old streaming message is marked interrupted after a crash/reload.

## Privacy and cleanup

- [ ] Build without `WXT_UMAMI_WEBSITE_ID`; usage-statistics controls are absent and no Umami request occurs.
- [ ] Build with a valid public Umami Cloud Website ID; the initial settings notice offers enable and decline choices. Before choosing, no installation ID or statistics request exists.
- [ ] Decline or close the notice; statistics remain off. Retry from “Privacy & about”. Reject the host permission and confirm chat still works with statistics off.
- [ ] Enable and grant access to `gateway.umami.is`; one random local installation ID survives concurrent settings windows and a browser restart.
- [ ] In Edge and Chrome, open sidebar and standalone chat; each initialized visible page instance reports one fixed virtual path, without duplicate reports from React StrictMode or background panel events.
- [ ] With mocked model responses, confirm one `chat_request_finished` per actual request for success, failure, and user stop; retries count as new requests. Inspect the body for only documented fields.
- [ ] Confirm no keys, conversation text, page text, selections, browsing URLs, provider URLs, model names, or raw error responses appear in statistics requests.
- [ ] Block or time out the Umami request; chat and settings still work. Revoke the optional permission and confirm reporting stops.
- [ ] Disable statistics with a request in progress; cancellation is attempted and the local ID is deleted. Re-enable and confirm a new ID is created.
- [ ] Clear all local data; conversations, keys and settings are gone.
- [ ] After clearing, statistics are off and the installation ID is gone; previously accepted Cloud events remain subject to Cloud retention.
- [ ] In a test Cloud website, inspect the Chinese dashboard for virtual pageviews and request-event properties. On another active day, inspect the native return-visitor trend, without interpreting it as exact installation-level retention.
- [ ] Confirm no real API key exists in the repository or built package.
- [ ] Confirm the built package has no remote script URLs.

