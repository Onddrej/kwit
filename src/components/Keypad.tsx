"use client";

const KEYS = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", ",", "0", "⌫", "+"];
const OPS = "÷×−+";

/** Upraví výraz podľa stlačenej klávesy (bez dvoch operátorov za sebou a dvoch čiarok v čísle). */
export function applyKey(expr: string, key: string): string {
  if (key === "⌫") return expr.slice(0, -1);
  const last = expr.slice(-1);
  if (OPS.includes(key)) {
    if (!expr) return key === "−" ? "−" : expr;
    if (OPS.includes(last)) return expr.slice(0, -1) + key;
    if (last === ",") return expr.slice(0, -1) + key;
    return expr + key;
  }
  if (key === ",") {
    const current = expr.split(/[÷×−+]/).pop() ?? "";
    if (current.includes(",")) return expr;
    return expr + (current === "" ? "0," : ",");
  }
  // max. 2 desatinné miesta
  const current = expr.split(/[÷×−+]/).pop() ?? "";
  if (/,\d\d$/.test(current)) return expr;
  if (current === "0" && key !== ",") return expr.slice(0, -1) + key;
  return expr + key;
}

export function Keypad({ onKey }: { onKey: (k: string) => void }) {
  return (
    <div className="kp" role="group" aria-label="Kalkulačka">
      {KEYS.map((k) => (
        <button key={k} type="button" className={OPS.includes(k) ? "op" : ""} onClick={() => onKey(k)} aria-label={k === "⌫" ? "Zmazať" : k}>
          {k}
        </button>
      ))}
    </div>
  );
}
