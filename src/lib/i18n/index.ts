import type { Lang } from "../landing";
import { en } from "./en";
import { sk, type Dict } from "./sk";

export type { Dict, Lang };
export { plural, pluralEn } from "./plural";

/** Voľba jazyka sa pamätá v zariadení (aj ukážka používa tú istú). Pri prvom spustení ju nastaví `LANG_SCRIPT`. */
export const LANG_KEY = "kwit:lang";
export const DICTS: Record<Lang, Dict> = { sk, en };

/**
 * Texty v práve zvolenom jazyku. Je to živá väzba (`setLang` ju prepíše), preto sa z nej číta až pri vykreslení
 * alebo vo funkcii, nikdy do konštanty modulu. Po zmene jazyka `LangGate` pripojí celú appku nanovo.
 */
export let S: Dict = sk;
export let lang: Lang = "sk";
const subs = new Set<() => void>();

/** Prepne texty na daný jazyk. Voľbu neukladá. */
export function setLang(next: Lang) {
  lang = next;
  S = DICTS[next];
  if (typeof document !== "undefined") document.documentElement.lang = next;
  subs.forEach((f) => f());
}

/** Uloží voľbu jazyka; bez úložiska platí len do zatvorenia stránky. */
export function saveLang(next: Lang) {
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* jazyk je len pohodlie */
  }
}

export const currentLang = (): Lang => lang;
export function subscribeLang(f: () => void) {
  subs.add(f);
  return () => void subs.delete(f);
}
