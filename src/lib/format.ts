import type { Cents } from "./types";

/** 4850 → "48,50" */
export function fmt(c: Cents): string {
  const abs = Math.abs(c);
  const s = `${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
  return c < 0 ? `−${s}` : s;
}

/** 4850 → "+48,50", -4850 → "−48,50" */
export function fmtSigned(c: Cents): string {
  return c > 0 ? `+${fmt(c)}` : fmt(c);
}

/** Značka meny: "€" pre EUR, inak kód meny (napr. "CZK"). */
export const unit = (currency: string) => (currency === "EUR" ? "€" : currency);

/** 4850, "EUR" → "48,50 €"; 4850, "CZK" → "48,50 CZK" */
export const money = (c: Cents, currency: string) => `${fmt(c)} ${unit(currency)}`;

/** 4850, "EUR" → "+48,50 €" */
export const moneySigned = (c: Cents, currency: string) => `${fmtSigned(c)} ${unit(currency)}`;

/** "48,50" alebo "48.5" → 4850; neplatné → null */
export function parseCents(s: string): Cents | null {
  const t = s.trim().replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  return Math.round(parseFloat(t) * 100);
}

/** "2026-07-12" → "12. 7." */
export function fmtDate(iso: string, withYear = false): string {
  const [y, m, d] = iso.split("-").map(Number);
  return withYear ? `${d}. ${m}. ${y}` : `${d}. ${m}.`;
}

/** Dátum do poľa formulára: "Dnes, 24. 12.", rok len keď nie je tento ("24. 12. 2025"). */
export function fieldDate(iso: string, now: string = today()): string {
  return `${iso === now ? "Dnes, " : ""}${fmtDate(iso, iso.slice(0, 4) !== now.slice(0, 4))}`;
}

/** Dnešný dátum v miestnom čase vo formáte YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Slovenské množné číslo: plural(3, "člen", "členovia", "členov") → "3 členovia" */
export function plural(n: number, one: string, few: string, many: string): string {
  return `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
}

/** ISO čas → "12. 7. 14:32" v miestnom čase. */
export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Deň v miestnom čase vo formáte YYYY-MM-DD (z Date alebo ISO času). */
export function localDay(when: Date | string): string {
  const d = typeof when === "string" ? new Date(when) : when;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** "2026-11-06" → "Dnes", "Včera", inak "3. 11." (s rokom, ak je iný ako aktuálny). */
export function dayLabel(day: string, now: Date = new Date()): string {
  if (day === localDay(now)) return "Dnes";
  if (day === localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return "Včera";
  return fmtDate(day, day.slice(0, 4) !== String(now.getFullYear()));
}

/** Dnešné udalosti relatívne ("pred 12 min", "pred 2 h"), staršie ako čas dňa ("21:34"). */
export function fmtWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const mins = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (mins >= 0 && localDay(d) === localDay(now)) {
    if (mins < 1) return "teraz";
    if (mins < 60) return `pred ${mins} min`;
    return `pred ${Math.floor(mins / 60)} h`;
  }
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
