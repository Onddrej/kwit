"use client";

import { LogoMark } from "./Logo";
import { useEffect, useRef, useState } from "react";
import { layoutBubbles } from "@/lib/bubbles";
import { memberColor } from "@/lib/colors";
import { fmtSigned } from "@/lib/format";
import { S } from "@/lib/i18n";
import type { Cents, Member } from "@/lib/types";

/** Veľkosť bubliny = výška zostatku, farba = člen. Plná bublina je v pluse, obrysová v mínuse. */
export function BubbleChart({ members, balances, height = 220, groupName, groupColor }: { members: Member[]; balances: Map<string, Cents>; height?: number; groupName: string; groupColor?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.floor(el.clientWidth));
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const grp = { name: groupName, color: groupColor, members };
  const items = members.map((m) => ({ id: m.id, value: balances.get(m.id) ?? 0 }));
  const allZero = items.every((i) => i.value === 0);
  const layout = width && !allZero ? layoutBubbles(items, width, height) : [];

  return (
    <div>
      <div ref={ref} className="bubbles" style={{ height }}>
        {allZero ? (
          <div className="coinbox" style={{ height, justifyContent: "center" }}>
            <LogoMark anim="settled-once" tone="green" size={72} />
            <span className="mu">{S.bubbles.settled}</span>
          </div>
        ) : (
          layout.map((b) => {
            const m = members.find((x) => x.id === b.id)!;
            const v = balances.get(b.id) ?? 0;
            return (
              <div
                key={b.id}
                className={`bub ${v > 0 ? "pos" : v < 0 ? "neg" : "zero"}`}
                style={{
                  left: b.x, top: b.y, width: b.r * 2, height: b.r * 2,
                  ...(v > 0 ? { background: memberColor(grp, b.id) } : v < 0 ? { background: `color-mix(in srgb, ${memberColor(grp, b.id)} 14%, #fff)`, border: `3px solid ${memberColor(grp, b.id)}`, color: "var(--tx)" } : {}),
                }}
              >
                <b style={{ fontSize: Math.min(12.5, Math.max(10, b.r / 3.4)) }}>{m.name}</b>
                <span className="tn" style={{ fontSize: Math.min(12, Math.max(10, b.r / 3.6)), ...(v < 0 ? { color: "var(--neg)" } : {}) }}>{fmtSigned(v)}</span>
              </div>
            );
          })
        )}
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--mu)" }} />{S.bubbles.full}</span>
        <span><i style={{ background: "transparent", border: "2px solid var(--mu)" }} />{S.bubbles.outline}</span>
        <span>{S.bubbles.size}</span>
      </div>
    </div>
  );
}
