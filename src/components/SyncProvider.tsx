"use client";

import { useEffect, useState } from "react";
import { S } from "@/lib/i18n";
import { initInstall } from "@/lib/install";
import { fmtDateTime } from "@/lib/format";
import { failureReason } from "@/lib/sync";
import { LogoMark } from "./Logo";
import { Sheet } from "./Sheet";
import { Splash } from "./Splash";
import { ask } from "@/lib/ask";
import { discardFailed, opLabel, retryFailed, startSync, useFailed, useSyncStatus } from "@/lib/store";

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

  const discard = async (id: string) => {
    if (await ask({ title: S.sync.discardTitle, text: S.sync.discardText, note: S.noUndo, yes: S.sync.discardYes, danger: true })) discardFailed(id);
  };
  const showSheet = open && failedOps.length > 0;
  return (
    <>
      <Splash />
      {(offline || pending > 0 || failed > 0 || storageFull || storageLow) && (
        <div className="syncbars">
          {storageFull && (
            <div className="syncbar bad" role="alert">
              {S.sync.storageFull}
            </div>
          )}
          {storageLow && !storageFull && (
            <div className="syncbar" role="status">
              {S.sync.storageLow}
            </div>
          )}
          {failed > 0 && (
            <button type="button" className="syncbar bad" onClick={() => setOpen(true)}>
              {S.sync.failed(failed)} · <u>{S.sync.show}</u>
            </button>
          )}
          {(offline || pending > 0) && (
            <div className="syncbar" role="status">
              {!offline && <LogoMark anim="load" tone="current" size={12} className="syncbar-coin" />}
              {offline ? S.sync.offline : S.sync.sending}
              {pending ? S.sync.waiting(pending) : ""}
              {offline && pending ? S.sync.sentLater : ""}
            </div>
          )}
        </div>
      )}
      {showSheet && (
        <Sheet title={S.sync.sheetTitle} onClose={() => setOpen(false)}>
          <p className="mu small" style={{ margin: "4px 0 12px" }}>
            {S.sync.sheetText}
          </p>
          <div className="card list" style={{ boxShadow: "none", background: "var(--bg)" }}>
            {failedOps.map((op) => (
              <div key={op.id} className="rowi" style={{ alignItems: "flex-start" }}>
                <div className="grow">
                  <b className="clamp2">{opLabel(op)}</b>
                  <div className="small neg">{failureReason(op.error)}</div>
                  <div className="mu small">{fmtDateTime(op.at)}</div>
                </div>
                <button type="button" className="btn sm" onClick={() => retryFailed(op.id)}>{S.retry}</button>
                <button type="button" className="btn sm red" onClick={() => void discard(op.id)}>{S.discard}</button>
              </div>
            ))}
          </div>
          <button type="button" className="btn soft block" style={{ marginTop: 12 }} onClick={() => setOpen(false)}>{S.close}</button>
        </Sheet>
      )}
    </>
  );
}
