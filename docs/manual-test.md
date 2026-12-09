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
- [ ] `Ctrl+Shift+Y` opens the sidebar.
- [ ] Send a short prompt and confirm streaming text appears.
- [ ] Stop a stream; partial text remains and is marked stopped.
- [ ] Retry a stopped/error response.
- [ ] Copy a code block and the whole assistant response.
- [ ] Switch provider from the composer dropdown.
- [ ] Restart Edge; a local key still works.
- [ ] Use a session-only key; after restart the UI asks for the key again.

## Page context and selection

- [ ] Open a normal article page and click “Read this page”; the title chip appears.
- [ ] Ask a question and confirm the answer uses page content.
- [ ] Try `edge://extensions`; page context fails with a friendly message.
- [ ] Select 1–4,000 characters; the floating selection toolbar appears above the selection.
- [ ] Click “Translate”; the sidebar opens with the prompt prefilled but no request sent.
- [ ] Press Enter manually and confirm the request runs.
- [ ] Drag the floating ball; position survives a reload.
- [ ] Disable the floating ball in settings; it disappears without a page reload.

## History and full page

- [ ] Create multiple conversations; open the history drawer and switch between them.
- [ ] Rename and delete a conversation.
- [ ] Open full-page chat; history and messages match the sidebar.
- [ ] Use “Open in sidebar” from full-page chat.
- [ ] Confirm an old streaming message is marked interrupted after a crash/reload.

## Privacy and cleanup

- [ ] Clear all local data; conversations, keys and settings are gone.
- [ ] Confirm no real API key exists in the repository or built package.
- [ ] Confirm the built package has no remote script URLs.

