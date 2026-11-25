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

/**
 * Presné sumy so spoločnou časťou: každý má vlastnú sumu `own` a zvyšok do `total` (poplatok za stôl, tringelt)
 * sa rozdelí rovnomerne medzi členov s `inCommon`. Pri nich sa uloží aj `own`, aby sa rozpis dal obnoviť.
 * Ak sú vlastné sumy vyššie ako `total`, spoločná časť je 0 a delenie nesedí (computeSplit to nahlási).
 */
export function exactWithCommon(total: Cents, memberIds: string[], own: Cents[], inCommon: boolean[]): { shares: Share[]; common: Cents } {
  const common = Math.max(0, total - own.reduce((a, b) => a + b, 0));
  const parts = allocate(common, inCommon.map((x) => (x ? 1 : 0)));
  const shares = memberIds.map((memberId, i): Share =>
    inCommon[i] ? { memberId, value: own[i] + parts[i], own: own[i] } : { memberId, value: own[i] },
  );
  return { shares, common };
}

/** Rozpis uloženého delenia so spoločnou časťou (na úpravu výdavku); null, ak výdavok spoločnú časť nemá. */
export function commonBreakdown(shares: Share[]): { own: Record<string, Cents>; commonIds: string[] } | null {
  if (!shares.some((s) => s.own !== undefined)) return null;
  return {
    own: Object.fromEntries(shares.map((s) => [s.memberId, s.own ?? s.value])),
    commonIds: shares.filter((s) => s.own !== undefined).map((s) => s.memberId),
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
  const valid = total > 0 && diff === 0 && participants > 0;
  return { amounts, diff, valid };
}
