import type { Group, Member } from "./types";

/** IBAN bez medzier a veľkými písmenami. */
export const normalizeIban = (s: string) => s.replace(/\s+/g, "").toUpperCase();

/** Dĺžka IBAN v krajinách, odkiaľ sa najčastejšie platí; ostatné sa overia len kontrolným súčtom. */
const LENGTHS: Record<string, number> = { SK: 24, CZ: 24, AT: 20, DE: 22, HU: 28, PL: 28 };

/** Slovenské banky podľa kódu banky (znaky 5 až 8 v IBAN). */
const SK_BANKS: Record<string, string> = {
  "0200": "VÚB banka",
  "0900": "Slovenská sporiteľňa",
  "1100": "Tatra banka",
  "5600": "Prima banka",
  "6500": "365.bank",
  "7500": "ČSOB",
  "8330": "Fio banka",
  "8360": "mBank",
};

export type IbanCheck = { ok: true; iban: string; bank?: string } | { ok: false; reason: "empty" | "short" | "format" | "length" | "checksum" };

/** Overí IBAN: tvar, dĺžku podľa krajiny a kontrolný súčet (mod 97). */
export function checkIban(s: string): IbanCheck {
  const iban = normalizeIban(s);
  if (!iban) return { ok: false, reason: "empty" };
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]*$/.test(iban)) return { ok: false, reason: "format" };
  const len = LENGTHS[iban.slice(0, 2)] ?? 15;
  if (iban.length < len) return { ok: false, reason: "short" };
  if (iban.length > (LENGTHS[iban.slice(0, 2)] ?? 34)) return { ok: false, reason: "length" };
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let m = 0;
  for (const d of digits) m = (m * 10 + Number(d)) % 97;
  if (m !== 1) return { ok: false, reason: "checksum" };
  const bank = iban.startsWith("SK") ? SK_BANKS[iban.slice(4, 8)] : undefined;
  return bank ? { ok: true, iban, bank } : { ok: true, iban };
}

/** Vysvetlenie neplatného IBAN pre používateľa (prázdny a rozpísaný nie sú chyba). */
export function ibanProblem(c: IbanCheck, raw: string): string {
  if (c.ok || c.reason === "empty") return "";
  if (c.reason === "short") {
    const need = (LENGTHS[normalizeIban(raw).slice(0, 2)] ?? 15) - normalizeIban(raw).length;
    return `Ešte ${need} ${need === 1 ? "znak" : need < 5 ? "znaky" : "znakov"}.`;
  }
  if (c.reason === "format") return "IBAN začína kódom krajiny, napr. SK31…";
  if (c.reason === "length") return "IBAN je dlhší, než má byť.";
  return "Kontrolný súčet nesedí. Skontroluj preklep.";
}

/** SK3112000000198742637541 → "SK31 1200 0000 1987 4263 7541" */
export const formatIban = (s: string) => normalizeIban(s).replace(/(.{4})/g, "$1 ").trim();

/** SK3112000000198742637541 → "SK31 1200 … 7541" */
export function shortIban(s: string): string {
  const g = formatIban(s).split(" ");
  return g.length > 3 ? `${g[0]} ${g[1]} … ${g[g.length - 1]}` : g.join(" ");
}

const WEEK = 7 * 24 * 3600 * 1000;

/**
 * Zmenil IBAN príjemcu za posledných 7 dní niekto iný než on sám? Vráti, kto a kedy, inak null.
 * Vlastná zmena (alebo zmena z telefónu, kde nie je známy autor) nie je dôvod na upozornenie.
 */
export function recentIbanChange(group: Pick<Group, "members">, m: Member, now = Date.now()): { by: string; at: string } | null {
  if (!m.ibanChangedAt || now - new Date(m.ibanChangedAt).getTime() > WEEK) return null;
  if (!m.ibanChangedBy || m.ibanChangedBy === m.id) return null;
  return { by: group.members.find((x) => x.id === m.ibanChangedBy)?.name ?? "niekto", at: m.ibanChangedAt };
}

