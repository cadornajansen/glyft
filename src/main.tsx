import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import RootApp from "./app/RootApp.tsx";
import "./app/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootApp />
    <Analytics />
    <SpeedInsights />
  </StrictMode>,
);
