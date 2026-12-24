/**
 * Dopočítavanie čísla v texte („+374,65 €“, „€111.60“, „1 400 MAD“). Vráti funkciu, ktorá pre priebeh 0 až 1
 * zloží text s medzihodnotou v rovnakom zápise; v 1 je to presne pôvodný text. Bez čísla v texte vráti null.
 */
export function countUp(full: string, from = 0): ((k: number) => string) | null {
  const found = full.match(/\d[\d\s,.]*\d|\d/)?.[0];
  if (!found) return null;
  const decimals = /[.,]\d\d$/.test(found) ? 2 : 0;
  const whole = decimals ? found.slice(0, -3) : found;
  const point = decimals ? found.slice(-3, -2) : "";
  const group = whole.match(/\D/)?.[0] ?? "";
  const end = Number(found.replace(/\D/g, "")) / 10 ** decimals;
  return (k) => {
    if (k >= 1) return full;
    const [int, frac] = (from + (end - from) * (1 - (1 - Math.max(0, k)) ** 3)).toFixed(decimals).split(".");
    return full.replace(found, int.replace(/\B(?=(\d{3})+$)/g, group) + (frac ? point + frac : ""));
  };
}
