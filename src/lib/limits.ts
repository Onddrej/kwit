/** Limity vstupov. Rovnaké hodnoty sa uplatňujú vo formulároch aj v úložisku, aby sa nič dlhšie nedostalo do dát. */
export const LIMITS = {
  group: 60,
  member: 40,
  title: 80,
  note: 200,
  members: 50,
  /** názov kategórie výdavkov */
  category: 20,
  /** najviac kategórií v skupine (vrátane skrytých) */
  categories: 16,
  /** najvyššia suma výdavku v mene skupiny (v centoch): 1 000 000 */
  maxAmount: 100_000_000,
  /** najvyššia zadaná suma v cudzej mene (v centoch), aby sa zmestila do databázy */
  maxTyped: 2_000_000_000,
} as const;

/** Zbalí biele znaky a odstráni okraje: "  Anna   Mária " → "Anna Mária". */
export const cleanText = (s: string) => s.replace(/\s+/g, " ").trim();

const key = (s: string) => cleanText(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Zhodujú sa dve mená bez ohľadu na veľkosť písmen, diakritiku a medzery navyše? */
export const sameName = (a: string, b: string) => key(a) === key(b);

/** Dôvod, prečo meno člena nie je platné, alebo prázdny reťazec. `existing` sú už použité mená. */
export function memberNameProblem(name: string, existing: string[]): string {
  const n = cleanText(name);
  if (!n) return "Zadaj meno.";
  if (n.length > LIMITS.member) return `Meno môže mať najviac ${LIMITS.member} znakov.`;
  if (existing.some((e) => sameName(e, n))) return "Člen s týmto menom už je v skupine.";
  return "";
}
