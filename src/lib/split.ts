import type { Cents, Payer, Share, SplitMode, Transaction } from "./types";

/**
 * Rozdelí `total` centov podľa pomerov `parts`.
 * Zvyšné centy po zaokrúhlení nadol dostávajú postupne účastníci od prvého.
 */
export function allocate(total: Cents, parts: number[]): Cents[] {
  const sum = parts.reduce((a, b) => a + b, 0);
  if (sum <= 0) return parts.map(() => 0);
  const base = parts.map((p) => Math.floor((total * p) / sum));
  let rest = total - base.reduce((a, b) => a + b, 0);
  for (let i = 0; rest > 0 && i < base.length; i++) {
    if (parts[i] > 0) {
      base[i] += 1;
      rest -= 1;
    }
  }
  return base;
}

/**
 * Prepočíta sumy `parts` pomerne na `total` (napr. z cudzej meny na menu skupiny) tak, aby súčet presne sedel.
 * Zaokrúhľuje nadol a zvyšné centy dostanú tí s najväčším zvyškom po zaokrúhlení (pri zhode skôr prví).
 */
export function rescale(total: Cents, parts: Cents[]): Cents[] {
  const sum = parts.reduce((a, b) => a + b, 0);
  if (sum <= 0) return parts.map(() => 0);
  const exact = parts.map((p) => (total * Math.max(0, p)) / sum);
  const base = exact.map(Math.floor);
  let rest = total - base.reduce((a, b) => a + b, 0);
  const order = parts
    .map((_, i) => i)
    .filter((i) => parts[i] > 0)
    .sort((a, b) => exact[b] - base[b] - (exact[a] - base[a]) || a - b);
  for (let k = 0; rest > 0 && k < order.length; k++, rest--) base[order[k]] += 1;
  return base;
}

/** Delenie presnými sumami zadané v cudzej mene → podiely v mene skupiny (súčet `total`); zadané sumy ostanú v `orig`. */
export function exactToBase(total: Cents, shares: Share[]): Share[] {
  const conv = rescale(total, shares.map((s) => s.value));
  return shares.map((s, i) => ({ ...s, value: conv[i], orig: s.value }));
}

/** Platitelia zadaní v cudzej mene → sumy v mene skupiny (súčet `total`); zadané sumy ostanú v `orig`. */
export function payersToBase(total: Cents, payers: Payer[]): Payer[] {
  const conv = rescale(total, payers.map((p) => p.amount));
  return payers.map((p, i) => ({ memberId: p.memberId, amount: conv[i], orig: p.amount }));
}

type Stored = Pick<Transaction, "amount" | "originalAmount" | "splitMode" | "shares" | "payers">;

/**
 * Podiely uloženého výdavku v mene, v ktorej sa zadával (na úpravu vo formulári). Pri cudzej mene vráti presné sumy z `orig`;
 * staršie výdavky bez `orig` mali delenie v mene skupiny, tie sa prepočítajú späť pomerom súm.
 */
export function inputShares(tx: Stored): Share[] {
  if (tx.splitMode !== "exact" || !tx.originalAmount || !tx.amount) return tx.shares;
  if (tx.shares.some((s) => s.orig !== undefined)) return tx.shares.map(({ orig, ...s }) => ({ ...s, value: orig ?? 0 }));
  const conv = rescale(tx.originalAmount, tx.shares.map((s) => s.value));
  const r = tx.originalAmount / tx.amount;
  return tx.shares.map((s, i) => (s.own === undefined ? { ...s, value: conv[i] } : { ...s, value: conv[i], own: Math.round(s.own * r) }));
}

/** Platitelia uloženého výdavku v mene, v ktorej sa zadával (na úpravu vo formulári); obdobne ako `inputShares`. */
export function inputPayers(tx: Stored): Payer[] {
  if (!tx.originalAmount || !tx.amount) return tx.payers;
  if (tx.payers.some((p) => p.orig !== undefined)) return tx.payers.map((p) => ({ memberId: p.memberId, amount: p.orig ?? 0 }));
  const conv = rescale(tx.originalAmount, tx.payers.map((p) => p.amount));
  return tx.payers.map((p, i) => ({ memberId: p.memberId, amount: conv[i] }));
}

/** Spoločná položka pri delení presnými sumami (voda, predjedlo): suma sa rozdelí rovnomerne medzi `memberIds`. */
export interface SharedItem {
  id: string;
  label: string;
  amount: Cents;
  memberIds: string[];
}

