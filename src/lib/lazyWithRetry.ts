import { ComponentType, lazy } from "react";

/**
 * Enhanced lazy loader that automatically detects stale deployment chunks
 * (e.g., "Failed to fetch dynamically imported module") and silently force-refreshes
 * the page so users never see broken screens or error cards upon new deployments.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  componentName?: string
) {
  return lazy(async () => {
    const key = `chunk_reload_${componentName || "route"}`;
    const hasAlreadyReloaded = sessionStorage.getItem(key);

    try {
      const module = await factory();
      // On success, clear the reload guard
      sessionStorage.removeItem(key);
      return module;
    } catch (error: any) {
      const msg = String(error?.message || error || "").toLowerCase();
      const isChunkError =
        msg.includes("dynamically imported module") ||
        msg.includes("loading chunk") ||
        msg.includes("failed to fetch") ||
        msg.includes("importing a module script failed") ||
        msg.includes("error loading dynamically imported module") ||
        msg.includes("mime type");

      if (isChunkError && !hasAlreadyReloaded) {
        sessionStorage.setItem(key, "true");
        // Force refresh from server to load the new deployment chunk
        window.location.reload();
        // Return a pending promise so Suspense keeps showing the normal loading spinner
        // without ever rendering an ErrorBoundary or error popup
        return new Promise<{ default: T }>(() => {});
      }

      // If already reloaded or not a chunk mismatch, rethrow to be caught by ErrorBoundary
      sessionStorage.removeItem(key);
      throw error;
    }
  });
}

export default lazyWithRetry;
