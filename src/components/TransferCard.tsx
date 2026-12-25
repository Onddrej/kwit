"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { copyText } from "@/lib/clipboard";
import { S } from "@/lib/i18n";
import { isStandalone } from "@/lib/install";
import { formatCode } from "@/lib/invite";
import { createTransfer } from "@/lib/store";
import { Icon } from "./icons";

const noop = () => () => {};

/** Prenos všetkých skupín z tohto zariadenia (alebo prehliadača) do inej appky jedným krátkym kódom. */
export function TransferCard({ count }: { count: number }) {
  const standalone = useSyncExternalStore(noop, isStandalone, () => false);
  const [transfer, setTransfer] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!transfer) return;
    const t = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(t);
  }, [transfer]);

  if (!count) return null;
  const left = transfer ? Math.ceil((Date.parse(transfer.expiresAt) - now) / 60_000) : 0;
  const expired = transfer !== null && left <= 0;

  const create = async () => {
    setError("");
    setBusy(true);
    try {
      setTransfer(await createTransfer());
      setNow(Date.now());
      setCopied(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : S.transferCode.failed);
    }
    setBusy(false);
  };

  return (
    <div className="card" style={{ padding: 16, marginTop: 12 }}>
      <b>{S.transferCode.title}</b>
      <p className="mu small" style={{ margin: "4px 0 10px" }}>
        {standalone ? S.transferCode.textInstalled : S.transferCode.textBrowser} {S.transferCode.count(count)}
      </p>
      {transfer && !expired ? (
        <>
          <div className="codebox" aria-label={S.transferCode.code(transfer.code.split("").join(" "))}>{formatCode(transfer.code)}</div>
          <div className="mu small" style={{ textAlign: "center", marginTop: 6 }}>{S.transferCode.validFor(left)}</div>
          <button
            className="btn soft block"
            style={{ marginTop: 10 }}
            onClick={async () => {
              await copyText(transfer.code);
              setCopied(true);
            }}
          >
            {copied ? S.transferCode.copied : S.transferCode.copy}
          </button>
        </>
      ) : (
        <button className="btn block" disabled={busy} onClick={() => void create()}>
          {busy ? S.transferCode.creating : expired ? S.transferCode.expired : S.transferCode.create}
        </button>
      )}
      {error && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {error}</div>}
    </div>
  );
}
