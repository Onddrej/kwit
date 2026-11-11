"use client";

import { useEffect } from "react";
import { Avatar } from "./ui";
import "./myview.css";
import { memberColor } from "@/lib/colors";
import { fmt, unit } from "@/lib/format";
import type { Group, Payment } from "@/lib/types";

/** Potvrdenie pred zaznamenaním platby z navrhovaného vyrovnania. Zaznamená sa ako prevod, ktorý sa dá hneď vrátiť späť. */
export function ConfirmPayment({ group, payment, onConfirm, onCancel }: { group: Group; payment: Payment; onConfirm: () => void; onCancel: () => void }) {
  const name = (id: string) => group.members.find((m) => m.id === id)?.name ?? "?";
  const me = group.meId;
  const u = unit(group.currency);
  const paid = me === payment.from;
  const received = me === payment.to;

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onCancel]);

  const title = paid ? "Potvrdiť platbu" : received ? "Potvrdiť prijatie" : "Zaznamenať prevod";
  // bez skloňovania mien: kto komu sa vidí v riadku s avatarmi vyššie
  const text = paid
    ? `Označiť platbu ${fmt(payment.amount)} ${u} ako zaplatenú?`
    : received
      ? `Označiť platbu ${fmt(payment.amount)} ${u} ako prijatú?`
      : `Zaznamenať prevod ${fmt(payment.amount)} ${u}?`;
  const yes = paid ? "Áno, zaplatené" : received ? "Áno, prijaté" : "Zaznamenať";

  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label={title} onClick={onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2 className="big" style={{ fontSize: 20 }}>{title}</h2>
        <div className="cp-row">
          <Avatar name={name(payment.from)} color={memberColor(group, payment.from)} />
          <span className="mu">→</span>
          <Avatar name={name(payment.to)} color={memberColor(group, payment.to)} />
          <b className="cp-amt tn">{fmt(payment.amount)} {u}</b>
        </div>
        <p className="cp-text">{text}</p>
        <p className="mu small" style={{ marginTop: 4 }}>Zaznamená sa ako prevod v skupine. Hneď po tom ho môžeš vrátiť späť.</p>
        <div className="cp-btns">
          <button type="button" className="btn soft" onClick={onCancel}>Zrušiť</button>
          <button type="button" className="btn" autoFocus onClick={onConfirm}>{yes}</button>
        </div>
      </div>
    </div>
  );
}
