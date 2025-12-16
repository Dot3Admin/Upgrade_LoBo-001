// --- DEBUG CODE START ---
if (import.meta.env.DEV) {
  const wrap = (name: string, fn: any) =>
    function (this: any, ...args: any[]) {
      console.log(`🚨 [NAV DETECTED] ${name}`, args);
      console.log("👇 Call Stack:", new Error().stack);
      return fn.apply(this, args);
    };

  history.pushState = wrap("pushState", history.pushState);
  history.replaceState = wrap("replaceState", history.replaceState);

  window.addEventListener("popstate", () => {
    console.log("🚨 [NAV] popstate ->", location.href);
  });
}
// --- DEBUG CODE END ---

import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./i18n";

createRoot(document.getElementById("root")!).render(<App />);
