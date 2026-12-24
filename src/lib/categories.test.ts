import { describe, expect, it } from "vitest";
import {
  addCategory,
  CATEGORY_PALETTE,
  categoryChanges,
  categoryLabelProblem,
  categoryOf,
  DEFAULT_CATEGORIES,
  groupCategories,
  moveCategory,
  pickableCategories,
  restoreDefaults,
  summaryTable,
  totalsByCategory,
} from "./categories";
import { CATEGORY_ICONS } from "./categoryIcons";
import { ICON_GROUPS, searchIcons, suggestIcons } from "./iconSearch";
import type { Category, Transaction } from "./types";

const tx = (p: Partial<Transaction>): Transaction => ({
  id: "t", groupId: "g", type: "expense", title: "x", date: "2026-07-12", amount: 0,
  payers: [], splitMode: "equal", shares: [], createdAt: "", updatedAt: "", ...p,
});

const ferry: Category = { id: "c_ferry1", label: "Trajekt", icon: "ship", color: "#3085cf" };
const custom = addCategory(DEFAULT_CATEGORIES.map((c) => (c.id === "flights" ? { ...c, hidden: true } : c)), ferry);

describe("kategórie skupiny", () => {
  it("bez vlastných kategórií platí predvolená sada a Iné je vždy", () => {
    expect(groupCategories({}).map((c) => c.id)).toEqual(DEFAULT_CATEGORIES.map((c) => c.id));
    expect(groupCategories({ categories: [ferry] }).map((c) => c.id)).toEqual(["c_ferry1", "other"]);
  });
  it("nová kategória ide pred Iné", () => {
    expect(custom.map((c) => c.id).slice(-2)).toEqual(["c_ferry1", "other"]);
  });
  it("neznáma kategória, prevod a výdavok bez kategórie patria do Iné", () => {
    expect(categoryOf(tx({ category: "c_ferry1" }), custom)).toBe("c_ferry1");
    expect(categoryOf(tx({ category: "c_zmazana" }), custom)).toBe("other");
    expect(categoryOf(tx({ category: "settlement" }), custom)).toBe("other");
    expect(categoryOf(tx({}), custom)).toBe("other");
  });
  it("skrytá sa ponúkne len pri výdavku, ktorý ju už má", () => {
    expect(pickableCategories(custom).some((c) => c.id === "flights")).toBe(false);
    expect(pickableCategories(custom, "flights").some((c) => c.id === "flights")).toBe(true);
  });
  it("kontroluje názov: prázdny, dlhý, duplicitný aj bez diakritiky", () => {
    expect(categoryLabelProblem("  ", custom)).toBe("Zadaj názov.");
    expect(categoryLabelProblem("x".repeat(21), custom)).toMatch(/20 znakov/);
    expect(categoryLabelProblem("ine", custom)).toMatch(/už skupina má/);
    expect(categoryLabelProblem("Trajekt", custom, "c_ferry1")).toBe("");
  });
  it("posúva len medzi viditeľnými a obnoví predvolené s vlastnými pred Iné", () => {
    // Letenky sú skryté: Ubytovanie je prvé viditeľné a vyššie už nejde
    expect(moveCategory(custom, "lodging", -1).map((c) => c.id)).toEqual(custom.map((c) => c.id));
    expect(moveCategory(custom, "transport", -1).map((c) => c.id).slice(0, 3)).toEqual(["flights", "transport", "lodging"]);
    const renamed = custom.map((c) => (c.id === "food" ? { ...c, label: "Reštaurácie", color: "#99334d" } : c));
    const back = restoreDefaults(renamed);
    expect(back.find((c) => c.id === "food")).toMatchObject({ label: "Jedlo", color: "#e5584b" });
    expect(back.find((c) => c.id === "flights")?.hidden).toBeUndefined();
    expect(back.map((c) => c.id).slice(-2)).toEqual(["c_ferry1", "other"]);
  });
  it("každá farba palety a ikona predvolených kategórií existuje", () => {
    expect(CATEGORY_PALETTE).toHaveLength(18);
    for (const c of DEFAULT_CATEGORIES) {
      expect(CATEGORY_PALETTE.some((p) => p.color === c.color)).toBe(true);
      expect(CATEGORY_ICONS[c.icon]).toBeTruthy();
    }
    for (const g of ICON_GROUPS) for (const [name] of g.icons) expect(CATEGORY_ICONS[name]).toBeTruthy();
  });
});

