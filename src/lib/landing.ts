/** Produktová stránka: adresy, jazyky a zápis súm. */
export type Lang = "sk" | "en";

export const LANDING: Record<Lang, string> = { sk: "/o-kwite", en: "/en" };
export const GITHUB_URL = "https://github.com/Onddrej/kwit";

/** Je na adrese produktová stránka? Tá sa nezúčastňuje synchronizácie, ukážky ani offline režimu appky. */
export const isLanding = (path: string) => Object.values(LANDING).includes(path.replace(/(.)\/$/, "$1"));

export const pick = (lang: Lang) => <T>(sk: T, en: T): T => (lang === "sk" ? sk : en);

/** Suma v centoch: „−42,10 €“ po slovensky, „−€42.10“ po anglicky. */
export const euro = (cents: number, lang: Lang, sign: "" | "+" | "−" = "") => {
  const n = (cents / 100).toFixed(2);
  return lang === "sk" ? `${sign}${n.replace(".", ",")}\u00a0€` : `${sign}€${n}`;
};

export const dirham = (n: number, lang: Lang) => `${String(n).replace(/\B(?=(\d{3})+$)/g, lang === "sk" ? "\u00a0" : ",")}\u00a0MAD`;
