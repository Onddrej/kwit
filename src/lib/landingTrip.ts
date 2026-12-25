import { DEFAULT_CATEGORIES, findCategory, type CategoryTotal } from "./categories";
import { pick, type Lang } from "./landing";

/** Výlet v ukážke kategórií: čo sa minulo pred novými výdavkami. Sumy sú vymyslené a v centoch. */
const BEFORE = [
  { id: "lodging", en: "Stay", sum: 24000 },
  { id: "food", en: "Food", sum: 2400 },
  { id: "transport", en: "Transport", sum: 3360 },
  { id: "attractions", en: "Activities", sum: 7000 },
  { id: "drinks", en: "Drinks", sum: 950 },
] as const;

export type TripCat = (typeof BEFORE)[number]["id"];
export const TRIP_CATS: readonly TripCat[] = BEFORE.map((c) => c.id);
export const TRIP_DAYS = 5;

/** Výdavky, ktoré v ukážke pribudnú jeden za druhým. */
export const TRIP_EXPENSES: readonly { sk: string; en: string; sum: number; cat: TripCat }[] = [
  { sk: "Večera v medine", en: "Dinner in the medina", sum: 4860, cat: "food" },
  { sk: "Autobus do Essaouiry", en: "Bus to Essaouira", sum: 4500, cat: "transport" },
  { sk: "Záhrady Majorelle", en: "Majorelle Garden", sum: 3600, cat: "attractions" },
  { sk: "Mätový čaj", en: "Mint tea", sum: 1380, cat: "drinks" },
];

export type TripTotal = Omit<CategoryTotal, "id" | "count"> & { id: TripCat };

/** Súčty kategórií, keď sú výdavky pred poradím `step` uložené a ten na poradí má kategóriu `cat`. */
export function tripTotals(lang: Lang, step: number, cat: TripCat): TripTotal[] {
  const added = TRIP_EXPENSES.slice(0, step + 1).map((e, i) => (i === step ? { ...e, cat } : e));
  return BEFORE.map(({ id, en, sum }) => {
    const c = findCategory(DEFAULT_CATEGORIES, id);
    return { ...c, id, label: pick(lang)(c.label, en), total: added.reduce<number>((a, e) => (e.cat === id ? a + e.sum : a), sum) };
  });
}