/**
 * Presné sumy so spoločnými položkami a spoločnou časťou: každý má vlastnú sumu `own`, spoločné položky sa delia
 * rovnomerne medzi svojich členov a zvyšok do `total` (poplatok za stôl, tringelt) rovnomerne medzi členov s `inCommon`
 * (ak `splitRest`). Kto sa na niečom z toho podieľa, má uložené aj `own`, aby sa rozpis dal obnoviť.
 * Ak sú sumy vyššie ako `total`, zvyšok je 0 a delenie nesedí (computeSplit to nahlási).
 */
export function exactWithCommon(
  total: Cents,
  memberIds: string[],
  own: Cents[],
  inCommon: boolean[],
  items: SharedItem[] = [],
  splitRest = true,
): { shares: Share[]; common: Cents; itemsTotal: Cents; itemParts: Cents[]; commonParts: Cents[] } {
  const itemParts = memberIds.map(() => 0);
  const mine: SharedItem[][] = memberIds.map(() => []);
  for (const it of items) {
    const part = allocate(it.amount, memberIds.map((id) => (it.memberIds.includes(id) ? 1 : 0)));
    part.forEach((v, i) => {
      itemParts[i] += v;
      if (it.memberIds.includes(memberIds[i])) mine[i].push(it);
    });
  }
  const itemsTotal = itemParts.reduce((a, b) => a + b, 0);
  const common = splitRest ? Math.max(0, total - own.reduce((a, b) => a + b, 0) - itemsTotal) : 0;
  const parts = allocate(common, inCommon.map((x) => (x ? 1 : 0)));
  const shares = memberIds.map((memberId, i): Share => {
    const value = own[i] + itemParts[i] + parts[i];
    if (!inCommon[i] && !mine[i].length) return { memberId, value };
    const s: Share = { memberId, value, own: own[i] };
    if (mine[i].length) s.shared = mine[i].map((it) => ({ key: it.id, label: it.label, total: it.amount }));
    if (!inCommon[i]) s.outCommon = true;
    return s;
  });
  return { shares, common, itemsTotal, itemParts, commonParts: parts };
}

/** Rozpis uloženého delenia so spoločnými položkami (na úpravu výdavku); null, ak výdavok nič také nemá. */
export function commonBreakdown(shares: Share[]): { own: Record<string, Cents>; commonIds: string[]; items: SharedItem[] } | null {
  if (!shares.some((s) => s.own !== undefined)) return null;
  const items = new Map<string, SharedItem>();
  for (const s of shares)
    for (const it of s.shared ?? []) {
      const cur = items.get(it.key) ?? { id: it.key, label: it.label, amount: it.total, memberIds: [] };
      cur.memberIds.push(s.memberId);
      items.set(it.key, cur);
    }
  return {
    own: Object.fromEntries(shares.map((s) => [s.memberId, s.own ?? s.value])),
    commonIds: shares.filter((s) => s.own !== undefined && !s.outCommon).map((s) => s.memberId),
    items: [...items.values()],
  };
}

export interface SplitResult {
  /** Podiel každého člena v centoch, v poradí `shares`. */
  amounts: Cents[];
  /** Súčet podielov mínus celková suma (0 = delenie sedí). */
  diff: Cents;
  valid: boolean;
}

/** Vypočíta podiely členov pre daný mód delenia. */
export function computeSplit(total: Cents, mode: SplitMode, shares: Share[]): SplitResult {
  let amounts: Cents[];
  let diff = 0;
  switch (mode) {
    case "equal":
      amounts = allocate(total, shares.map((s) => (s.value > 0 ? 1 : 0)));
      break;
    case "weight":
      amounts = allocate(total, shares.map((s) => Math.max(0, s.value)));
      break;
    case "percent": {
      const pct = shares.reduce((a, s) => a + s.value, 0);
      if (pct !== 10000) {
        amounts = shares.map((s) => Math.round((total * s.value) / 10000));
        // pri percentách hlásime rozdiel v centoch, aby UI vedelo ukázať, čo chýba
        diff = Math.round((total * pct) / 10000) - total;
        return { amounts, diff, valid: false };
      }
      amounts = allocate(total, shares.map((s) => s.value));
      break;
    }
    case "exact":
      amounts = shares.map((s) => s.value);
      diff = amounts.reduce((a, b) => a + b, 0) - total;
      break;
  }
  const participants = amounts.filter((a) => a > 0).length;
  // záporný podiel (napr. 110 % a −10 %) sa sčítaním vyruší, ale nedáva zmysel
  const valid = total > 0 && diff === 0 && participants > 0 && amounts.every((a) => a >= 0);
  return { amounts, diff, valid };
}
