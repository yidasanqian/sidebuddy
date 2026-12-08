import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/globals.css";
import { Scaffold } from "../../src/app/Scaffold";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Scaffold label="Full page chat" />
  </StrictMode>,
);

