"use client";

import { useState, useSyncExternalStore } from "react";
import { copyText } from "@/lib/clipboard";
import { detectPlatform, hideInstallNudge, isStandalone, promptInstall, useCanInstall, useInstallNudgeHidden, type Platform } from "@/lib/install";
import { formatCode } from "@/lib/invite";
import { createTransfer } from "@/lib/store";
import { Icon } from "./icons";
import { INSTALL_STEPS } from "./InstallCard";

const noop = () => () => {};

const IOS_STEPS = [
  "Ťukni v Safari na Zdieľať (štvorec so šípkou nahor). Ak ho nevidíš, je v ponuke pod tromi bodkami.",
  "Vyber Pridať na plochu a potvrď.",
];

/**
 * Výzva „Kwit ako aplikácia“ pod zoznamom skupín. Ukáže sa, len keď Kwit nebeží ako nainštalovaná appka.
 * Android, Chrome a Edge: systémové okno inštalácie. iPhone: návod a rovno prenosový kód, lebo appka na ploche
 * má na iPhone vlastné úložisko a skupiny zo Safari v nej nie sú. „Teraz nie“ ju skryje na 30 dní.
 */
export function InstallNudge({ canTransfer }: { canTransfer: boolean }) {
  const canInstall = useCanInstall();
  const platform = useSyncExternalStore<Platform | null>(noop, detectPlatform, () => null);
  const standalone = useSyncExternalStore(noop, isStandalone, () => true);
  const hidden = useInstallNudgeHidden();
  const [sheet, setSheet] = useState(false);
  const [msg, setMsg] = useState("");
  const [transfer, setTransfer] = useState<{ code: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  if (msg) {
    return (
      <div className="banner ok" role="status" style={{ marginTop: 12 }}>
        <Icon name="check" size={16} /> {msg}
      </div>
    );
  }
  if (!platform || standalone || hidden) return null;
  // na počítači len vtedy, keď to prehliadač vie jedným klikom; návod pre počítač ostáva v Profile
  if (platform === "desktop" && !canInstall) return null;

  const ios = platform === "ios";
  const withCode = ios && canTransfer;

  const makeCode = async () => {
    setError("");
    setBusy(true);
    try {
      setTransfer(await createTransfer());
      setCopied(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kód sa nepodarilo vytvoriť.");
    }
    setBusy(false);
  };

  const install = async () => {
    if (!ios && canInstall) {
      if (await promptInstall()) {
        hideInstallNudge();
        setMsg("Kwit je nainštalovaný. Nájdeš ho medzi aplikáciami.");
      }
      return;
    }
    setSheet(true);
    if (withCode && !transfer) void makeCode();
  };

  const later = () => {
    hideInstallNudge();
    setMsg("Skryté na 30 dní. Inštalácia je stále v Profile.");
  };

  const done = () => {
    setSheet(false);
    hideInstallNudge();
    if (withCode) setMsg("Nový prenosový kód si kedykoľvek vytvoríš v Profile, v časti Preniesť skupiny.");
  };

  const steps = ios ? IOS_STEPS : INSTALL_STEPS[platform].steps;
  const until = transfer ? new Date(transfer.expiresAt).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <>
      <div className="card inst-nudge">
        <div className="install-ico"><Icon name="down" size={20} /></div>
        <div className="grow" style={{ minWidth: 0 }}>
          <b>Kwit ako aplikácia</b>
          <p className="mu small" style={{ margin: "2px 0 10px" }}>Otvorí sa z plochy bez prehliadača a funguje aj offline.</p>
          <div className="row" style={{ gap: 8, justifyContent: "flex-start" }}>
            <button type="button" className="btn sm" onClick={() => void install()}>Nainštalovať</button>
            <button type="button" className="btn sm soft" onClick={later}>Teraz nie</button>
          </div>
        </div>
      </div>

      {sheet && (
        <div className="sheet-back" role="dialog" aria-modal="true" aria-label={ios ? "Pridaj Kwit na plochu" : "Nainštaluj Kwit"} onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="sheet">
            <h2 className="big" style={{ fontSize: 20 }}>{ios ? "Pridaj Kwit na plochu" : "Nainštaluj Kwit"}</h2>
            <p className="mu small" style={{ margin: "4px 0 12px" }}>
              {withCode ? "Trvá to pol minúty. Skupiny si do appky prenesieš jedným kódom." : "Trvá to pol minúty."}
            </p>
            <ol className="install-steps">
              {steps.map((s, i) => (
                <li key={s}>
                  <span className="install-n">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
              {withCode && (
                <li>
                  <span className="install-n">{steps.length + 1}</span>
                  <span>Otvor Kwit z plochy, ťukni na Pripojiť sa ku skupine a do políčka na odkaz zadaj tento kód:</span>
                </li>
              )}
            </ol>

            {withCode && (
              <div style={{ marginTop: 12 }}>
                {transfer ? (
                  <>
                    <div className="codebox" aria-label={`Prenosový kód ${transfer.code.split("").join(" ")}`}>{formatCode(transfer.code)}</div>
                    <div className="mu small" style={{ textAlign: "center", marginTop: 6 }}>Platí do {until} a dá sa použiť raz.</div>
                    <button
                      type="button"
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
                ) : error ? (
                  <>
                    <div className="banner warn" role="alert"><Icon name="alert" size={16} /> {error}</div>
                    <button type="button" className="btn soft block" style={{ marginTop: 10 }} disabled={busy} onClick={() => void makeCode()}>Skúsiť znova</button>
                  </>
                ) : (
                  <div className="codebox mu" aria-live="polite" style={{ fontSize: 15, letterSpacing: 0 }}>{busy ? "Vytváram prenosový kód…" : " "}</div>
                )}
                <p className="banner info" style={{ marginTop: 10, fontWeight: 500 }}>
                  Prečo kód: appka na ploche má na iPhone vlastné úložisko, skupiny zo Safari v nej na začiatku nie sú.
                </p>
              </div>
            )}

            <button type="button" className="btn block" style={{ marginTop: 14 }} onClick={done}>Hotovo</button>
          </div>
        </div>
      )}
    </>
  );
}
