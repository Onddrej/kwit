"use client";

import { useEffect, useState } from "react";
import { initInstall } from "@/lib/install";
import { fmtDateTime, plural } from "@/lib/format";
import { failureReason } from "@/lib/sync";
import { LogoMark } from "./Logo";
import { Splash } from "./Splash";
import { discardFailed, retryFailed, startSync, useFailed, useSyncStatus } from "@/lib/store";

/** Spúšťa synchronizáciu so serverom a ukazuje, keď sú zmeny len lokálne alebo ich server odmietol. */
export function SyncProvider() {
  const { pending, offline, failed, storageFull, storageLow } = useSyncStatus();
  const failedOps = useFailed();
  const [open, setOpen] = useState(false);
  useEffect(() => startSync(), []);
  useEffect(() => initInstall(), []);
  useEffect(() => {
    // service worker len v ostrej verzii, aby nezasahoval do vývoja
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const showSheet = open && failedOps.length > 0;
  return (
    <>
      <Splash />
      {(offline || pending > 0 || failed > 0 || storageFull || storageLow) && (
        <div className="syncbars">
          {storageFull && (
            <div className="syncbar bad" role="alert">
              Úložisko zariadenia je plné. Nezatváraj appku, kým sa zmeny neodošlú, inak sa stratia.
            </div>
          )}
          {storageLow && !storageFull && (
            <div className="syncbar" role="status">
              Úložisko zariadenia je takmer plné. Zmeny sa odošlú, ale dáta skupín nemusia byť dostupné offline.
            </div>
          )}
          {failed > 0 && (
            <button type="button" className="syncbar bad" onClick={() => setOpen(true)}>
              {failed === 1 ? "1 zmenu sa nepodarilo uložiť" : `${failed} ${failed < 5 ? "zmeny" : "zmien"} sa nepodarilo uložiť`} · <u>Zobraziť</u>
            </button>
          )}
          {(offline || pending > 0) && (
            <div className="syncbar" role="status">
              {!offline && <LogoMark anim="load" tone="current" size={12} className="syncbar-coin" />}
              {offline ? "Bez pripojenia k serveru" : "Odosielam zmeny"}
              {pending ? ` · čaká ${plural(pending, "zmena", "zmeny", "zmien")}` : ""}
              {offline && pending ? ", odošlú sa po pripojení" : ""}
            </div>
          )}
        </div>
      )}
      {showSheet && (
        <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Neuložené zmeny" onClick={() => setOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2 className="big" style={{ fontSize: 20 }}>Neuložené zmeny</h2>
            <p className="mu small" style={{ margin: "4px 0 12px" }}>
              Tieto zmeny server neprijal, preto ich ostatní nevidia. Ostávajú uložené v tomto zariadení, kým ich nepošleš znova alebo nezahodíš.
            </p>
            <div className="card list" style={{ boxShadow: "none", background: "var(--bg)" }}>
              {failedOps.map((op) => (
                <div key={op.id} className="rowi" style={{ alignItems: "flex-start" }}>
                  <div className="grow">
                    <b className="clamp2">{op.label}</b>
                    <div className="small neg">{failureReason(op.error)}</div>
                    <div className="mu small">{fmtDateTime(op.at)}</div>
                  </div>
                  <button type="button" className="btn sm" onClick={() => retryFailed(op.id)}>Skúsiť znova</button>
                  <button type="button" className="btn sm red" onClick={() => { if (confirm("Naozaj zahodiť túto zmenu? Nedá sa to vrátiť.")) discardFailed(op.id); }}>Zahodiť</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn soft block" style={{ marginTop: 12 }} onClick={() => setOpen(false)}>Zavrieť</button>
          </div>
        </div>
      )}
    </>
  );
}
