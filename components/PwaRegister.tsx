"use client";

import { useEffect } from "react";

/** Registers the service worker for offline access to saved guides. */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline support is progressive enhancement */
      });
    }
  }, []);
  return null;
}
