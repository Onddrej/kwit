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
