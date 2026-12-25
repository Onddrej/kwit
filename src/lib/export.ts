import { categoryOf, findCategory, groupCategories, plainCell } from "./categories";
import { S } from "./i18n";
import { txTitle } from "./i18n/stored";
import type { Group, Transaction } from "./types";

const cell = (v: string | number | undefined) => {
  const s = plainCell(String(v ?? ""));
  return /["\r\n]/.test(s) || s.includes(S.csv.separator) ? `"${s.replaceAll('"', '""')}"` : s;
};
const money = (c: number) => `${Math.floor(c / 100)}${S.csv.decimal}${String(c % 100).padStart(2, "0")}`;

/** Všetky transakcie skupiny ako CSV. Oddeľovač a desatinný znak sú podľa jazyka, aby ho Excel otvoril do stĺpcov. */
export function transactionsCsv(group: Group, txs: Transaction[]): string {
  const name = (id?: string) => group.members.find((m) => m.id === id)?.name ?? "";
  const cats = groupCategories(group);
  const rows = [S.csv.head(group.currency)];
  for (const t of [...txs].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([
      t.date,
      S[t.type],
      t.type === "expense" ? findCategory(cats, categoryOf(t, cats)).label : "",
      txTitle(t),
      t.note ?? "",
      money(t.amount),
      t.originalAmount ? money(t.originalAmount) : "",
      t.originalCurrency ?? "",
      t.exchangeRate ? String(t.exchangeRate).replace(".", S.csv.decimal) : "",
      t.payers.map((p) => name(p.memberId) + (p.cash ? S.csv.cash : "")).join(", "),
      name(t.createdBy),
    ]);
  }
  return "﻿" + rows.map((r) => r.map(cell).join(S.csv.separator)).join("\r\n");
}

export function downloadText(filename: string, text: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
