"use client";

import { LogoMark } from "./Logo";
import { useEffect, useRef, useState } from "react";
import { layoutBubbles } from "@/lib/bubbles";
import { memberColor, tint } from "@/lib/colors";
import { fmtSigned } from "@/lib/format";
import type { Cents, Member } from "@/lib/types";

/** Veľkosť bubliny = výška zostatku, farba = člen. Plná bublina je v pluse, obrysová v mínuse. */
export function BubbleChart({ members, balances, height = 220 }: { members: Member[]; balances: Map<string, Cents>; height?: number }) {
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

  const items = members.map((m) => ({ id: m.id, value: balances.get(m.id) ?? 0 }));
  const allZero = items.every((i) => i.value === 0);
  const layout = width && !allZero ? layoutBubbles(items, width, height) : [];

  return (
    <div>
      <div ref={ref} className="bubbles" style={{ height }}>
        {allZero ? (
          <div className="coinbox" style={{ height, justifyContent: "center" }}>
            <LogoMark anim="settled-once" tone="green" size={72} />
            <span className="mu">Všetci sú vyrovnaní</span>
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
                  ...(v > 0 ? { background: memberColor(members, b.id) } : v < 0 ? { background: tint(memberColor(members, b.id), 0.14), border: `3px solid ${memberColor(members, b.id)}`, color: "var(--tx)" } : {}),
                }}
              >
                <b>{m.name}</b>
                <span className="tn" style={v < 0 ? { color: "var(--neg)" } : undefined}>{fmtSigned(v)}</span>
              </div>
            );
          })
        )}
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--mu)" }} />plná = v pluse</span>
        <span><i style={{ background: "transparent", border: "2px solid var(--mu)" }} />obrys = v mínuse</span>
        <span>veľkosť = suma</span>
      </div>
    </div>
  );
}
