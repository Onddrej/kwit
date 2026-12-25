"use client";

import "./iban.css";
import { S } from "@/lib/i18n";
import { checkIban, formatIban, ibanProblem } from "@/lib/iban";

/** Stav poľa IBAN: prázdne je v poriadku (= bez IBAN), inak musí prejsť kontrolou. */
export function ibanState(raw: string) {
  const c = checkIban(raw);
  const empty = !c.ok && c.reason === "empty";
  return { check: c, valid: c.ok || empty, value: c.ok ? c.iban : "" };
}

/** Pole na IBAN so živou kontrolou: ukáže banku, koľko znakov chýba, alebo preklep v kontrolnom súčte. */
export function IbanField({ id, label, value, onChange, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const c = checkIban(value);
  const problem = ibanProblem(c, value);
  const bad = !c.ok && (c.reason === "format" || c.reason === "length" || c.reason === "checksum");
  return (
    <>
      <div className="field me-box ib-f">
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          className="ib-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => c.ok && onChange(formatIban(c.iban))}
          placeholder="SK…"
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="characters"
          aria-invalid={bad}
          aria-describedby={`${id}-msg`}
        />
      </div>
      <div id={`${id}-msg`} className={`ib-msg${c.ok ? " ok" : bad ? " bad" : ""}`} aria-live="polite">
        {c.ok ? `${S.iban.valid}${c.bank ? ` · ${c.bank}` : ""}` : problem || hint || ""}
      </div>
    </>
  );
}
