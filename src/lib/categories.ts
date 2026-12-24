import { plural } from "./format";
import { cleanText, LIMITS, sameName } from "./limits";
import { computeSplit } from "./split";
import type { Category, CategoryId, Cents, Transaction } from "./types";

/** Záchytná kategória: výdavky bez kategórie alebo s neznámou kategóriou. Nedá sa skryť ani zmazať. */
export const OTHER = "other";

/** Predvolená sada kategórií (farby rovnaké ako v návrhu design-vylety.html). */
export const DEFAULT_CATEGORIES: readonly Category[] = [
  { id: "flights", label: "Letenky", icon: "plane", color: "#3b62b8" },
  { id: "lodging", label: "Ubytovanie", icon: "bed", color: "#16a37f" },
  { id: "transport", label: "Doprava", icon: "train", color: "#e0a030" },
  { id: "food", label: "Jedlo", icon: "tools-kitchen-2", color: "#e5584b" },
  { id: "attractions", label: "Atrakcie", icon: "ticket", color: "#8a63d2" },
  { id: "drinks", label: "Pitie", icon: "beer", color: "#2aa7c9" },
  { id: OTHER, label: "Iné", icon: "box", color: "#9aaaa3" },
];

/**
 * Farby kategórií: šesť predvolených, sivá a 11 ďalších s rovnakou sýtosťou (48–76 %) a svetlosťou (36–61 %)
 * ako predvolené, zoradené podľa odtieňa. Hnedá a sivá sú zámerne tlmené.
 */
export const CATEGORY_PALETTE: readonly { color: string; name: string }[] = [
  { color: "#e5584b", name: "červená" },
  { color: "#df713a", name: "oranžová" },
  { color: "#e0a030", name: "jantárová" },
  { color: "#bca324", name: "horčicová" },
  { color: "#7aa333", name: "olivová" },
  { color: "#3aa64c", name: "zelená" },
  { color: "#16a37f", name: "mätová" },
  { color: "#2aa7c9", name: "tyrkysová" },
  { color: "#3085cf", name: "nebeská" },
  { color: "#3b62b8", name: "modrá" },
  { color: "#575ac7", name: "indigová" },
  { color: "#8a63d2", name: "levanduľová" },
  { color: "#a74fc4", name: "fialová" },
  { color: "#c445a4", name: "purpurová" },
  { color: "#db4d81", name: "ružová" },
  { color: "#99334d", name: "vínová" },
  { color: "#946342", name: "hnedá" },
  { color: "#9aaaa3", name: "sivá" },
];

const DEFAULT_IDS = new Set(DEFAULT_CATEGORIES.map((c) => c.id));
/** Je to predvolená kategória (dá sa upraviť a skryť, ale nie zmazať)? */
export const isBuiltin = (id: string) => DEFAULT_IDS.has(id);

/** Kategórie skupiny v poradí zobrazenia. „Iné“ je v zozname vždy. */
export function groupCategories(g?: { categories?: Category[] } | null): readonly Category[] {
  const list = g?.categories?.length ? g.categories : DEFAULT_CATEGORIES;
  return list.some((c) => c.id === OTHER) ? list : [...list, DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1]];
}

/** Id kategórie výdavku v rámci kategórií skupiny; bez kategórie, prevod alebo neznáma kategória → „Iné“. */
export function categoryOf(tx: Pick<Transaction, "category">, cats: readonly Category[] = DEFAULT_CATEGORIES): CategoryId {
  const id = tx.category && tx.category !== "settlement" ? tx.category : OTHER;
  return cats.some((c) => c.id === id) ? id : OTHER;
}

/** Kategória podľa id; neznáme id → „Iné“. */
export function findCategory(cats: readonly Category[], id?: string | null): Category {
  return cats.find((c) => c.id === id) ?? cats.find((c) => c.id === OTHER) ?? DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1];
}

/** Kategórie, ktoré sa ponúknu vo formulári: viditeľné a k tomu aktuálna kategória výdavku, aj keď je skrytá. */
export const pickableCategories = (cats: readonly Category[], current?: string) => cats.filter((c) => !c.hidden || c.id === current);

export interface CategoryTotal extends Category {
  total: Cents;
  count: number;
}

/**
 * Súčet výdavkov po kategóriách skupiny (prevody sa nepočítajú) v poradí skupiny. Viditeľné kategórie sú vždy,
 * aj s nulou; skrytá len vtedy, ak má výdavky.
 */
export function totalsByCategory(txs: Transaction[], cats: readonly Category[] = DEFAULT_CATEGORIES): CategoryTotal[] {
  const rows: CategoryTotal[] = cats.map((c) => ({ ...c, total: 0, count: 0 }));
  for (const tx of txs) {
    if (tx.type !== "expense") continue;
    const row = rows.find((r) => r.id === categoryOf(tx, cats))!;
    row.total += tx.amount;
    row.count += 1;
  }
  return rows.filter((r) => !r.hidden || r.count > 0);
}

