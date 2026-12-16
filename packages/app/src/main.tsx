import "./polyfills";
import { i18nReady } from "@readany/core/i18n";
import { initI18nLanguage } from "@readany/core/i18n";
/**
 * Entry point — mount React app + beforeunload protection
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/globals.css";
import { onLibraryChanged } from "@readany/core/events/library-events";
import { installFeedbackLogCapture, setFeedbackWorkerUrl } from "@readany/core/feedback";
import { setPlatformService } from "@readany/core/services";
import { setTheme as setTauriTheme } from "@tauri-apps/api/app";
import { shouldSuppressNativeContextMenu } from "./lib/environment";
import { TauriPlatformService } from "./lib/platform/tauri-platform-service";
import { syncLegacyDesktopLibraryRootConfig } from "./lib/storage/desktop-library-root";
import { useLibraryStore } from "./stores/library-store";
import { flushAllWrites } from "./stores/persist";

installFeedbackLogCapture();

// Suppress the WebView's native context menu in production builds; dev keeps
// it so the native menu (Inspect Element etc.) stays available for debugging.
// Editable areas get a slim custom menu (Undo/Cut/Copy/Paste/Select All) from
// the ContextMenu component; the reader's sandboxed iframe is handled
// separately in registerIframeEventHandlers. Without this, the OS/WebView2
// default menu (Inspect etc.) pops up over the app.
if (shouldSuppressNativeContextMenu) {
  document.addEventListener("contextmenu", (event) => event.preventDefault(), true);
}

// Keep the WebView color scheme in sync with the app theme so book CSS that
// relies on light-dark() / @media(prefers-color-scheme) follows the app theme
// instead of the OS scheme (e.g. sepia maps to a light scheme, so borders/text
// in light-mode colors stay visible instead of the OS dark-mode colors).
function syncSystemTheme() {
  const theme = document.documentElement.getAttribute("data-theme");
  void setTauriTheme(theme === "dark" ? "dark" : "light").catch(() => {});
}
new MutationObserver(syncSystemTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});

const FEEDBACK_WORKER_FALLBACK = "https://feedback.readany.top";
const feedbackWorkerUrl =
  import.meta.env.VITE_FEEDBACK_WORKER_URL?.trim() || FEEDBACK_WORKER_FALLBACK;
setFeedbackWorkerUrl(feedbackWorkerUrl);

// Register platform service before any database/core operations
const tauriPlatform = new TauriPlatformService();
tauriPlatform.initSync().catch(console.error);
setPlatformService(tauriPlatform);

const desktopDataRootReady = syncLegacyDesktopLibraryRootConfig().catch(console.error);

// Ensure i18n is fully initialized before rendering
i18nReady.then(() => {
  desktopDataRootReady.catch(console.error);

  // Restore saved theme from localStorage
  const savedTheme = localStorage.getItem("readany-theme");
  if (savedTheme === "system") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.setAttribute("data-theme", prefersDark ? "dark" : "light");
  } else if (savedTheme && ["light", "dark", "sepia"].includes(savedTheme)) {
    document.documentElement.setAttribute("data-theme", savedTheme);
  } else {
    // Default to sepia theme
    document.documentElement.setAttribute("data-theme", "sepia");
  }

  // Apply the restored theme to the WebView color scheme (observer above also
  // keeps it in sync on any later theme switch).
  syncSystemTheme();

  // Restore saved language from platform KV storage
  initI18nLanguage().catch(console.error);

  // Flush pending state writes before window closes
  window.addEventListener("beforeunload", () => {
    flushAllWrites();
  });

  // Initialize database and load books
  desktopDataRootReady.then(() => {
    useLibraryStore.getState().loadBooks();
  });

  // Refresh library store when books/tags change
  onLibraryChanged((deletedTags) => useLibraryStore.getState().loadBooks(deletedTags));

  // Fire-and-forget: preload foliate-js core modules so they're cached for later use
  import("foliate-js/view.js").catch(() => {});
  import("foliate-js/paginator.js").catch(() => {});

  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error("Root element not found");
  }

  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});