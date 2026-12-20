import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { LocaleProvider } from "./i18n";
import "./index.css";

// Register Service Worker for offline-first PWA
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        console.log("✅ Service Worker registered:", registration);
      })
      .catch((error) => {
        console.warn("⚠️ Service Worker registration failed:", error);
      });
  });
}

// Request notification permission
if ("Notification" in window && Notification.permission === "default") {
  Notification.requestPermission().then(() => {
    console.log("📬 Notification permission:", Notification.permission);
  });
}

// Request persistent storage
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().then(persistent => {
    console.log('💾 Persistent storage:', persistent ? 'enabled' : 'denied');
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <LocaleProvider><App /></LocaleProvider>
  </React.StrictMode>
);