/** Počet výdavkov s danou kategóriou (presne podľa id, bez náhrady za „Iné“). */
export function categoryUsage(txs: Transaction[], id: string): number {
  return txs.filter((t) => t.type === "expense" && t.category === id).length;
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
/** Text do bunky tabuľky: tabulátor ani nový riadok by tabuľku po vložení rozbili. */
const cellText = (s: string) => plainCell(s.replace(/[\t\r\n]+/g, " ").trim());
/**
 * Text od ľudí, ktorý by Excel spustil ako vzorec (začína =, +, -, @), dostane pred seba apostrof.
 * Bez toho by názov výdavku od iného člena mohol v tabuľke spustiť napr. HYPERLINK.
 */
export const plainCell = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

/**
 * Tabuľka pre Excel / Google Sheets (oddelená tabulátormi). Každá kategória skupiny má riadok v poradí skupiny
 * (skrytá len s výdavkami). Suma kategórie je vzorec so všetkými jednotlivými výdavkami (=48.50+96.00),
 * cena na deň je vzorec a súčet je SUM. Riadok „Iné“ má v poznámke názvy svojich výdavkov oddelené „, “.
 * Desatinná bodka (anglické nastavenie Excelu).
 */
export function summaryTable(txs: Transaction[], days: number, name = "", cats: readonly Category[] = DEFAULT_CATEGORIES): string {
  const rows = totalsByCategory(txs, cats);
  const title = cellText(`${name} - ${plural(days, "deň", "dni", "dní")}`);
  const lines = [`${title}		P.D.	pozn.`];
  rows.forEach((r, i) => {
    const n = i + 2;
    const mine = txs.filter((t) => t.type === "expense" && categoryOf(t, cats) === r.id);
    const parts = mine.map((t) => num(t.amount));
    const note = r.id === OTHER ? cellText(mine.map((t) => t.title.replace(/[\t\r\n]+/g, " ").trim()).filter(Boolean).join(", ")) : "";
    lines.push(`${cellText(r.label)}\t=${parts.length ? parts.join("+") : "0"}\t=B${n}/${days}\t${note}`);
  });
  const last = rows.length + 1;
  lines.push(`	=SUM(B2:B${last})	=B${last + 1}/${days}	`);
  return lines.join("\n");
}

/* ---------- úpravy kategórií (správca) ---------- */

/** Nové id vlastnej kategórie, napr. "c_k3f9x2". */
export const newCategoryId = () => "c_" + Math.random().toString(36).slice(2, 8).padEnd(6, "0");

/** Dôvod, prečo názov kategórie nie je platný, alebo prázdny reťazec. */
export function categoryLabelProblem(label: string, cats: readonly Category[], selfId?: string): string {
  const n = cleanText(label);
  if (!n) return "Zadaj názov.";
  if (n.length > LIMITS.category) return `Názov môže mať najviac ${LIMITS.category} znakov.`;
  if (cats.some((c) => c.id !== selfId && sameName(c.label, n))) return "Takú kategóriu už skupina má.";
  return "";
}

/** Vloží novú kategóriu pred „Iné“ (aby „Iné“ ostalo na konci). */
export function addCategory(cats: readonly Category[], c: Category): Category[] {
  const i = cats.findIndex((x) => x.id === OTHER);
  const list = [...cats];
  list.splice(i < 0 ? list.length : i, 0, c);
  return list;
}

/** Posunie kategóriu o jedno miesto medzi viditeľnými (skryté ostávajú, kde sú). */
export function moveCategory(cats: readonly Category[], id: string, dir: -1 | 1): Category[] {
  const visible = cats.filter((c) => !c.hidden);
  const i = visible.findIndex((c) => c.id === id);
  const other = visible[i + dir];
  if (i < 0 || !other) return [...cats];
  const a = cats.findIndex((c) => c.id === id);
  const b = cats.findIndex((c) => c.id === other.id);
  const list = [...cats];
  [list[a], list[b]] = [list[b], list[a]];
  return list;
}

/** Vráti predvoleným kategóriám pôvodný názov, ikonu, farbu a poradie a zobrazí ich. Vlastné ostanú pred „Iné“. */
export function restoreDefaults(cats: readonly Category[]): Category[] {
  const custom = cats.filter((c) => !isBuiltin(c.id));
  const base = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  return [...base.slice(0, -1), ...custom, base[base.length - 1]];
}

/** Zhoduje sa kategória s predvolenou podobou (pre štítok „upravená“)? */
export function isDefaultLook(c: Category): boolean {
  const d = DEFAULT_CATEGORIES.find((x) => x.id === c.id);
  return !!d && d.label === c.label && d.icon === c.icon && d.color === c.color;
}

/** Čo sa v kategóriách zmenilo (pre históriu aktivity). */
export function categoryChanges(before: readonly Category[], after: readonly Category[], moved: { id: string; label?: string; count: number }[] = []): string[] {
  const out: string[] = [];
  for (const a of after) {
    const b = before.find((x) => x.id === a.id);
    if (!b) {
      out.push(`Pridaná kategória ${a.label}`);
      continue;
    }
    if (b.label !== a.label) out.push(`Kategória ${b.label} premenovaná na ${a.label}`);
    if (b.icon !== a.icon || b.color !== a.color) out.push(`Kategória ${a.label}: nová ${b.icon !== a.icon && b.color !== a.color ? "ikona a farba" : b.icon !== a.icon ? "ikona" : "farba"}`);
    if (!b.hidden && a.hidden) out.push(`Kategória ${a.label} skrytá`);
    if (b.hidden && !a.hidden) out.push(`Kategória ${a.label} znova zobrazená`);
  }
  const other = findCategory(after, OTHER).label;
  for (const b of before) {
    if (after.some((x) => x.id === b.id)) continue;
    const m = moved.find((x) => x.id === b.id);
    out.push(m?.count ? `Zmazaná kategória ${b.label}, ${plural(m.count, "výdavok presunutý", "výdavky presunuté", "výdavkov presunutých")} do ${other}` : `Zmazaná kategória ${b.label}`);
  }
  const order = (l: readonly Category[]) => l.filter((c) => after.some((x) => x.id === c.id) && before.some((x) => x.id === c.id)).map((c) => c.id).join();
  if (!out.length && order(before) !== order(after)) out.push("Zmenené poradie kategórií");
  return out;
}
