"use client";

import "./myview.css";
import { Sheet } from "./Sheet";
import { balanceBreakdown } from "@/lib/balances";
import { fmt, unit } from "@/lib/format";
import { S } from "@/lib/i18n";
import type { Group, Payment, Transaction } from "@/lib/types";

/** Vysvetlenie, prečo platíš práve tomuto členovi: tvoj dlh je voči skupine a vzniká z tvojich podielov. */
export function WhyPayment({ group, txs, payment, onCheck, onClose }: { group: Group; txs: Transaction[]; payment: Payment; onCheck: () => void; onClose: () => void }) {
  const u = unit(group.currency);
  const name = group.members.find((m) => m.id === payment.to)?.name ?? "?";
  const { shares, paid, transfers } = balanceBreakdown(txs, payment.from);
  const debt = shares - paid - transfers;
  const title = S.mine.why(name);

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="why-p">{S.why.intro(`${fmt(debt)} ${u}`)}</p>
      <div className="why-calc tn">
        <div><span>{S.why.shares}</span><span>{fmt(shares)} {u}</span></div>
        <div><span>{S.why.paid}</span><span>− {fmt(paid)} {u}</span></div>
        {transfers !== 0 && (
          <div><span>{transfers > 0 ? S.why.sent : S.why.received}</span><span>{transfers > 0 ? "−" : "+"} {fmt(Math.abs(transfers))} {u}</span></div>
        )}
        <div><span>{S.why.left}</span><span>{fmt(debt)} {u}</span></div>
      </div>
      {payment.amount !== debt && <p className="why-p">{S.why.covers(`${fmt(payment.amount)} ${u}`)}</p>}
      {/* bez skloňovania mien a bez rodu */}
      <p className="why-p">{S.why.matched(name)}</p>
      <div className="why-tip"><b>{S.why.tipTitle}</b>{S.why.tip}</div>
      <div className="why-btns">
        <button type="button" className="btn block" data-autofocus="" onClick={onCheck}>{S.why.check}</button>
        <button type="button" className="btn soft block" onClick={onClose}>{S.why.ok}</button>
      </div>
    </Sheet>
  );
}
