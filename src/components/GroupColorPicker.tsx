"use client";

import { Icon } from "./icons";
import { GROUP_COLOR_NAMES, GROUP_TONES, toneIndex } from "@/lib/colors";

/** Výber farby skupiny. Bez výberu sa farba odvodí z názvu, preto je predvolená možnosť vždy zvýraznená. */
export function GroupColorPicker({ name, value, onChange }: { name: string; value?: number; onChange: (i: number) => void }) {
  const sel = toneIndex({ name, color: value });
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="swatches" role="radiogroup" aria-label="Farba skupiny">
        {GROUP_TONES.map((t, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={sel === i}
            aria-label={GROUP_COLOR_NAMES[i]}
            className={`swatch${sel === i ? " on" : ""}`}
            style={{ background: `linear-gradient(135deg, ${t[0]}, ${t[1]})` }}
            onClick={() => onChange(i)}
          >
            {sel === i && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
      <div className="mu small" style={{ marginTop: 8 }}>{GROUP_COLOR_NAMES[sel]} · použije sa na dlaždicu, banner a členov skupiny</div>
    </div>
  );
}
