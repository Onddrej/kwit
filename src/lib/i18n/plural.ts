/** Slovenské množné číslo: plural(3, "člen", "členovia", "členov") → "3 členovia" */
export function plural(n: number, one: string, few: string, many: string): string {
  return `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
}

/** Anglické množné číslo: pluralEn(3, "member") → "3 members", pluralEn(2, "entry", "entries") → "2 entries" */
export const pluralEn = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
