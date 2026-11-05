import type { Cents, Share, SplitMode } from "./types";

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
