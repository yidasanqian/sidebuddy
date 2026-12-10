import { createRoot } from "react-dom/client";
import contentStyles from "../../src/styles/content.css?inline";
import { ContentApp } from "../../src/components/content/ContentApp";
import { extractPageContext, getPageMeta } from "../../src/lib/page/extract";
import { isExtractPageMessage, isGetPageMetaMessage } from "../../src/lib/messages";

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  async main(ctx) {
    if (location.protocol !== "http:" && location.protocol !== "https:") return;

    // A reload of the extension leaves the previous UI mounted but orphaned;
    // drop it before mounting the fresh instance.
    document.querySelector("sidebuddy-ui")?.remove();

    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (isGetPageMetaMessage(message)) {
        sendResponse({ ok: true, meta: getPageMeta() });
        return false;
      }
      if (isExtractPageMessage(message)) {
        try {
          sendResponse({ ok: true, context: extractPageContext(message.maxChars) });
        } catch {
          sendResponse({ ok: false, error: "Unable to extract page content" });
        }
        return false;
      }
      return false;
    });

    const ui = await createShadowRootUi(ctx, {
      name: "sidebuddy-ui",
      position: "inline",
      anchor: "body",
      onMount(container) {
        const style = document.createElement("style");
        style.textContent = contentStyles;
        container.appendChild(style);
        const app = document.createElement("div");
        container.appendChild(app);
        const root = createRoot(app);
        root.render(<ContentApp />);
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });
    ui.mount();
  },
});

