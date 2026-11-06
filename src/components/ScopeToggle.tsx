"use client";

import { setTripScope, useTripScope } from "@/lib/tripScope";

/** Prepínač Moje výdavky / Celá skupina pre obrazovky Výletov. */
export function ScopeToggle() {
  const scope = useTripScope();
  return (
    <div className="seg" role="tablist" aria-label="Čie výdavky zobraziť" style={{ marginBottom: 12 }}>
      {([["mine", "Moje výdavky"], ["all", "Celá skupina"]] as const).map(([k, l]) => (
        <button key={k} role="tab" aria-selected={scope === k} className={scope === k ? "on" : ""} onClick={() => setTripScope(k)}>{l}</button>
      ))}
    </div>
  );
}
