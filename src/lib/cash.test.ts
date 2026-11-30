import { describe, expect, it } from "vitest";
import { allWallets, cashRate, foreignCurrencies, usesCash, wallet } from "./cash";
import { computeBalances } from "./balances";
import type { Payer, Transaction } from "./types";

let n = 0;
const base = (over: Partial<Transaction>): Transaction => ({
  id: `t${++n}`, groupId: "g", type: "expense", title: "x", date: "2026-11-25", amount: 0, payers: [], splitMode: "equal", shares: [],
  createdAt: `2026-11-25T10:00:${String(n).padStart(2, "0")}Z`, updatedAt: "", ...over,
});
/** Výber: `cash` MAD (celé) za `eur` (celé), poplatok `fee` MAD. */
const wd = (who: string, cash: number, eur: number, fee = 0, date = "2026-11-25") =>
  base({ type: "withdrawal", date, amount: eur * 100, originalAmount: cash * 100, originalCurrency: "MAD", exchangeRate: eur / cash,
    payers: [{ memberId: who, amount: eur * 100, ...(fee ? { fee: fee * 100 } : {}) }], splitMode: "exact", shares: [{ memberId: who, value: eur * 100 }] });
/** Výdavok `mad` MAD; `payer` platí, s `cash` z hotovosti. */
const exp = (mad: number, payer: Payer | Payer[], rate = 0.091) =>
  base({ amount: Math.round(mad * 100 * rate), originalAmount: mad * 100, originalCurrency: "MAD", exchangeRate: rate,
    payers: Array.isArray(payer) ? payer : [payer], shares: [{ memberId: "a", value: 1 }, { memberId: "b", value: 1 }] });

const group = { currency: "EUR", members: [{ id: "a", name: "Ondrej" }, { id: "b", name: "Babota" }] };

describe("výbery hotovosti", () => {
  it("výber nemení zostatky", () => {
    const bal = computeBalances(group.members, [wd("a", 3000, 280, 35)]);
    expect(bal.get("a")).toBe(0);
    expect(bal.get("b")).toBe(0);
  });

  it("hotovosť sa ukáže, až keď skupina použije cudziu menu", () => {
    expect(usesCash(group, [base({ amount: 1000, payers: [{ memberId: "a", amount: 1000 }] })])).toBe(false);
    expect(usesCash(group, [exp(100, { memberId: "a", amount: 910 })])).toBe(true);
    expect(foreignCurrencies(group, [exp(100, { memberId: "a", amount: 910 }), base({ originalCurrency: "EUR" })])).toEqual(["MAD"]);
  });

  it("zostatok na výlete do Maroka: tri výbery, minuté z hotovosti", () => {
    const txs = [wd("a", 3000, 280, 35), wd("a", 5000, 470, 35, "2026-11-27"), wd("a", 4500, 427, 35, "2026-11-28"), exp(12334, { memberId: "a", amount: 1, cash: true })];
    const w = wallet(txs, "a", "MAD");
    expect(w.cash).toBe(1250000);
    expect(w.base).toBe(117700);
    expect(w.left).toBe(16600);
    expect(w.pockets.map((p) => p.left)).toEqual([0, 0, 16600]);
    // zvyšok je z tretieho výberu, jeho kurz s poplatkom
    expect(cashRate(w, 10000)).toBeCloseTo(427 / 4500, 9);
  });

  it("platba kartou ani cudzia hotovosť sa do zostatku nerátajú", () => {
    const txs = [wd("a", 3000, 280), exp(500, { memberId: "a", amount: 1 }), exp(200, { memberId: "b", amount: 1, cash: true })];
    expect(wallet(txs, "a", "MAD").left).toBe(300000);
  });

  it("výdavok cez dva výbery dostane zmiešaný kurz", () => {
    const txs = [wd("a", 1000, 100), wd("a", 1000, 120, 0, "2026-11-26"), exp(800, { memberId: "a", amount: 1, cash: true })];
    const w = wallet(txs, "a", "MAD");
    // 200 MAD po 0,10 a 300 MAD po 0,12
    expect(cashRate(w, 50000)).toBeCloseTo((200 * 0.1 + 300 * 0.12) / 500, 9);
  });

  it("nad rámec výberov sa použije kurz posledného a zostatok ide do mínusu", () => {
    const txs = [wd("a", 1000, 100), exp(1200, { memberId: "a", amount: 1, cash: true })];
    const w = wallet(txs, "a", "MAD");
    expect(w.left).toBe(-20000);
    expect(cashRate(w, 10000)).toBeCloseTo(0.1, 9);
  });

  it("upravovaný výdavok sa do minutého nezapočíta", () => {
    const e = exp(400, { memberId: "a", amount: 1, cash: true });
    expect(wallet([wd("a", 1000, 100), e], "a", "MAD", e.id).left).toBe(100000);
  });

  it("pri viacerých platiteľoch sa ráta ich suma v cudzej mene", () => {
    const e = exp(300, [{ memberId: "a", amount: 1820, orig: 20000, cash: true }, { memberId: "b", amount: 910, orig: 10000 }]);
    expect(wallet([wd("a", 1000, 100), e], "a", "MAD").left).toBe(80000);
  });

  it("bez výberov nie je kurz z hotovosti", () => {
    expect(cashRate(wallet([], "a", "MAD"), 100)).toBeNull();
    expect(allWallets(group, [exp(100, { memberId: "a", amount: 910 })])).toEqual([]);
  });

  it("hotovosti sú po menách a členoch", () => {
    const usd = base({ ...wd("b", 100, 90), originalCurrency: "USD", date: "2026-11-30" });
    const ws = allWallets(group, [wd("a", 1000, 100), wd("b", 500, 50), usd]);
    expect(ws.map((w) => `${w.currency}:${w.memberId}`)).toEqual(["USD:b", "MAD:a", "MAD:b"]);
  });
});
