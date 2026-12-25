"use client";

/**
 * Ukážka je oddelená od skutočných skupín: platí len v jednej karte prehliadača a všetko si ukladá do jej
 * sessionStorage. Skutočné dáta v localStorage ani server sa v nej nepoužívajú. Režim sa zistí raz pri načítaní
 * stránky a do ukážky aj z nej sa ide vždy novým načítaním, aby sa dáta v pamäti nikdy nepomiešali.
 */
const PREFIX = "kwit:demo";
const FLAG = `${PREFIX}:on`;
const LANG = `${PREFIX}:lang`;
let mode: boolean | null = null;

/** Obrazovky, ktoré pracujú so skutočnými skupinami (pozvánka, založenie skupiny): ukážka sa na nich končí. */
export const leavesDemo = (path: string) => /^\/(join|groups\/new)(\/|$)/.test(path);

/** Je v karte práve teraz zapnutá ukážka? Od `isDemo` sa líši len na stránke vrátenej z pamäte tlačidlom Späť. */
export function demoStored(): boolean {
  try {
    return sessionStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

function clear() {
  try {
    const keys = Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i));
    for (const k of keys) if (k?.startsWith(PREFIX)) sessionStorage.removeItem(k);
  } catch {
    /* bez úložiska nie je čo mazať */
  }
}

/** Beží táto stránka ako ukážka? */
export function isDemo(): boolean {
  if (typeof window === "undefined") return false;
  if (mode === null) {
    if (demoStored() && leavesDemo(window.location.pathname)) clear();
    mode = demoStored();
  }
  return mode;
}

/** Jazyk, v ktorom sú napísané skupiny práve spustenej ukážky. */
export const demoLang = () => sessionStorage.getItem(LANG);

/** Zapne ukážku s danými dátami a načíta appku znova. Vráti false, keď prehliadač nedovolí nič uložiť. */
export function openDemo(key: string, value: string, lang: string): boolean {
  try {
    clear();
    sessionStorage.setItem(`${PREFIX}:${key}`, value);
    sessionStorage.setItem(LANG, lang);
    sessionStorage.setItem(FLAG, "1");
  } catch {
    clear();
    return false;
  }
  window.location.replace("/");
  return true;
}

/** Ukončí ukážku, zahodí jej dáta a načíta appku so skutočnými skupinami. */
export function exitDemo(to = "/") {
  clear();
  window.location.replace(to);
}

/** Úložisko pre dáta skupín a nastavenia zariadenia: v ukážke oddelené, inak localStorage. */
export const appStorage = {
  getItem: (key: string) => (isDemo() ? sessionStorage.getItem(`${PREFIX}:${key}`) : localStorage.getItem(key)),
  setItem: (key: string, value: string) => (isDemo() ? sessionStorage.setItem(`${PREFIX}:${key}`, value) : localStorage.setItem(key, value)),
  removeItem: (key: string) => (isDemo() ? sessionStorage.removeItem(`${PREFIX}:${key}`) : localStorage.removeItem(key)),
};
