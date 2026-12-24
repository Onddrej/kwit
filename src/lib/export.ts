import { categoryOf, findCategory, groupCategories, plainCell } from "./categories";
import type { Group, Transaction } from "./types";

const cell = (v: string | number | undefined) => {
  const s = plainCell(String(v ?? ""));
  return /[;"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const money = (c: number) => `${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")}`;

/** Všetky transakcie skupiny ako CSV so stredníkmi (slovenský Excel ho otvorí do stĺpcov). */
export function transactionsCsv(group: Group, txs: Transaction[]): string {
  const name = (id?: string) => group.members.find((m) => m.id === id)?.name ?? "";
  const cats = groupCategories(group);
  const rows = [["Dátum", "Typ", "Kategória", "Názov", "Poznámka", `Suma (${group.currency})`, "Pôvodná suma", "Pôvodná mena", "Kurz", "Platil", "Pridal"]];
  for (const t of [...txs].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([
      t.date,
      t.type === "expense" ? "Výdavok" : t.type === "withdrawal" ? "Výber hotovosti" : "Prevod",
      t.type === "expense" ? findCategory(cats, categoryOf(t, cats)).label : "",
      t.title,
      t.note ?? "",
      money(t.amount),
      t.originalAmount ? money(t.originalAmount) : "",
      t.originalCurrency ?? "",
      t.exchangeRate ? String(t.exchangeRate).replace(".", ",") : "",
      t.payers.map((p) => name(p.memberId) + (p.cash ? " (hotovosť)" : "")).join(", "),
      name(t.createdBy),
    ]);
  }
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
}

export function downloadText(filename: string, text: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
