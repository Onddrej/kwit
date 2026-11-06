"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";

/**
 * Plávajúce okno ukotvené pri prvku (rect sa zachytí pri kliknutí). Na mobile sa zobrazí ako spodný panel.
 * Zatvára sa kliknutím mimo, klávesom Escape, posunom stránky alebo zmenou veľkosti okna.
 */
export function Popover({ rect, onClose, align = "left", estH = 260, label, children }: { rect: DOMRect | null; onClose: () => void; align?: "left" | "right"; estH?: number; label: string; children: ReactNode }) {
  const open = rect !== null;
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    window.addEventListener("resize", onClose);
    window.addEventListener("scroll", onClose, true);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", onClose, true);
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

  return (
    <>
      <div className="pop-back" onClick={onClose} aria-hidden="true" />
      <div className="pop" style={style} role="dialog" aria-label={label}>
        {children}
      </div>
    </>
  );
}
