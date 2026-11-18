import { tint } from "@/lib/colors";
import { CATEGORY_ICONS } from "@/lib/categoryIcons";
import type { Category } from "@/lib/types";

/** Ikona kategórie podľa mena z CATEGORY_ICONS; neznáme meno sa zobrazí ako „box“. */
export function CategoryIcon({ name, size = 18, stroke = 2 }: { name: string; size?: number; stroke?: number }) {
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 24 24" style={{ strokeWidth: stroke }} aria-hidden="true">
      <path d={CATEGORY_ICONS[name] ?? CATEGORY_ICONS.box} />
    </svg>
  );
}

/** Štýl dlaždice kategórie: jemný podklad a ikona vo farbe kategórie. */
export const categoryTileStyle = (c: Pick<Category, "color">, alpha = 0.16) => ({ background: tint(c.color, alpha), color: c.color });
