"use client";

import { Icon } from "./icons";
import { GROUP_TONES, toneIndex } from "@/lib/colors";
import { S } from "@/lib/i18n";

/** Výber farby skupiny. Bez výberu sa farba odvodí z názvu, preto je predvolená možnosť vždy zvýraznená. */
export function GroupColorPicker({ name, value, onChange }: { name: string; value?: number; onChange: (i: number) => void }) {
  const sel = toneIndex({ name, color: value });
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="swatches" role="radiogroup" aria-label={S.settings.color}>
        {GROUP_TONES.map((t, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={sel === i}
            aria-label={S.tones[i]}
            className={`swatch${sel === i ? " on" : ""}`}
            style={{ background: `linear-gradient(135deg, ${t[0]}, ${t[1]})` }}
            onClick={() => onChange(i)}
          >
            {sel === i && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
      <div className="mu small" style={{ marginTop: 8 }}>{S.toneHint(S.tones[sel])}</div>
    </div>
  );
}
