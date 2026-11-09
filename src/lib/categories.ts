import { plural } from "./format";
import { computeSplit } from "./split";
import type { IconName } from "@/components/icons";
import { CATEGORIES, type CategoryId, type Cents, type Transaction } from "./types";

/** Farby kategórií v grafoch (rovnaké ako v návrhu design-vylety.html). */
export const CATEGORY_COLORS: Record<CategoryId, string> = {
  flights: "#3b62b8",
  lodging: "#16a37f",
  transport: "#e0a030",
  food: "#e5584b",
  attractions: "#8a63d2",
  drinks: "#2aa7c9",
  other: "#9aaaa3",
};

export const categoryOf = (tx: Transaction): CategoryId => (tx.category && tx.category !== "settlement" ? tx.category : "other");

export interface CategoryTotal {
  id: CategoryId;
  label: string;
  icon: IconName;
  total: Cents;
  count: number;
}

/** Súčet výdavkov po kategóriách (prevody sa nepočítajú), vždy všetkých 7 v pevnom poradí. */
export function totalsByCategory(txs: Transaction[]): CategoryTotal[] {
  const rows: CategoryTotal[] = CATEGORIES.map((c) => ({ ...c, total: 0, count: 0 }));
  for (const tx of txs) {
    if (tx.type !== "expense") continue;
    const row = rows.find((r) => r.id === categoryOf(tx))!;
    row.total += tx.amount;
    row.count += 1;
  }
  return rows;
}

/** Podiel člena na jednom výdavku v centoch (prevody a výdavky bez neho dávajú 0). */
export function myShareOf(tx: Transaction, memberId: string): Cents {
  if (tx.type !== "expense") return 0;
  const { amounts } = computeSplit(tx.amount, tx.splitMode, tx.shares);
  const i = tx.shares.findIndex((s) => s.memberId === memberId);
  return i < 0 ? 0 : amounts[i] ?? 0;
}

/**
 * Výdavky vo výške podielu jedného člena (to, čo reálne minul). Prevody a výdavky, na ktorých sa nepodieľa, sa vynechajú.
 * Výsledok sa dá použiť v totalsByCategory aj summaryTable.
 */
export function myShareTxs(txs: Transaction[], memberId: string): Transaction[] {
  const out: Transaction[] = [];
  for (const tx of txs) {
    if (tx.type !== "expense") continue;
    const { amounts } = computeSplit(tx.amount, tx.splitMode, tx.shares);
    const i = tx.shares.findIndex((s) => s.memberId === memberId);
    if (i < 0 || !amounts[i]) continue;
    out.push({ ...tx, amount: amounts[i] });
  }
  return out;
}

/** Počet dní výletu podľa dátumov výdavkov (od prvého po posledný vrátane). */
export function tripDays(txs: Transaction[]): number {
  const dates = txs.filter((t) => t.type === "expense").map((t) => t.date).sort();
  if (!dates.length) return 1;
  const ms = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  return Math.round((ms(dates[dates.length - 1]) - ms(dates[0])) / 86400000) + 1;
}

const num = (c: Cents) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;

/**
 * Tabuľka pre Excel / Google Sheets (oddelená tabulátormi). Každá suma kategórie je vzorec
 * so všetkými jednotlivými výdavkami (=48,50+96,00), cena na deň je vzorec a súčet je SUM.
 * Desatinná bodka (anglické nastavenie Excelu).
 */
export function summaryTable(txs: Transaction[], days: number, name = ""): string {
  const rows = totalsByCategory(txs);
  const title = `${name} - ${plural(days, "deň", "dni", "dní")}`.trim();
  const lines = [`${title}		P.D.	pozn.`];
  rows.forEach((r, i) => {
    const n = i + 2;
    const parts = txs.filter((t) => t.type === "expense" && categoryOf(t) === r.id).map((t) => num(t.amount));
    lines.push(`${r.label}\t=${parts.length ? parts.join("+") : "0"}\t=B${n}/${days}\t`);
  });
  const last = rows.length + 1;
  lines.push(`	=SUM(B2:B${last})	=B${last + 1}/${days}	`);
  return lines.join("\n");
}

