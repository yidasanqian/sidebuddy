import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/globals.css";
import { AppProviders } from "../../src/app/AppProviders";
import { ChatApp } from "../../src/app/ChatApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <ChatApp surface="sidepanel" />
    </AppProviders>
  </StrictMode>,
);

