import { S } from "./i18n";

/**
 * Pomocné pravidlá synchronizácie bez závislosti na prehliadači (dajú sa testovať).
 */
export interface RpcError {
  message: string;
  code?: string;
  /** HTTP stav odpovede; 0 alebo chýba = server sa nepodarilo zastihnúť. */
  status?: number;
}

/**
 * network: server sa nepodarilo zastihnúť. transient: server odpovedal, ale chyba je dočasná (skúsi sa znova).
 * permanent: server zmenu odmietol a opakovanie nepomôže (zmena sa odloží medzi neuložené, nezahodí sa).
 */
export type ErrorKind = "network" | "transient" | "permanent";

export function errorKind(e: RpcError): ErrorKind {
  if (!e.status) return "network";
  // 401: vypršané prihlásenie, knižnica si ho obnoví; 408 a 429: časový limit a priveľa požiadaviek
  if (e.status >= 500 || e.status === 401 || e.status === 408 || e.status === 429) return "transient";
  // PGRST0xx: PostgREST sa nevie spojiť s databázou; 08, 40, 53, 57: spojenie, zablokovanie, zdroje, zrušený dopyt
  if (/^(PGRST0|08|40|53|57)/.test(e.code ?? "")) return "transient";
  return "permanent";
}

/** Server nepozná funkciu, lebo mu chýba novšia migrácia. */
export const isMissingFunction = (message: string) => /could not find the function/i.test(message);

/** Zrozumiteľný dôvod, prečo server zmenu odmietol. Správy zo servera sú vždy slovenské, výsledok je v jazyku appky. */
export function failureReason(message: string): string {
  if (/neplatný odkaz/i.test(message)) return S.err.linkInvalid;
  if (/člen má transakcie/i.test(message)) return S.err.memberHasTxs;
  if (/meno už existuje/i.test(message)) return S.err.memberExists;
  if (/člen neexistuje/i.test(message)) return S.err.memberGone;
  if (/len správca/i.test(message)) return S.err.ownerOnly;
  if (/kategória má výdavky/i.test(message)) return S.err.categoryHasExpenses;
  if (/názov kategórie už existuje/i.test(message)) return S.err.categoryExists;
  if (/predvolené kategórie/i.test(message)) return S.err.categoryBuiltin;
  if (/Iné sa nedá skryť/i.test(message)) return S.err.categoryOther;
  if (/neplatn[áé] kategóri|kategória je dvakrát/i.test(message)) return S.err.categoriesRetry;
  if (/members_iban_shape/i.test(message)) return S.err.iban;
  if (/transactions_type_check/i.test(message)) return S.err.noCash;
  if (isMissingFunction(message)) return S.err.noFunction;
  if (/_len|too long|value too long/i.test(message)) return S.err.tooLong;
  if (/amount/i.test(message)) return S.err.amountRange;
  return S.err.rejected;
}

/** Zhoduje sa obsah dvoch transakcií (bez autora a časov)? Používa sa na upozornenie pri súbežnej úprave. */
export function sameContent(a: object, b: object): boolean {
  return contentKey(a) === contentKey(b);
}

const CONTENT_FIELDS = ["type", "category", "title", "note", "date", "amount", "originalAmount", "originalCurrency", "exchangeRate", "payers", "splitMode", "shares"] as const;

function contentKey(t: object): string {
  const r = t as Record<string, unknown>;
  return JSON.stringify(CONTENT_FIELDS.map((f) => stable(r[f])));
}

/** Rovnaký tvar bez ohľadu na poradie kľúčov: databáza (jsonb) si kľúče v platiteľoch a podieloch zoradí po svojom. */
function stable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stable);
  if (v === null || typeof v !== "object") return v ?? null;
  const r = v as Record<string, unknown>;
  return Object.fromEntries(Object.keys(r).filter((k) => r[k] !== undefined && r[k] !== null).sort().map((k) => [k, stable(r[k])]));
}
