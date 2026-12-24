import { describe, expect, it } from "vitest";
import { balanceBreakdown, computeBalances, suggestPayments } from "./balances";
import { evaluate, memberAmount } from "./calc";
import { fmt, fmtSigned, parseCents } from "./format";
import { allocate, commonBreakdown, computeSplit, exactToBase, exactWithCommon, inputPayers, inputShares, payersToBase, rescale } from "./split";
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
  it("záporné percento neprejde, aj keď súčet dá 100 %", () => {
    expect(computeSplit(10000, "percent", [{ memberId: "a", value: 11000 }, { memberId: "b", value: -1000 }]).valid).toBe(false);
    expect(computeSplit(10000, "percent", [{ memberId: "a", value: 10000 }, { memberId: "b", value: 0 }]).valid).toBe(true);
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

describe("exactWithCommon", () => {
  // večera: každý svoje, coperto 6,00 € sa delí medzi štyroch pri stole
  const ids = ["p", "j", "z", "m", "l", "t"];
  const own = [1740, 2030, 2010, 2860, 0, 0];
  const atTable = [true, true, true, true, false, false];
  const values = (r: { shares: { value: number }[] }) => r.shares.map((s) => s.value);

  it("rozdelí zvyšok do celkovej sumy rovnomerne medzi ľudí pri stole", () => {
    const r = exactWithCommon(9240, ids, own, atTable);
    expect(r.common).toBe(600);
    expect(values(r)).toEqual([1890, 2180, 2160, 3010, 0, 0]);
    expect(computeSplit(9240, "exact", r.shares).valid).toBe(true);
  });
  it("vlastnú sumu uloží len pri tých, čo sa delia o spoločné", () => {
    const r = exactWithCommon(9240, ids, own, atTable);
    expect(r.shares[0]).toEqual({ memberId: "p", value: 1890, own: 1740 });
    expect(r.shares[4]).toEqual({ memberId: "l", value: 0 });
  });
  it("zvyšný cent dostane prvý", () => {
    expect(values(exactWithCommon(1000, ["a", "b", "c"], [0, 0, 0], [true, true, true]))).toEqual([334, 333, 333]);
  });
  it("tringelt v celkovej sume zväčší spoločnú časť", () => {
    expect(values(exactWithCommon(10000, ids, own, atTable))).toEqual([2080, 2370, 2350, 3200, 0, 0]);
  });
  it("o spoločné sa delí aj ten, kto si nič nedal", () => {
    const r = exactWithCommon(9240, ids, own, [true, true, true, true, true, false]);
    expect(values(r)).toEqual([1860, 2150, 2130, 2980, 120, 0]);
    expect(r.shares[4]).toEqual({ memberId: "l", value: 120, own: 0 });
  });
  it("keď sú sumy vyššie ako výdavok, spoločné je nula a delenie nesedí", () => {
    const r = exactWithCommon(8000, ids, own, atTable);
    expect(r.common).toBe(0);
    expect(values(r)).toEqual(own);
    expect(computeSplit(8000, "exact", r.shares).valid).toBe(false);
  });
});

describe("commonBreakdown", () => {
  it("obnoví vlastné sumy a ľudí, čo sa delia o spoločné", () => {
    const { shares } = exactWithCommon(9240, ["p", "j", "l"], [1740, 2030, 0], [true, true, false]);
    expect(commonBreakdown(shares)).toEqual({ own: { p: 1740, j: 2030, l: 0 }, commonIds: ["p", "j"], items: [] });
  });
  it("výdavok bez spoločnej časti vráti null", () => {
    expect(commonBreakdown([{ memberId: "a", value: 500 }, { memberId: "b", value: 300 }])).toBeNull();
  });
});

describe("výdavok v cudzej mene", () => {
  it("rescale prepočíta sumy pomerne a súčet presne sedí", () => {
    expect(rescale(4562, [30000, 20000])).toEqual([2737, 1825]);
    expect(rescale(3, [1, 1, 98])).toEqual([0, 0, 3]);
    expect(rescale(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(rescale(100, [0, 0])).toEqual([0, 0]);
    const r = rescale(9124, [12345, 6789, 30866]);
    expect(r.reduce((a, b) => a + b, 0)).toBe(9124);
  });

  it("presné sumy v cudzej mene sa uložia v mene skupiny aj so zadanými sumami", () => {
    const shares = exactWithCommon(50000, ["p", "j", "l"], [20000, 25000, 0], [true, true, false]).shares;
    const saved = exactToBase(4562, shares);
    expect(saved.reduce((a, s) => a + s.value, 0)).toBe(4562);
    expect(saved[0]).toMatchObject({ memberId: "p", orig: 22500, own: 20000 });
    expect(computeSplit(4562, "exact", saved).valid).toBe(true);
    // pri úprave sa vrátia presne zadané sumy
    const tx = { amount: 4562, originalAmount: 50000, splitMode: "exact" as const, shares: saved, payers: [] };
    expect(inputShares(tx)).toEqual(shares);
    expect(commonBreakdown(inputShares(tx))).toEqual({ own: { p: 20000, j: 25000, l: 0 }, commonIds: ["p", "j"], items: [] });
  });

  it("starší výdavok bez zadaných súm sa pri úprave prepočíta späť a súčet sedí", () => {
    const tx = { amount: 4562, originalAmount: 50000, splitMode: "exact" as const, shares: [{ memberId: "p", value: 2737 }, { memberId: "j", value: 1825 }], payers: [] };
    const back = inputShares(tx);
    expect(back.reduce((a, s) => a + s.value, 0)).toBe(50000);
    expect(Math.abs(back[0].value - 30000)).toBeLessThanOrEqual(5);
  });

  it("delenie rovnako, percentami a dielmi sa pri cudzej mene nemení", () => {
    const shares = [{ memberId: "p", value: 1 }, { memberId: "j", value: 0 }];
    expect(inputShares({ amount: 4562, originalAmount: 50000, splitMode: "equal", shares, payers: [] })).toBe(shares);
  });

  it("platitelia v cudzej mene", () => {
    const saved = payersToBase(4562, [{ memberId: "p", amount: 30000 }, { memberId: "j", amount: 20000 }]);
    expect(saved).toEqual([{ memberId: "p", amount: 2737, orig: 30000 }, { memberId: "j", amount: 1825, orig: 20000 }]);
    const tx = { amount: 4562, originalAmount: 50000, splitMode: "equal" as const, shares: [], payers: saved };
    expect(inputPayers(tx)).toEqual([{ memberId: "p", amount: 30000 }, { memberId: "j", amount: 20000 }]);
    // jeden platiteľ (bez orig) dostane celú pôvodnú sumu
    expect(inputPayers({ ...tx, payers: [{ memberId: "p", amount: 4562 }] })).toEqual([{ memberId: "p", amount: 50000 }]);
    // výdavok v mene skupiny ostáva bez zmeny
    expect(inputPayers({ ...tx, originalAmount: undefined })).toBe(saved);
  });
});

describe("spoločné položky", () => {
  const ids = ["o", "m", "t", "l"];
  const water = { id: "w", label: "Voda", amount: 360, memberIds: ids };
  it("položka sa delí medzi svojich a zvyšok medzi ostatných", () => {
    const { shares, common, itemsTotal } = exactWithCommon(4500, ids, [1740, 1420, 680, 0], [true, true, true, false], [water]);
    expect(itemsTotal).toBe(360);
    expect(common).toBe(300);
    expect(shares.map((s) => s.value)).toEqual([1740 + 90 + 100, 1420 + 90 + 100, 680 + 90 + 100, 90]);
    expect(shares.reduce((a, s) => a + s.value, 0)).toBe(4500);
    expect(shares[3]).toMatchObject({ own: 0, outCommon: true });
  });
  it("bez rozdelenia zvyšku sa delia len položky", () => {
    const { shares, common } = exactWithCommon(4500, ids, [1740, 1420, 680, 0], [true, true, true, false], [water], false);
    expect(common).toBe(0);
    expect(shares.reduce((a, s) => a + s.value, 0)).toBe(4500 - 300);
  });
  it("zvyšné centy dostanú prví z položky", () => {
    const { shares } = exactWithCommon(1000, ["a", "b", "c"], [0, 0, 0], [false, false, false], [{ id: "x", label: "", amount: 1000, memberIds: ["a", "b", "c"] }]);
    expect(shares.map((s) => s.value)).toEqual([334, 333, 333]);
  });
  it("rozpis sa dá obnoviť vrátane položiek a tých, čo sa o zvyšok nedelia", () => {
    const { shares } = exactWithCommon(4500, ids, [1740, 1420, 680, 0], [true, true, true, false], [water]);
    expect(commonBreakdown(shares)).toEqual({
      own: { o: 1740, m: 1420, t: 680, l: 0 },
      commonIds: ["o", "m", "t"],
      items: [water],
    });
  });
});

describe("memberAmount", () => {
  it("berie aj výpočet", () => {
    expect(memberAmount("12,90+4,50")).toBe(1740);
    expect(memberAmount("14,50+18÷2")).toBe(2350);
  });
  it("prázdne políčko je nula", () => {
    expect(memberAmount("")).toBe(0);
    expect(memberAmount("  ")).toBe(0);
  });
  it("neplatný alebo záporný výpočet je null", () => {
    expect(memberAmount("12,90+")).toBeNull();
    expect(memberAmount("5−8")).toBeNull();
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
