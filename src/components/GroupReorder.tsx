"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Icon } from "./icons";
import "./groupReorder.css";

interface Drag {
  from: number;
  to: number;
  dy: number;
  height: number;
}

/** Pri okraji obrazovky sa zoznam počas ťahania sám posúva (dole je rezerva na spodnú lištu). */
const EDGE_TOP = 70;
const EDGE_BOTTOM = 130;

/**
 * Zoznam skupín v režime radenia: riadok sa chytí za bodky vpravo a potiahne na nové miesto.
 * S klávesnicou sa úchytka ovláda šípkami hore a dole.
 */
export function GroupReorder({ items, onMove }: { items: { id: string; name: string; body: ReactNode }[]; onMove: (from: number, to: number) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [said, setSaid] = useState("");

  useEffect(() => () => stop.current?.(), []);

  const move = (from: number, to: number) => {
    if (from === to) return;
    onMove(from, to);
    setSaid(`${items[from].name}: miesto ${to + 1} z ${items.length}`);
  };

  const start = (e: PointerEvent<HTMLButtonElement>, from: number) => {
    if (e.button !== 0 || stop.current || !list.current) return;
    const grip = e.currentTarget;
    const pointer = e.pointerId;
    const rows = [...list.current.children].map((r) => ({ top: (r as HTMLElement).offsetTop, height: (r as HTMLElement).offsetHeight }));
    const own = rows[from];
    const last = rows[rows.length - 1];
    const y0 = e.clientY + window.scrollY;
    let y = e.clientY;
    let to = from;
    let frame = 0;

    const update = () => {
      const dy = Math.max(-own.top, Math.min(last.top + last.height - own.top - own.height, y + window.scrollY - y0));
      const middle = own.top + dy + own.height / 2;
      to = rows.reduce((n, r, i) => (i !== from && middle > r.top + r.height / 2 - (i > from ? own.height / 2 : -own.height / 2) ? n + 1 : n), 0);
      setDrag({ from, to, dy, height: own.height });
    };
    const tick = () => {
      const speed = y < EDGE_TOP ? y - EDGE_TOP : y > window.innerHeight - EDGE_BOTTOM ? y - window.innerHeight + EDGE_BOTTOM : 0;
      if (speed) {
        const before = window.scrollY;
        window.scrollBy(0, Math.max(-12, Math.min(12, speed / 6)));
        if (window.scrollY !== before) update();
      }
      frame = requestAnimationFrame(tick);
    };
    const onPointerMove = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== pointer) return;
      y = m.clientY;
      update();
    };
    const end = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== pointer) return;
      stop.current?.();
      setDrag(null);
      if (m.type === "pointerup") move(from, to);
    };
    stop.current = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      stop.current = null;
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    try {
      grip.setPointerCapture(pointer);
    } catch {
      /* bez zachytenia ukazovateľa ťahanie funguje cez udalosti okna */
    }
    frame = requestAnimationFrame(tick);
    update();
  };

  const onKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : -1;
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    if (!stop.current && to >= 0 && to < items.length) move(i, to);
  };

  const shift = (i: number) => {
    if (!drag) return undefined;
    if (i === drag.from) return `translateY(${drag.dy}px)`;
    if (i > drag.from && i <= drag.to) return `translateY(${-drag.height}px)`;
    if (i < drag.from && i >= drag.to) return `translateY(${drag.height}px)`;
    return undefined;
  };

  return (
    <>
      <div ref={list} className={`card list go-list${drag ? " moving" : ""}`} style={{ position: "relative" }}>
        {items.map((it, i) => (
          <div key={it.id} className={`rowi go-row${drag?.from === i ? " drag" : ""}`} style={{ transform: shift(i) }}>
            {it.body}
            <button type="button" className="go-grip" aria-label={`Presunúť ${it.name}, miesto ${i + 1} z ${items.length}. Ťahaj alebo použi šípky hore a dole.`} onPointerDown={(e) => start(e, i)} onKeyDown={(e) => onKey(e, i)}>
              <Icon name="grip" size={22} />
            </button>
          </div>
        ))}
      </div>
      <p className="mu small" style={{ margin: "8px 4px 0" }}>Chyť skupinu za bodky a potiahni ju. Poradie vidíš len ty, po prihlásení na všetkých svojich zariadeniach.</p>
      <span className="sr-only" aria-live="polite">{said}</span>
    </>
  );
}
