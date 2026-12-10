export type ContentPanelResponse = {
  handled?: boolean;
  open?: boolean;
};

export const CONTENT_SCRIPT_FILE = "content-scripts/content.js";

const INJECT_RETRY_DELAYS_MS = [0, 60, 120, 200, 300, 400];

function wait(delay: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, delay);
  });
}

async function sendMessage(
  tabId: number,
  message: unknown,
): Promise<{ response: ContentPanelResponse | null; delivered: boolean }> {
  try {
    const response = await chrome.tabs.sendMessage(tabId, message);
    return {
      response:
        response && typeof response === "object"
          ? (response as ContentPanelResponse)
          : null,
      delivered: true,
    };
  } catch {
    return { response: null, delivered: false };
  }
}

/**
 * Tabs that were open before an extension reload keep running the old script
 * and have no message listener. Inject the content script once and retry until
 * the freshly mounted panel answers.
 */
export async function sendContentPanelMessage(
  tabId: number,
  message: unknown,
): Promise<ContentPanelResponse | null> {
  const first = await sendMessage(tabId, message);
  if (first.delivered) return first.response;

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: [CONTENT_SCRIPT_FILE],
    });
  } catch {
    return null;
  }

  for (const delay of INJECT_RETRY_DELAYS_MS) {
    if (delay > 0) await wait(delay);
    const retried = await sendMessage(tabId, message);
    if (retried.delivered) return retried.response;
  }
  return null;
}

export async function openContentSidePanel(tabId: number): Promise<boolean> {
  const response = await sendContentPanelMessage(tabId, {
    type: "OPEN_SIDE_PANEL",
    tabId,
  });
  return response?.handled === true && response.open === true;
}

export async function toggleContentSidePanel(
  tabId: number,
): Promise<boolean | null> {
  const response = await sendContentPanelMessage(tabId, {
    type: "TOGGLE_SIDE_PANEL",
    tabId,
  });
  if (response?.handled !== true) return null;
  return response.open === true;
}
