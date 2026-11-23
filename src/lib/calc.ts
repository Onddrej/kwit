/**
 * Kalkulačka pre pole sumy. Podporuje + − × ÷, desatinnú čiarku aj bodku.
 * Vracia výsledok v centoch alebo null, ak výraz nie je platný.
 */
export function evaluate(expr: string): number | null {
  const src = expr.replace(/\s+/g, "").replace(/,/g, ".").replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/");
  if (!src) return null;
  let i = 0;
  const peek = () => src[i];

  function number(): number | null {
    const m = /^\d+(\.\d*)?|^\.\d+/.exec(src.slice(i));
    if (!m) return null;
    i += m[0].length;
    return parseFloat(m[0]);
  }
  function factor(): number | null {
    if (peek() === "-") {
      i++;
      const f = factor();
      return f === null ? null : -f;
    }
    return number();
  }
  function term(): number | null {
    let v = factor();
    while (v !== null && (peek() === "*" || peek() === "/")) {
      const op = src[i++];
      const r = factor();
      if (r === null) return null;
      if (op === "/" && r === 0) return null;
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function expression(): number | null {
    let v = term();
    while (v !== null && (peek() === "+" || peek() === "-")) {
      const op = src[i++];
      const r = term();
      if (r === null) return null;
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  const v = expression();
  if (v === null || i !== src.length || !Number.isFinite(v)) return null;
  return Math.round(v * 100);
}

/** Suma člena pri delení presnými sumami: prázdne políčko je 0, inak výpočet v centoch; null, ak je neplatný alebo záporný. */
export function memberAmount(raw: string): number | null {
  if (!raw.trim()) return 0;
  const v = evaluate(raw);
  return v === null || v < 0 ? null : v;
}

/** True, ak výraz obsahuje operáciu (aby sa oplatilo ukázať ho nad výsledkom). */
export const hasOperator = (expr: string) => /[+−\-×÷*/]/.test(expr.replace(/^-/, ""));
