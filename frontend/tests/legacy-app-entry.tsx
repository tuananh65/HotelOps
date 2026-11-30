// Browser contract suites for the retained shared host use this explicit entry.
// The shipped Compact application remains frontend/src/main.tsx.
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "../src/auth/AuthProvider";
import { AuthRouteHost } from "../src/auth/AuthRouteHost";
import { CacaoShell } from "../src/shared-host/CacaoShell";
import "../src/styles.css";
import "../src/styles/operations.css";
import "../src/inventory/inventory.css";
import "../src/dev2/dev2.css";
import "../src/styles/cacao.css";
import "../src/styles/design-system.css";
import "../src/hotel/hotel.css";

const host = (
  <CacaoShell>
    <AuthRouteHost />
  </CacaoShell>
);
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider fallback={host}>{host}</AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
