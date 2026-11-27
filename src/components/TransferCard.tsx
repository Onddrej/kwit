"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { copyText } from "@/lib/clipboard";
import { plural } from "@/lib/format";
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
      setError(e instanceof Error ? e.message : "Kód sa nepodarilo vytvoriť.");
    }
    setBusy(false);
  };

  return (
    <div className="card" style={{ padding: 16, marginTop: 12 }}>
      <b>Preniesť skupiny</b>
      <p className="mu small" style={{ margin: "4px 0 10px" }}>
        {standalone
          ? "Chceš mať skupiny aj v inom zariadení? Vytvor kód a zadaj ho tam v časti Pripojiť sa ku skupine do políčka na odkaz."
          : "Nainštaloval si si Kwit na plochu? Appka má vlastné úložisko a skupiny z prehliadača v nej najprv nevidíš. Vytvor kód a zadaj ho v appke v časti Pripojiť sa ku skupine do políčka na odkaz."}
        {" "}Prenesie sa {plural(count, "skupina", "skupiny", "skupín")}.
      </p>
      {transfer && !expired ? (
        <>
          <div className="codebox" aria-label={`Prenosový kód ${transfer.code.split("").join(" ")}`}>{formatCode(transfer.code)}</div>
          <div className="mu small" style={{ textAlign: "center", marginTop: 6 }}>Platí ešte {plural(left, "minútu", "minúty", "minút")} a dá sa použiť raz.</div>
          <button
            className="btn soft block"
            style={{ marginTop: 10 }}
            onClick={async () => {
              await copyText(transfer.code);
              setCopied(true);
            }}
          >
            {copied ? "✓ Kód skopírovaný" : "Kopírovať kód"}
          </button>
        </>
      ) : (
        <button className="btn block" disabled={busy} onClick={() => void create()}>
          {busy ? "Vytváram…" : expired ? "Kód vypršal, vytvoriť nový" : "Vytvoriť prenosový kód"}
        </button>
      )}
      {error && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {error}</div>}
    </div>
  );
}
