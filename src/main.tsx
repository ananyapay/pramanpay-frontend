import { initClientConsoleMasker } from "./lib/consoleMasker";

// Initialize client-side console masking immediately
initClientConsoleMasker();

// ─── Auto-Recovery for Dynamic Chunk Import Failures (Post-Deployment Updates) ───
if (typeof window !== "undefined") {
  const isChunkError = (rawMsg: string) => {
    const msg = String(rawMsg || "").toLowerCase();
    return (
      msg.includes("dynamically imported module") ||
      msg.includes("loading chunk") ||
      msg.includes("failed to fetch") ||
      msg.includes("importing a module script failed") ||
      msg.includes("error loading dynamically imported module")
    );
  };

  const triggerSafeReload = (source: string) => {
    try {
      const lastReload = parseInt(sessionStorage.getItem("last_chunk_reload") || "0", 10);
      const now = Date.now();
      // Guard against infinite reload loops (minimum 5s interval)
      if (now - lastReload > 5000) {
        sessionStorage.setItem("last_chunk_reload", String(now));
        console.warn(`[AutoRecovery] ${source} - automatically refreshing page to load updated assets...`);
        window.location.reload();
      }
    } catch (_) {
      window.location.reload();
    }
  };

  // 1. Catch Vite's built-in dynamic preload errors
  window.addEventListener("vite:preloadError", (event: any) => {
    try {
      event?.preventDefault?.();
    } catch (_) {}
    triggerSafeReload("Vite preloadError");
  });

  // 2. Catch global script errors for dynamic module fetching
  window.addEventListener("error", (event) => {
    if (isChunkError(event.message || "")) {
      triggerSafeReload(`Global script error (${event.message})`);
    }
  });

  // 3. Catch unhandled promise rejections from dynamic import()
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason?.message || String(event.reason || "");
    if (isChunkError(reason)) {
      triggerSafeReload(`Unhandled rejection (${reason})`);
    }
  });

  // 4. Mobile bfcache / tab-return safety: clear stuck Radix modal body locks
  const clearStuckBodyLocks = () => {
    if (document.body) {
      if (document.body.style.pointerEvents === "none" && !document.querySelector('[role="dialog"]')) {
        document.body.style.pointerEvents = "";
      }
      if (document.body.style.overflow === "hidden" && !document.querySelector('[role="dialog"]')) {
        document.body.style.overflow = "";
      }
    }
  };
  window.addEventListener("pageshow", clearStuckBodyLocks);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") clearStuckBodyLocks();
  });
}

import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
