import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import RootApp from "./app/RootApp.tsx";
import "./app/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootApp />
  </StrictMode>,
);
