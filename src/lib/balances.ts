import { computeSplit } from "./split";
import type { Cents, Member, Payment, Transaction } from "./types";

/** Zostatok každého člena: koľko zaplatil mínus koľko mu patrí zaplatiť. Kladné = v pluse. */
export function computeBalances(members: Member[], txs: Transaction[]): Map<string, Cents> {
  const bal = new Map<string, Cents>(members.map((m) => [m.id, 0]));
  const add = (id: string, v: Cents) => bal.set(id, (bal.get(id) ?? 0) + v);
  for (const tx of txs) {
    for (const p of tx.payers) add(p.memberId, p.amount);
    const { amounts } = computeSplit(tx.amount, tx.splitMode, tx.shares);
    tx.shares.forEach((s, i) => add(s.memberId, -amounts[i]));
  }
  return bal;
}

/**
 * Navrhne čo najmenej platieb na vyrovnanie: najväčší dlžník platí najväčšiemu veriteľovi.
 */
export function suggestPayments(balances: Map<string, Cents>): Payment[] {
  const debtors = [...balances].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const creditors = [...balances].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const byAmount = (a: { v: number }, b: { v: number }) => b.v - a.v;
  const out: Payment[] = [];
  debtors.sort(byAmount);
  creditors.sort(byAmount);
  while (debtors.length && creditors.length) {
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d.v, c.v);
    out.push({ from: d.id, to: c.id, amount });
    d.v -= amount;
    c.v -= amount;
    if (d.v === 0) debtors.shift();
    if (c.v === 0) creditors.shift();
    debtors.sort(byAmount);
    creditors.sort(byAmount);
  }
  return out;
}
