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

/** Do koľkých nevyrovnaných členov sa hľadá zaručene najmenší počet platieb (2^n kombinácií). */
const EXACT_LIMIT = 16;

type Open = { id: string; v: Cents };

/** Vyrovná jednu skupinu s nulovým súčtom: najväčší dlžník platí najväčšiemu veriteľovi. */
function settle(group: Open[]): Payment[] {
  const debtors = group.filter((x) => x.v < 0).map((x) => ({ id: x.id, v: -x.v }));
  const creditors = group.filter((x) => x.v > 0).map((x) => ({ ...x }));
  const byAmount = (a: Open, b: Open) => b.v - a.v;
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

/**
 * Rozdelí členov na čo najviac podskupín, ktoré sa vedia vyrovnať medzi sebou (súčet zostatkov 0).
 * Každá podskupina s k členmi potrebuje k - 1 platieb, takže viac podskupín znamená menej platieb.
 */
function zeroSumGroups(open: Open[]): Open[][] {
  const n = open.length;
  const size = 1 << n;
  const sum = new Float64Array(size);
  const best = new Uint8Array(size);
  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask & (mask - 1)] + open[low].v;
    let top = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i) && best[mask ^ (1 << i)] > top) top = best[mask ^ (1 << i)];
    best[mask] = top + (sum[mask] === 0 ? 1 : 0);
  }
  // cesta späť: členovia odobratí medzi dvoma maskami s nulovým súčtom tvoria jednu podskupinu
  const groups: Open[][] = [];
  let group: Open[] = [];
  let mask = size - 1;
  while (mask) {
    const want = best[mask] - (sum[mask] === 0 ? 1 : 0);
    let i = 0;
    while (!(mask & (1 << i)) || best[mask ^ (1 << i)] !== want) i++;
    group.push(open[i]);
    mask ^= 1 << i;
    if (sum[mask] === 0) {
      groups.push(group);
      group = [];
    }
  }
  return groups;
}

/**
 * Navrhne platby na vyrovnanie. Do 16 nevyrovnaných členov je ich zaručene najmenej, ako sa dá;
 * pri väčších skupinách platí najväčší dlžník najväčšiemu veriteľovi (najviac o jednu menej platieb než členov).
 */
export function suggestPayments(balances: Map<string, Cents>): Payment[] {
  const open: Open[] = [...balances].filter(([, v]) => v !== 0).map(([id, v]) => ({ id, v }));
  const balanced = open.reduce((s, x) => s + x.v, 0) === 0;
  const groups = balanced && open.length <= EXACT_LIMIT ? zeroSumGroups(open) : [open];
  // najväčšie platby navrchu; pri rovnakej sume ostáva poradie členov
  return groups.flatMap(settle).sort((a, b) => b.amount - a.amount);
}
