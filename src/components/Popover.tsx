"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Plávajúce okno ukotvené pri prvku (rect sa zachytí pri kliknutí). Na mobile sa zobrazí ako spodný panel.
 * Zatvára sa kliknutím mimo, klávesom Escape, posunom stránky alebo zmenou veľkosti okna.
 */
export function Popover({ rect, onClose, align = "left", estH = 260, label, children }: { rect: DOMRect | null; onClose: () => void; align?: "left" | "right"; estH?: number; label: string; children: ReactNode }) {
  const open = rect !== null;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const width = window.innerWidth;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    // zmena výšky (napr. klávesnica na mobile) okno nezatvára, len zmena šírky
    const resize = () => { if (window.innerWidth !== width) onClose(); };
    // posun vnútri okna (dlhý zoznam) okno nezatvára, len posun stránky
    // ani posun, ktorý spraví prehliadač sám, keď sa pri ťuknutí do políčka v okne otvorí klávesnica
    // (inak sa okno pri zadávaní sumy spodným členom hneď zavrelo)
    let typingUntil = 0;
    const focusIn = (e: FocusEvent) => { if (e.target instanceof Node && box.current?.contains(e.target)) typingUntil = Date.now() + 1000; };
    const scroll = (e: Event) => {
      if (e.target instanceof Node && box.current?.contains(e.target)) return;
      const active = document.activeElement;
      if (Date.now() < typingUntil || (active instanceof HTMLInputElement && box.current?.contains(active))) return;
      onClose();
    };
    window.addEventListener("focusin", focusIn, true);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", scroll, true);
    return () => {
      window.removeEventListener("focusin", focusIn, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", scroll, true);
    };
  }, [open, onClose]);

  if (!rect) return null;
  const below = window.innerHeight - rect.bottom;
  const up = below < estH + 16 && rect.top > below;
  const style: CSSProperties = { minWidth: Math.max(rect.width, 180) };
  if (align === "right") style.right = Math.max(8, window.innerWidth - rect.right);
  else style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 200));
  if (up) style.bottom = window.innerHeight - rect.top + 6;
  else style.top = rect.bottom + 6;

  return createPortal(
    <>
      <div className="pop-back" onClick={onClose} aria-hidden="true" />
      <div ref={box} className="pop" style={style} role="dialog" aria-label={label}>
        {children}
      </div>
    </>,
    document.body,
  );
}
