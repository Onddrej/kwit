import { describe, expect, it } from "vitest";
import { balanceBreakdown, computeBalances, suggestPayments } from "./balances";
import { evaluate } from "./calc";
import { fmt, fmtSigned, parseCents } from "./format";
import { allocate, computeSplit } from "./split";
import type { Transaction } from "./types";

const tx = (p: Partial<Transaction>): Transaction => ({
  id: "t",
  groupId: "g",
  type: "expense",
  title: "x",
  date: "2026-07-12",
  amount: 0,
  payers: [],
  splitMode: "equal",
  shares: [],
  createdAt: "",
  updatedAt: "",
  ...p,
});

describe("allocate", () => {
  it("dá zvyšný cent prvému účastníkovi", () => {
    expect(allocate(1000, [1, 1, 1])).toEqual([334, 333, 333]);
  });
  it("viac zvyšných centov rozdá od prvého", () => {
    expect(allocate(1001, [1, 1, 1])).toEqual([334, 334, 333]);
  });
  it("preskočí neúčastníkov", () => {
    expect(allocate(1000, [0, 1, 1])).toEqual([0, 500, 500]);
  });
});

describe("computeSplit", () => {
  const five = ["a", "b", "c", "d", "e"].map((memberId) => ({ memberId, value: 1 }));
  it("rovnomerne 48,50 na 5", () => {
    const r = computeSplit(4850, "equal", five);
    expect(r.amounts).toEqual([970, 970, 970, 970, 970]);
    expect(r.valid).toBe(true);
  });
  it("presné sumy hlásia rozdiel", () => {
    const r = computeSplit(4850, "exact", [
      { memberId: "a", value: 1500 },
      { memberId: "b", value: 3000 },
    ]);
    expect(r.diff).toBe(-350);
    expect(r.valid).toBe(false);
  });
  it("percentá musia dať 100 %", () => {
    expect(computeSplit(1000, "percent", [{ memberId: "a", value: 5000 }, { memberId: "b", value: 4000 }]).valid).toBe(false);
    const ok = computeSplit(1000, "percent", [{ memberId: "a", value: 3333 }, { memberId: "b", value: 6667 }]);
    expect(ok.valid).toBe(true);
    expect(ok.amounts[0] + ok.amounts[1]).toBe(1000);
  });
  it("váhy", () => {
    expect(computeSplit(900, "weight", [{ memberId: "a", value: 2 }, { memberId: "b", value: 1 }]).amounts).toEqual([600, 300]);
  });
  it("nulová suma nie je platná", () => {
    expect(computeSplit(0, "equal", five).valid).toBe(false);
  });
});

describe("zostatky a vyrovnanie", () => {
  const members = ["o", "p", "j", "m", "t"].map((id) => ({ id, name: id }));
  it("výdavok aj prevod", () => {
    const b = computeBalances(members.slice(0, 2), [
      tx({ amount: 1000, payers: [{ memberId: "o", amount: 1000 }], shares: [{ memberId: "o", value: 1 }, { memberId: "p", value: 1 }] }),
      tx({ type: "transfer", amount: 300, payers: [{ memberId: "p", amount: 300 }], splitMode: "exact", shares: [{ memberId: "o", value: 300 }] }),
    ]);
    expect(b.get("o")).toBe(200);
    expect(b.get("p")).toBe(-200);
  });
  it("navrhne 3 platby ako v dizajne", () => {
    const b = new Map([["o", 8570], ["p", -4820], ["j", -3750], ["m", 2410], ["t", -2410]]);
    expect(suggestPayments(b)).toEqual([
      { from: "p", to: "o", amount: 4820 },
      { from: "j", to: "o", amount: 3750 },
      { from: "t", to: "m", amount: 2410 },
    ]);
  });
});

describe("kalkulačka a formát", () => {
  it("počíta výrazy", () => {
    expect(evaluate("32,00 + 16,50")).toBe(4850);
    expect(evaluate("3×12,5")).toBe(3750);
    expect(evaluate("100÷3")).toBe(3333);
    expect(evaluate("10 − 2,5 × 2")).toBe(500);
  });
  it("odmietne neplatné", () => {
    expect(evaluate("5+")).toBeNull();
    expect(evaluate("5÷0")).toBeNull();
    expect(evaluate("")).toBeNull();
  });
  it("formátuje", () => {
    expect(fmt(4850)).toBe("48,50");
    expect(fmtSigned(-2310)).toBe("−23,10");
    expect(fmtSigned(8570)).toBe("+85,70");
    expect(parseCents("9,7")).toBe(970);
    expect(parseCents("abc")).toBeNull();
  });
});

