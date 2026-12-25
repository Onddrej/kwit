"use client";

import { S } from "@/lib/i18n";
import { setTripScope, useTripScope } from "@/lib/tripScope";

/** Prepínač Moje výdavky / Celá skupina pre obrazovky Výletov. */
export function ScopeToggle() {
  const scope = useTripScope();
  return (
    <div className="seg" role="tablist" aria-label={S.trips.scope} style={{ marginBottom: 12 }}>
      {([["mine", S.trips.mine], ["all", S.mine.wholeGroup]] as const).map(([k, l]) => (
        <button key={k} role="tab" aria-selected={scope === k} className={scope === k ? "on" : ""} onClick={() => setTripScope(k)}>{l}</button>
      ))}
    </div>
  );
}
