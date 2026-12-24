import { describe, expect, it } from "vitest";
import { transactionsCsv } from "./export";
import type { Group, Transaction } from "./types";

const group: Group = { id: "g", name: "Tatry", currency: "EUR", members: [{ id: "a", name: "Jana" }, { id: "b", name: "+Peter" }], createdAt: "" };
const tx = (p: Partial<Transaction>): Transaction => ({
  id: "t", groupId: "g", type: "expense", title: "Večera", date: "2026-07-12", amount: 4850,
  payers: [{ memberId: "a", amount: 4850 }], splitMode: "equal", shares: [], createdAt: "", updatedAt: "", createdBy: "a", ...p,
});
const row = (t: Transaction) => transactionsCsv(group, [t]).split("\r\n")[1];

describe("transactionsCsv", () => {
  it("bežný výdavok ostane bez zmeny", () => {
    expect(row(tx({}))).toBe("2026-07-12;Výdavok;Iné;Večera;;48,50;;;;Jana;Jana");
  });
  it("text, ktorý by Excel spustil ako vzorec, dostane apostrof", () => {
    expect(row(tx({ title: '=HYPERLINK("http://x")', note: "-5 zľava", createdBy: "b" }))).toBe(`2026-07-12;Výdavok;Iné;"'=HYPERLINK(""http://x"")";'-5 zľava;48,50;;;;Jana;'+Peter`);
    expect(row(tx({ title: "@SUM(1)" }))).toContain(";'@SUM(1);");
  });
});