import { summaryTable, totalsByCategory, tripDays } from "./categories";

describe("kategórie a export", () => {
  const e = (category: Transaction["category"], amount: number, date = "2026-07-10", type: Transaction["type"] = "expense") =>
    tx({ type, category, amount, date });
  const txs = [e("food", 4850), e("food", 6320, "2026-07-12"), e("lodging", 21000), e(undefined, 500), e("flights", 9999, "2026-07-10", "transfer")];

  it("sčíta po kategóriách, prevody a staré záznamy ošetrí", () => {
    const t = totalsByCategory(txs);
    expect(t.find((r) => r.id === "food")).toMatchObject({ total: 11170, count: 2 });
    expect(t.find((r) => r.id === "other")?.total).toBe(500);
    expect(t.find((r) => r.id === "flights")?.total).toBe(0);
    expect(t).toHaveLength(7);
  });
  it("počíta dni výletu", () => {
    expect(tripDays(txs)).toBe(3);
    expect(tripDays([])).toBe(1);
  });
  it("tabuľka obsahuje vzorce so sumami", () => {
    const lines = summaryTable(txs, 3, "Rím").split("\n");
    expect(lines[0]).toBe("Rím - 3 dni		P.D.	pozn.");
    expect(lines[4]).toBe("Jedlo\t=48.50+63.20\t=B5/3\t");
    expect(lines[2]).toBe("Ubytovanie\t=210.00\t=B3/3\t");
    expect(lines[1]).toBe("Letenky\t=0\t=B2/3\t");
    expect(lines[8]).toBe("	=SUM(B2:B8)	=B9/3	");
  });
});

import { myShareTxs } from "./categories";

describe("myShareTxs", () => {
  it("vráti len podiel člena a vynechá prevody a výdavky bez neho", () => {
    const eq = (amount: number, ids: string[], category: Transaction["category"] = "food") =>
      tx({ amount, category, shares: ids.map((memberId) => ({ memberId, value: 1 })), splitMode: "equal" });
    const txs = [eq(3000, ["a", "b", "c"]), eq(1000, ["b", "c"]), tx({ type: "transfer", amount: 500, shares: [{ memberId: "a", value: 500 }], splitMode: "exact" })];
    const mine = myShareTxs(txs, "a");
    expect(mine).toHaveLength(1);
    expect(mine[0].amount).toBe(1000);
    expect(myShareTxs(txs, "b").map((t) => t.amount)).toEqual([1000, 500]);
  });
});

import { myShareOf } from "./categories";

describe("myShareOf", () => {
  it("vráti podiel člena na výdavku a 0 pre prevod alebo cudzí výdavok", () => {
    const e = tx({ amount: 1000, splitMode: "equal", shares: ["a", "b", "c"].map((memberId) => ({ memberId, value: 1 })) });
    expect([myShareOf(e, "a"), myShareOf(e, "b"), myShareOf(e, "c")].reduce((x, y) => x + y, 0)).toBe(1000);
    expect(myShareOf(e, "z")).toBe(0);
    expect(myShareOf(tx({ type: "transfer", amount: 500, splitMode: "exact", shares: [{ memberId: "a", value: 500 }] }), "a")).toBe(0);
  });
});

describe("balanceBreakdown", () => {
  it("rozloží zostatok na podiely, zaplatené a prevody", () => {
    const list = [
      tx({ amount: 1000, payers: [{ memberId: "o", amount: 1000 }], shares: [{ memberId: "o", value: 1 }, { memberId: "p", value: 1 }] }),
      tx({ amount: 601, payers: [{ memberId: "p", amount: 601 }], shares: [{ memberId: "o", value: 1 }, { memberId: "p", value: 1 }] }),
      tx({ type: "transfer", amount: 300, payers: [{ memberId: "p", amount: 300 }], splitMode: "exact", shares: [{ memberId: "o", value: 300 }] }),
    ];
    const bal = computeBalances([{ id: "o", name: "O" }, { id: "p", name: "P" }] as never, list);
    for (const id of ["o", "p"]) {
      const b = balanceBreakdown(list, id);
      expect(b.paid + b.transfers - b.shares).toBe(bal.get(id));
    }
    expect(balanceBreakdown(list, "p")).toMatchObject({ paid: 601, transfers: 300 });
    expect(balanceBreakdown(list, "o").transfers).toBe(-300);
    expect(balanceBreakdown(list, "z")).toEqual({ shares: 0, paid: 0, transfers: 0 });
  });
});
