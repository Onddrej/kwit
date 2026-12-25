"use client";

import { Sheet, SheetButtons } from "./Sheet";
import { Avatar } from "./ui";
import "./myview.css";
import { memberColor } from "@/lib/colors";
import { fmt, unit } from "@/lib/format";
import { S } from "@/lib/i18n";
import type { Group, Payment } from "@/lib/types";

/** Potvrdenie pred zaznamenaním platby z navrhovaného vyrovnania. Zaznamená sa ako prevod, ktorý sa dá hneď vrátiť späť. */
export function ConfirmPayment({ group, payment, onConfirm, onCancel }: { group: Group; payment: Payment; onConfirm: () => void; onCancel: () => void }) {
  const name = (id: string) => group.members.find((m) => m.id === id)?.name ?? "?";
  const me = group.meId;
  const u = unit(group.currency);
  const paid = me === payment.from;
  const received = me === payment.to;

  const title = paid ? S.confirm.payTitle : received ? S.confirm.receiveTitle : S.confirm.recordTitle;
  // bez skloňovania mien: kto komu sa vidí v riadku s avatarmi vyššie
  const text = (paid ? S.confirm.payText : received ? S.confirm.receiveText : S.confirm.recordText)(`${fmt(payment.amount)} ${u}`);
  const yes = paid ? S.confirm.payYes : received ? S.confirm.receiveYes : S.groupPage.record;

  return (
    <Sheet title={title} onClose={onCancel}>
      <div className="cp-row">
        <Avatar name={name(payment.from)} color={memberColor(group, payment.from)} />
        <span className="mu">→</span>
        <Avatar name={name(payment.to)} color={memberColor(group, payment.to)} />
        <b className="cp-amt tn">{fmt(payment.amount)} {u}</b>
      </div>
      <p className="cp-text">{text}</p>
      <p className="mu small" style={{ marginTop: 4 }}>{S.confirm.hint}</p>
      <SheetButtons>
        <button type="button" className="btn soft" onClick={onCancel}>{S.cancel}</button>
        <button type="button" className="btn" data-autofocus="" onClick={onConfirm}>{yes}</button>
      </SheetButtons>
    </Sheet>
  );
}
