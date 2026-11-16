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

export interface BalanceBreakdown {
  /** Súčet podielov člena na výdavkoch. */
  shares: Cents;
  /** Koľko člen zaplatil za výdavky. */
  paid: Cents;
  /** Prevody: poslané mínus prijaté. */
  transfers: Cents;
}

/** Z čoho sa skladá zostatok člena. Platí: zostatok = paid + transfers - shares. */
export function balanceBreakdown(txs: Transaction[], memberId: string): BalanceBreakdown {
  const out: BalanceBreakdown = { shares: 0, paid: 0, transfers: 0 };
  for (const tx of txs) {
    const paid = tx.payers.reduce((s, p) => (p.memberId === memberId ? s + p.amount : s), 0);
    const { amounts } = computeSplit(tx.amount, tx.splitMode, tx.shares);
    const share = tx.shares.reduce((s, sh, i) => (sh.memberId === memberId ? s + amounts[i] : s), 0);
    if (tx.type === "expense") {
      out.paid += paid;
      out.shares += share;
    } else {
      out.transfers += paid - share;
    }
  }
  return out;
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
