"use client";

import { useState, useSyncExternalStore } from "react";
import { copyText } from "@/lib/clipboard";
import { S } from "@/lib/i18n";
import { detectPlatform, hideInstallNudge, isStandalone, promptInstall, useCanInstall, useInstallNudgeHidden, type Platform } from "@/lib/install";
import { formatCode } from "@/lib/invite";
import { createTransfer } from "@/lib/store";
import { Icon } from "./icons";
import { Sheet } from "./Sheet";

const noop = () => () => {};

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
      setError(e instanceof Error ? e.message : S.transferCode.failed);
    }
    setBusy(false);
  };

  const install = async () => {
    if (!ios && canInstall) {
      if (await promptInstall()) {
        hideInstallNudge();
        setMsg(S.install.installed);
      }
      return;
    }
    setSheet(true);
    if (withCode && !transfer) void makeCode();
  };

  const later = () => {
    hideInstallNudge();
    setMsg(S.install.hidden);
  };

  const done = () => {
    setSheet(false);
    hideInstallNudge();
    if (withCode) setMsg(S.install.codeLater);
  };

  const steps = ios ? S.install.iosShort : S.install.steps[platform];
  const until = transfer ? new Date(transfer.expiresAt).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <>
      <div className="card inst-nudge">
        <div className="install-ico"><Icon name="down" size={20} /></div>
        <div className="grow" style={{ minWidth: 0 }}>
          <b>{S.install.nudgeTitle}</b>
          <p className="mu small" style={{ margin: "2px 0 10px" }}>{S.install.nudgeText}</p>
          <div className="row" style={{ gap: 8, justifyContent: "flex-start" }}>
            <button type="button" className="btn sm xs" onClick={() => void install()}>{S.install.install}</button>
            <button type="button" className="btn sm xs soft" onClick={later}>{S.install.notNow}</button>
          </div>
        </div>
      </div>

      {sheet && (
        <Sheet title={ios ? S.install.iosTitle : S.install.title} onClose={() => setSheet(false)}>
          <p className="mu small" style={{ margin: "4px 0 12px" }}>
            {withCode ? S.install.halfMinuteCode : S.install.halfMinute}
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
                <span>{S.install.enterCode}</span>
              </li>
            )}
          </ol>

          {withCode && (
            <div style={{ marginTop: 12 }}>
              {transfer ? (
                <>
                  <div className="codebox" aria-label={S.transferCode.code(transfer.code.split("").join(" "))}>{formatCode(transfer.code)}</div>
                  <div className="mu small" style={{ textAlign: "center", marginTop: 6 }}>{S.transferCode.validUntil(until)}</div>
                  <button
                    type="button"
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
              ) : error ? (
                <>
                  <div className="banner warn" role="alert"><Icon name="alert" size={16} /> {error}</div>
                  <button type="button" className="btn soft block" style={{ marginTop: 10 }} disabled={busy} onClick={() => void makeCode()}>{S.retry}</button>
                </>
              ) : (
                <div className="codebox mu" aria-live="polite" style={{ fontSize: "var(--fs-base)", letterSpacing: 0 }}>{busy ? S.transferCode.creatingLong : " "}</div>
              )}
              <p className="banner info" style={{ marginTop: 10, fontWeight: 500 }}>
                {S.install.whyCode}
              </p>
            </div>
          )}

          <button type="button" className="btn block" style={{ marginTop: 14 }} onClick={done}>{S.done}</button>
        </Sheet>
      )}
    </>
  );
}
