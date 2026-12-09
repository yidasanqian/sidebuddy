import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/globals.css";
import { AppProviders } from "../../src/app/AppProviders";
import { ChatApp } from "../../src/app/ChatApp";
import { chatConsumerId } from "../../src/lib/sidepanel";
import { createId } from "../../src/lib/utils";

const params = new URLSearchParams(location.search);
const sourceTabIdValue = params.get("sourceTabId");
const sourceTabId = sourceTabIdValue ? Number(sourceTabIdValue) : null;
const requestedConsumerId = params.get("consumerId");

async function resolveConsumerId(): Promise<string> {
  if (requestedConsumerId?.startsWith("chat:")) return requestedConsumerId;
  const currentTab = await chrome.tabs.getCurrent();
  return currentTab?.id
    ? chatConsumerId(`tab:${currentTab.id}`)
    : chatConsumerId(`tab:${createId()}`);
}

void resolveConsumerId().then((consumerId) => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppProviders>
        <ChatApp
          surface="chat"
          sourceTabId={Number.isFinite(sourceTabId) ? sourceTabId : null}
          consumerId={consumerId}
        />
      </AppProviders>
    </StrictMode>,
  );
});

