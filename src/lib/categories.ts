import { lang, S } from "./i18n";
import { sk } from "./i18n/sk";
import { cleanText, LIMITS, sameName } from "./limits";
import { computeSplit } from "./split";
import type { Category, CategoryId, Cents, Transaction } from "./types";

/** Záchytná kategória: výdavky bez kategórie alebo s neznámou kategóriou. Nedá sa skryť ani zmazať. */
export const OTHER = "other";

/**
 * Predvolená sada kategórií (farby rovnaké ako v návrhu design-vylety.html). Názvy sú v dátach vždy slovenské,
 * do jazyka appky ich prekladá `localCategory`.
 */
export const DEFAULT_CATEGORIES: readonly Category[] = [
  { id: "flights", label: sk.categories.flights, icon: "plane", color: "#3b62b8" },
  { id: "lodging", label: sk.categories.lodging, icon: "bed", color: "#16a37f" },
  { id: "transport", label: sk.categories.transport, icon: "train", color: "#e0a030" },
  { id: "food", label: sk.categories.food, icon: "tools-kitchen-2", color: "#e5584b" },
  { id: "attractions", label: sk.categories.attractions, icon: "ticket", color: "#8a63d2" },
  { id: "drinks", label: sk.categories.drinks, icon: "beer", color: "#2aa7c9" },
  { id: OTHER, label: sk.categories.other, icon: "box", color: "#9aaaa3" },
];

/**
 * Farby kategórií: šesť predvolených, sivá a 11 ďalších s rovnakou sýtosťou (48–76 %) a svetlosťou (36–61 %)
 * ako predvolené, zoradené podľa odtieňa. Hnedá a sivá sú zámerne tlmené. Názvy farieb sú v `S.palette` v rovnakom poradí.
 */
export const CATEGORY_PALETTE: readonly { color: string }[] = [
  { color: "#e5584b" },
  { color: "#df713a" },
  { color: "#e0a030" },
  { color: "#bca324" },
  { color: "#7aa333" },
  { color: "#3aa64c" },
  { color: "#16a37f" },
  { color: "#2aa7c9" },
  { color: "#3085cf" },
  { color: "#3b62b8" },
  { color: "#575ac7" },
  { color: "#8a63d2" },
  { color: "#a74fc4" },
  { color: "#c445a4" },
  { color: "#db4d81" },
  { color: "#99334d" },
  { color: "#946342" },
  { color: "#9aaaa3" },
];

const DEFAULT_IDS = new Set(DEFAULT_CATEGORIES.map((c) => c.id));
/** Je to predvolená kategória (dá sa upraviť a skryť, ale nie zmazať)? */
export const isBuiltin = (id: string) => DEFAULT_IDS.has(id);

const relabel = (c: Category, from: typeof sk.categories, to: typeof sk.categories): Category => {
  const id = c.id as keyof typeof sk.categories;
  return isBuiltin(c.id) && c.label === from[id] ? { ...c, label: to[id] } : c;
};
/** Predvolená kategória, ktorú nikto nepremenoval, sa ukáže v jazyku appky. */
export const localCategory = (c: Category): Category => (lang === "sk" ? c : relabel(c, sk.categories, S.categories));
/** Opak `localCategory` pred uložením: v dátach skupiny je predvolený názov vždy rovnaký, nech ho uloží ktokoľvek. */
export const storedCategory = (c: Category): Category => (lang === "sk" ? c : relabel(c, S.categories, sk.categories));

/** Kategórie skupiny v poradí zobrazenia a v jazyku appky. „Iné“ je v zozname vždy. */
export function groupCategories(g?: { categories?: Category[] } | null): readonly Category[] {
  const list = g?.categories?.length ? g.categories : DEFAULT_CATEGORIES;
  const all = list.some((c) => c.id === OTHER) ? list : [...list, DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1]];
  return lang === "sk" ? all : all.map(localCategory);
}

/** Id kategórie výdavku v rámci kategórií skupiny; bez kategórie, prevod alebo neznáma kategória → „Iné“. */
export function categoryOf(tx: Pick<Transaction, "category">, cats: readonly Category[] = DEFAULT_CATEGORIES): CategoryId {
  const id = tx.category && tx.category !== "settlement" ? tx.category : OTHER;
  return cats.some((c) => c.id === id) ? id : OTHER;
}

/** Kategória podľa id; neznáme id → „Iné“. */
export function findCategory(cats: readonly Category[], id?: string | null): Category {
  return cats.find((c) => c.id === id) ?? cats.find((c) => c.id === OTHER) ?? localCategory(DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1]);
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
export function totalsByCategory(txs: Transaction[], cats: readonly Category[] = groupCategories()): CategoryTotal[] {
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
export function summaryTable(txs: Transaction[], days: number, name = "", cats: readonly Category[] = groupCategories()): string {
  const rows = totalsByCategory(txs, cats);
  const title = cellText(`${name} - ${S.days(days)}`);
  const lines = [`${title}		${S.summary.perDayHead}	${S.summary.noteHead}`];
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
  if (!n) return S.limit.enterTitle;
  if (n.length > LIMITS.category) return S.limit.titleTooLong(LIMITS.category);
  if (cats.some((c) => c.id !== selfId && sameName(c.label, n))) return S.err.categoryExists;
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
  const base = DEFAULT_CATEGORIES.map((c) => ({ ...localCategory(c) }));
  return [...base.slice(0, -1), ...custom, base[base.length - 1]];
}

/** Zhoduje sa kategória s predvolenou podobou (pre štítok „upravená“)? */
export function isDefaultLook(c: Category): boolean {
  const d = DEFAULT_CATEGORIES.find((x) => x.id === c.id);
  return !!d && localCategory(d).label === localCategory(c).label && d.icon === c.icon && d.color === c.color;
}

/** Čo sa v kategóriách zmenilo (pre históriu aktivity). Vstupom sú uložené kategórie, texty sú v jazyku appky. */
export function categoryChanges(was: readonly Category[], is: readonly Category[], moved: { id: string; label?: string; count: number }[] = []): string[] {
  const before = was.map(localCategory);
  const after = is.map(localCategory);
  const out: string[] = [];
  for (const a of after) {
    const b = before.find((x) => x.id === a.id);
    if (!b) {
      out.push(S.cat.added(a.label));
      continue;
    }
    if (b.label !== a.label) out.push(S.cat.renamed(b.label, a.label));
    if (b.icon !== a.icon || b.color !== a.color) out.push(S.cat.newLook(a.label, b.icon !== a.icon, b.color !== a.color));
    if (!b.hidden && a.hidden) out.push(S.cat.hidden(a.label));
    if (b.hidden && !a.hidden) out.push(S.cat.shown(a.label));
  }
  const other = findCategory(after, OTHER).label;
  for (const b of before) {
    if (after.some((x) => x.id === b.id)) continue;
    const m = moved.find((x) => x.id === b.id);
    out.push(m?.count ? S.cat.deletedMoved(b.label, m.count, other) : S.cat.deleted(b.label));
  }
  const order = (l: readonly Category[]) => l.filter((c) => after.some((x) => x.id === c.id) && before.some((x) => x.id === c.id)).map((c) => c.id).join();
  if (!out.length && order(before) !== order(after)) out.push(S.cat.reordered);
  return out;
}
