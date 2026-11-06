"use client";

import { useEffect } from "react";
import { initInstall } from "@/lib/install";
import { startSync, useSyncStatus } from "@/lib/store";

/** Spúšťa synchronizáciu so serverom a ukazuje, keď sú zmeny len lokálne. */
export function SyncProvider() {
  const { pending, offline } = useSyncStatus();
  useEffect(() => startSync(), []);
  useEffect(() => initInstall(), []);
  useEffect(() => {
    // service worker len v ostrej verzii, aby nezasahoval do vývoja
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  if (!offline && !pending) return null;
  return (
    <div className="syncbar" role="status">
      {offline ? "Bez pripojenia" : "Odosielam zmeny"}
      {pending ? ` · čaká ${pending} ${pending === 1 ? "zmena" : pending < 5 ? "zmeny" : "zmien"}` : ""}
    </div>
  );
}
