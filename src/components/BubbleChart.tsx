"use client";

import { LogoMark } from "./Logo";
import { useEffect, useRef, useState } from "react";
import { layoutBubbles } from "@/lib/bubbles";
import { fmtSigned } from "@/lib/format";
import type { Cents, Member } from "@/lib/types";

/** Veľkosť bubliny = výška zostatku, farba = v pluse (zelená) alebo v mínuse (červená). */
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
              <div key={b.id} className={`bub ${v > 0 ? "pos" : v < 0 ? "neg" : "zero"}`} style={{ left: b.x, top: b.y, width: b.r * 2, height: b.r * 2 }}>
                <b>{m.name}</b>
                <span className="tn">{fmtSigned(v)}</span>
              </div>
            );
          })
        )}
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--pos)" }} />v pluse</span>
        <span><i style={{ background: "var(--neg)" }} />v mínuse</span>
        <span>veľkosť = suma</span>
      </div>
    </div>
  );
}
