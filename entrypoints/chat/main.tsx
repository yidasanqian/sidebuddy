import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/globals.css";
import { AppProviders } from "../../src/app/AppProviders";
import { ChatApp } from "../../src/app/ChatApp";

const sourceTabIdValue = new URLSearchParams(location.search).get("sourceTabId");
const sourceTabId = sourceTabIdValue ? Number(sourceTabIdValue) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <ChatApp
        surface="chat"
        sourceTabId={Number.isFinite(sourceTabId) ? sourceTabId : null}
      />
    </AppProviders>
  </StrictMode>,
);

