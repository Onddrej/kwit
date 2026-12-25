import type { ReactNode } from "react";
import type { CategoryTotal } from "@/lib/categories";
import { S } from "@/lib/i18n";

/** Skladaný pruh: podiel jednotlivých kategórií na výdavkoch. */
export function StackBar({ totals, height = 8 }: { totals: CategoryTotal[]; height?: number }) {
  const sum = totals.reduce((a, t) => a + t.total, 0);
  return (
    <div className="stackbar" style={{ height }} role="img" aria-label={S.trips.shareOfCategories}>
      {totals.filter((t) => t.total > 0).map((t) => (
        <i key={t.id} style={{ width: `${(t.total / sum) * 100}%`, background: t.color }} />
      ))}
    </div>
  );
}

export function Legend({ totals }: { totals: CategoryTotal[] }) {
  return (
    <div className="legend2">
      {totals.filter((t) => t.total > 0).map((t) => (
        <span key={t.id}><i style={{ background: t.color }} />{t.label}</span>
      ))}
    </div>
  );
}

/** Koláč s textom uprostred. */
export function Donut({ totals, size = 190, width = 30, children }: { totals: Pick<CategoryTotal, "id" | "color" | "total">[]; size?: number; width?: number; children?: ReactNode }) {
  const sum = totals.reduce((a, t) => a + t.total, 0);
  const r = (size - width) / 2;
  const L = 2 * Math.PI * r;
  const parts = totals.filter((t) => t.total > 0);
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((a, t) => a + (t.total / sum) * L, 0));
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--su2)" strokeWidth={width} />
        {parts.map((t, i) => {
          const len = (t.total / sum) * L;
          return (
            <circle
              key={t.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={t.color}
              strokeWidth={width}
              strokeDasharray={`${Math.max(len - 3, 0.5)} ${L}`}
              strokeDashoffset={-starts[i]}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
        })}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>{children}</div>
    </div>
  );
}