describe("súhrn a tabuľka s vlastnými kategóriami", () => {
  const txs = [
    tx({ category: "food", amount: 4850 }),
    tx({ category: "c_ferry1", amount: 4200, title: "Trajekt Split – Hvar" }),
    tx({ category: "other", amount: 2500, title: "Batožina navyše" }),
    tx({ category: "c_zmazana", amount: 1290, title: "Opaľovací krém" }),
    tx({ amount: 800, title: "Pohľadnice\tna\ncestu" }),
  ];
  it("skrytá kategória bez výdavkov sa vynechá, vlastná má vlastný riadok", () => {
    const t = totalsByCategory(txs, custom);
    expect(t.some((r) => r.id === "flights")).toBe(false);
    expect(t.find((r) => r.id === "c_ferry1")).toMatchObject({ total: 4200, count: 1, color: "#3085cf" });
    expect(t.find((r) => r.id === "other")?.total).toBe(4590);
  });
  it("tabuľka má riadok pre každú kategóriu a Iné má v poznámke názvy výdavkov", () => {
    const lines = summaryTable(txs, 2, "Chorvátsko", custom).split("\n");
    expect(lines).toHaveLength(1 + 7 + 1);
    expect(lines[6]).toBe("Trajekt\t=42.00\t=B7/2\t");
    expect(lines[7]).toBe("Iné\t=25.00+12.90+8.00\t=B8/2\tBatožina navyše, Opaľovací krém, Pohľadnice na cestu");
    expect(lines[8]).toBe("\t=SUM(B2:B8)\t=B9/2\t");
  });
  it("názvy od ľudí sa v tabuľke nespustia ako vzorec, vlastné vzorce ostanú", () => {
    const lines = summaryTable([tx({ title: '=HYPERLINK("http://x")', amount: 100 })], 1, "=1+1", DEFAULT_CATEGORIES).split("\n");
    expect(lines[0]).toMatch(/^'=1\+1 - 1 deň/);
    expect(lines[7]).toBe(`Iné\t=1.00\t=B8/1\t'=HYPERLINK("http://x")`);
  });
  it("prázdne Iné má prázdnu poznámku", () => {
    expect(summaryTable([tx({ category: "food", amount: 100 })], 1).split("\n")[7]).toBe("Iné\t=0\t=B8/1\t");
  });
});

describe("história kategórií", () => {
  it("opíše pridanie, premenovanie, skrytie a zmazanie s presunom", () => {
    const before = custom;
    const after = addCategory(
      before.filter((c) => c.id !== "c_ferry1").map((c) => (c.id === "drinks" ? { ...c, label: "Bar" } : c.id === "lodging" ? { ...c, hidden: true } : c)),
      { id: "c_park", label: "Parkovanie", icon: "parking", color: "#575ac7" },
    );
    expect(categoryChanges(before, after, [{ id: "c_ferry1", label: "Trajekt", count: 2 }])).toEqual([
      "Kategória Ubytovanie skrytá",
      "Kategória Pitie premenovaná na Bar",
      "Pridaná kategória Parkovanie",
      "Zmazaná kategória Trajekt, 2 výdavky presunuté do Iné",
    ]);
    expect(categoryChanges(before, moveCategory(before, "food", -1))).toEqual(["Zmenené poradie kategórií"]);
  });
});

describe("vyhľadávanie ikon", () => {
  it("hľadá po slovensky aj bez diakritiky a navrhne ikonu podľa názvu", () => {
    expect(searchIcons("pivo")).toContain("beer");
    expect(searchIcons("benzín")).toEqual(searchIcons("benzin"));
    expect(searchIcons("benzin")).toContain("gas-station");
    expect(searchIcons("xyzw")).toEqual([]);
    expect(suggestIcons("Trajekt")[0]).toBe("ship");
    expect(suggestIcons("Auto a diaľnice")).toContain("car");
    expect(searchIcons("surf")).toEqual(expect.arrayContaining(["ripple", "surfboard"]));
    expect(suggestIcons("Surfovanie")).toContain("surfboard");
  });
});
