export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  main() {
    // Content UI is added in the page-context milestone.
  },
});

