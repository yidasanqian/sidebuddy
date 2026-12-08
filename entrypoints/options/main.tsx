import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/globals.css";
import { AppProviders } from "../../src/app/AppProviders";
import { SettingsApp } from "../../src/app/SettingsApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <SettingsApp />
    </AppProviders>
  </StrictMode>,
);

