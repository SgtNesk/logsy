import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { I18nProvider } from "./i18n/I18nProvider";
import "./index.css";

// Register Service Worker for offline-first PWA
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        if (import.meta.env.DEV) {
          console.log("✅ Service Worker registered:", registration);
        }
      })
      .catch((error) => {
        console.warn("⚠️ Service Worker registration failed:", error);
      });
  });
}

// Request notification permission on app load
if ("Notification" in window && Notification.permission === "default") {
  Notification.requestPermission().then(() => {
    if (import.meta.env.DEV) {
      console.log("📬 Notification permission:", Notification.permission);
    }
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <I18nProvider><App /></I18nProvider>
  </React.StrictMode>
);
