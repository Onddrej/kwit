"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icons";
import { Avatar } from "./ui";
import "./iban.css";
import { memberColor } from "@/lib/colors";
import { fmt, fmtDate, localDay, unit } from "@/lib/format";
import { checkIban, formatIban, recentIbanChange } from "@/lib/iban";
import { payBySquare, qrSvg } from "@/lib/payqr";
import type { Group, Payment } from "@/lib/types";

/** QR PAY by square ako SVG; pri chybe kódovania (napr. nepodporovaný IBAN) sa QR jednoducho neukáže. */
function qrFor(iban: string, amount: number, message: string, name: string): string | null {
  try {
    return qrSvg(payBySquare({ iban, amount, currency: "EUR", message, name }));
  } catch {
    return null;
  }
}

function CopyRow({ label, value, copy, mono }: { label: string; value: string; copy: string; mono?: boolean }) {
  const [done, setDone] = useState(false);
  const run = async (e: React.MouseEvent<HTMLButtonElement>) => {
    try {
      await navigator.clipboard.writeText(copy);
    } catch {
      // bez prístupu k schránke aspoň označíme text, aby sa dal skopírovať ručne
      const el = e.currentTarget.parentElement?.querySelector(".ps-val");
      if (el) window.getSelection()?.selectAllChildren(el);
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <div className="ps-row">
      <div className="grow">
        <div className="ps-lab">{label}</div>
        <div className={`ps-val${mono ? " mono" : ""}`}>{value}</div>
      </div>
      <button type="button" className="ps-copy" onClick={run} aria-label={`Kopírovať: ${label}`}>
        <Icon name={done ? "check" : "copy"} size={15} />{done ? "Skopírované" : "Kopírovať"}
      </button>
    </div>
  );
}

/**
 * Okno „Zaplatiť“ pri platbe z vyrovnania: IBAN príjemcu, suma a správa na skopírovanie, QR PAY by square
 * (len v eurách) a „Zaplatené“, ktoré platbu zaznamená. Príjemca musí mať IBAN.
 */
export function PaySheet({ group, payment, onClose, onPaid, archived }: { group: Group; payment: Payment; onClose: () => void; onPaid: () => void; archived?: boolean }) {
  const to = group.members.find((m) => m.id === payment.to);
  const name = (id: string) => group.members.find((m) => m.id === id)?.name ?? "?";
  const message = `Kwit · ${group.name}`;
  const c = checkIban(to?.iban ?? "");
  const changed = to ? recentIbanChange(group, to) : null;
  const valid = c.ok ? c.iban : null;
  const qr = valid && group.currency === "EUR" ? qrFor(valid, payment.amount, message, to?.name ?? "") : null;

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  if (!to?.iban) return null;
  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label={`Zaplatiť ${to.name}`} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2 className="big" style={{ fontSize: 20 }}>Zaplatiť: {to.name}</h2>
        <div className="ps-to">
          <Avatar name={name(payment.from)} color={memberColor(group, payment.from)} />
          <span className="mu">→</span>
          <Avatar name={to.name} color={memberColor(group, to.id)} />
          <span className="ps-amt">{fmt(payment.amount)} {unit(group.currency)}</span>
        </div>
        {changed && (
          <div className="banner warn" style={{ marginBottom: 8 }}>
            <Icon name="alert" size={16} /> IBAN zmenil(a) {changed.by} ({fmtDate(localDay(changed.at))}). Ak si nie si istý, over si ho priamo u príjemcu.
          </div>
        )}
        <CopyRow label={c.ok && c.bank ? `IBAN · ${c.bank}` : "IBAN"} value={formatIban(to.iban)} copy={to.iban} mono />
        <CopyRow label="Suma" value={`${fmt(payment.amount)} ${unit(group.currency)}`} copy={fmt(payment.amount)} />
        <CopyRow label="Správa pre príjemcu" value={message} copy={message} />
        {qr && (
          <div className="ps-qr">
            <div className="qr" role="img" aria-label="QR kód PAY by square" dangerouslySetInnerHTML={{ __html: qr }} />
            <div><b>Naskenuj v bankovej appke</b><span className="mu small">PAY by square vyplní IBAN, sumu aj správu naraz.</span></div>
          </div>
        )}
        <div className="ps-btns">
          <button type="button" className="btn soft" onClick={onClose}>Zavrieť</button>
          {!archived && <button type="button" className="btn" onClick={onPaid}>Zaplatené</button>}
        </div>
      </div>
    </div>
  );
}
