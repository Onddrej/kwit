"use client";

import "./myview.css";
import { Sheet } from "./Sheet";
import { balanceBreakdown } from "@/lib/balances";
import { fmt, unit } from "@/lib/format";
import type { Group, Payment, Transaction } from "@/lib/types";

/** Vysvetlenie, prečo platíš práve tomuto členovi: tvoj dlh je voči skupine a vzniká z tvojich podielov. */
export function WhyPayment({ group, txs, payment, onCheck, onClose }: { group: Group; txs: Transaction[]; payment: Payment; onCheck: () => void; onClose: () => void }) {
  const u = unit(group.currency);
  const name = group.members.find((m) => m.id === payment.to)?.name ?? "?";
  const { shares, paid, transfers } = balanceBreakdown(txs, payment.from);
  const debt = shares - paid - transfers;
  const title = `Prečo práve ${name}?`;

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="why-p">Tých {fmt(debt)} {u} je tvoj dlh voči celej skupine, nie voči jednému človeku. Takto vznikol:</p>
      <div className="why-calc tn">
        <div><span>Tvoje podiely spolu</span><span>{fmt(shares)} {u}</span></div>
        <div><span>Zaplatené tebou</span><span>− {fmt(paid)} {u}</span></div>
        {transfers !== 0 && (
          <div><span>{transfers > 0 ? "Poslané prevody" : "Prijaté prevody"}</span><span>{transfers > 0 ? "−" : "+"} {fmt(Math.abs(transfers))} {u}</span></div>
        )}
        <div><span>Zostáva doplatiť</span><span>{fmt(debt)} {u}</span></div>
      </div>
      {payment.amount !== debt && <p className="why-p">Táto platba z toho pokrýva {fmt(payment.amount)} {u}, zvyšok je v ďalších platbách.</p>}
      {/* bez skloňovania mien a bez rodu */}
      <p className="why-p">{name} má od skupiny dostať peniaze späť. Kwit vás spojil, aby bolo platieb čo najmenej.</p>
      <div className="why-tip"><b>Nesedí ti suma?</b>Pozri si podiely pri svojich transakciách. Komu platíš, kontrolovať netreba.</div>
      <div className="why-btns">
        <button type="button" className="btn block" data-autofocus="" onClick={onCheck}>Skontrolovať moje transakcie</button>
        <button type="button" className="btn soft block" onClick={onClose}>Rozumiem</button>
      </div>
    </Sheet>
  );
}
