import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/globals.css";
import { AppProviders } from "../../src/app/AppProviders";
import { ChatApp } from "../../src/app/ChatApp";
import {
  parseSidePanelTabId,
  sidePanelTabConsumerId,
  sidePanelWindowConsumerId,
  supportsProgrammaticSidePanelOpen,
} from "../../src/lib/sidepanel";
import { getSettings } from "../../src/lib/storage/settings";

async function resolveSidePanelContext(): Promise<{
  sourceTabId: number | null;
  consumerId: string;
}> {
  const settings = await getSettings();
  if (
    !settings.sidePanelFollowTab ||
    !supportsProgrammaticSidePanelOpen()
  ) {
    const window = await chrome.windows.getCurrent();
    return {
      sourceTabId: null,
      consumerId: sidePanelWindowConsumerId(window.id ?? 0),
    };
  }

  const queryTabId = parseSidePanelTabId(location.search);
  const sourceTabId =
    queryTabId ??
    (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id ??
    null;
  return {
    sourceTabId,
    consumerId:
      sourceTabId === null
        ? "sidepanel:unbound"
        : sidePanelTabConsumerId(sourceTabId),
  };
}

void resolveSidePanelContext().then(({ sourceTabId, consumerId }) => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppProviders>
        <ChatApp
          surface="sidepanel"
          sourceTabId={sourceTabId}
          consumerId={consumerId}
        />
      </AppProviders>
    </StrictMode>,
  );
});

