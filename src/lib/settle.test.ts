import { describe, expect, it } from "vitest";
import { computeBalances, suggestPayments } from "./balances";
import type { Share, SplitMode, Transaction } from "./types";

/** Deterministický generátor, aby bol test opakovateľný. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Najmenší možný počet platieb: počet nenulových zostatkov mínus najviac disjunktných podskupín s nulovým súčtom. */
function minPayments(values: number[]): number {
  const v = values.filter((x) => x !== 0);
  const n = v.length;
  const sum = new Array<number>(1 << n).fill(0);
  const dp = new Array<number>(1 << n).fill(0);
  for (let mask = 1; mask < 1 << n; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask & (mask - 1)] + v[low];
    let best = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) best = Math.max(best, dp[mask ^ (1 << i)]);
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }
  return n - dp[(1 << n) - 1];
}

describe("vyrovnanie na náhodných skupinách", () => {
  it("platby vždy presne vynulujú zostatky", () => {
    const r = rng(20261117);
    const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    for (let g = 0; g < 3000; g++) {
      const n = int(2, 8);
      const members = Array.from({ length: n }, (_, i) => ({ id: `m${i}`, name: `m${i}` }));
      const pick = () => members[int(0, n - 1)].id;
      const txs: Transaction[] = [];
      for (let k = int(1, 30); k > 0; k--) {
        const amount = int(1, 500000);
        const transfer = r() < 0.15;
        const mode: SplitMode = transfer ? "exact" : (["equal", "weight", "percent", "exact"] as const)[int(0, 3)];
        const who = transfer ? [pick()] : members.filter(() => r() < 0.7).map((m) => m.id);
        if (!who.length) who.push(pick());
        let shares: Share[];
        if (mode === "equal") shares = who.map((id) => ({ memberId: id, value: 1 }));
        else if (mode === "weight") shares = who.map((id) => ({ memberId: id, value: int(1, 5) }));
        else {
          // percentá (súčet 10000) aj presné sumy (súčet = amount) z náhodných rezov
          const total = mode === "percent" ? 10000 : amount;
          const cuts = who.slice(1).map(() => int(0, total)).sort((a, b) => a - b);
          shares = who.map((id, i) => ({ memberId: id, value: (cuts[i] ?? total) - (cuts[i - 1] ?? 0) }));
        }
        const first = int(0, amount);
        const payers = r() < 0.2 ? [{ memberId: pick(), amount: first }, { memberId: pick(), amount: amount - first }] : [{ memberId: pick(), amount }];
        txs.push({ id: `t${k}`, groupId: "g", type: transfer ? "transfer" : "expense", title: "x", amount, date: "2026-01-01", payers, splitMode: mode, shares } as Transaction);
      }

      const bal = computeBalances(members, txs);
      expect([...bal.values()].reduce((a, b) => a + b, 0)).toBe(0);

      const payments = suggestPayments(bal);
      const left = new Map(bal);
      for (const p of payments) {
        expect(p.amount).toBeGreaterThan(0);
        expect(p.from).not.toBe(p.to);
        expect(bal.get(p.from)!).toBeLessThan(0);
        expect(bal.get(p.to)!).toBeGreaterThan(0);
        left.set(p.from, left.get(p.from)! + p.amount);
        left.set(p.to, left.get(p.to)! - p.amount);
      }
      // po všetkých platbách je každý presne na nule: nikto nezaplatí viac ani menej, než dlží
      expect([...left.values()].every((v) => v === 0)).toBe(true);

      const nonzero = [...bal.values()].filter((v) => v !== 0);
      expect(payments.length).toBeLessThanOrEqual(Math.max(0, nonzero.length - 1));
      expect(payments.length).toBe(minPayments(nonzero));
    }
  });

  it("pri okrúhlych sumách nájde najmenej platieb", () => {
    const r = rng(7);
    for (let g = 0; g < 20000; g++) {
      const n = 2 + Math.floor(r() * 7);
      const v = Array.from({ length: n - 1 }, () => Math.floor(r() * 21) - 10);
      v.push(-v.reduce((a, b) => a + b, 0));
      const bal = new Map(v.map((x, i) => [`m${i}`, x * 100]));
      const payments = suggestPayments(bal);
      for (const p of payments) {
        bal.set(p.from, bal.get(p.from)! + p.amount);
        bal.set(p.to, bal.get(p.to)! - p.amount);
      }
      expect([...bal.values()].every((x) => x === 0)).toBe(true);
      expect(payments.length).toBe(minPayments(v));
    }
  });

  it("spojí dvojice, ktoré sa vyrovnajú presne", () => {
    const bal = new Map([["a", -300], ["b", 600], ["c", -600], ["d", 800], ["e", -500], ["f", 700], ["g", -700]]);
    expect(suggestPayments(bal)).toEqual([
      { from: "g", to: "f", amount: 700 },
      { from: "c", to: "b", amount: 600 },
      { from: "e", to: "d", amount: 500 },
      { from: "a", to: "d", amount: 300 },
    ]);
  });

  it("veľká skupina sa vyrovná rýchlo a presne", () => {
    const r = rng(3);
    for (const n of [16, 17, 50]) {
      const v = Array.from({ length: n - 1 }, () => Math.floor(r() * 200001) - 100000);
      v.push(-v.reduce((a, b) => a + b, 0));
      const bal = new Map(v.map((x, i) => [`m${i}`, x]));
      const start = performance.now();
      const payments = suggestPayments(bal);
      expect(performance.now() - start).toBeLessThan(500);
      for (const p of payments) {
        bal.set(p.from, bal.get(p.from)! + p.amount);
        bal.set(p.to, bal.get(p.to)! - p.amount);
      }
      expect([...bal.values()].every((x) => x === 0)).toBe(true);
      expect(payments.length).toBeLessThan(n);
    }
  });
});
