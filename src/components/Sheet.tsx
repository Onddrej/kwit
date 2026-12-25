"use client";

import { useEffect, useId, useLayoutEffect, useRef, type FormEvent, type ReactNode } from "react";
import { askDiscard } from "@/lib/ask";
import { S } from "@/lib/i18n";
import { Icon } from "./icons";

/**
 * Spoločné okno appky: na mobile spodný panel, inak v strede obrazovky. Zavrie sa krížikom, klávesom Escape,
 * ťuknutím vedľa aj systémovým „späť“. Je to natívny <dialog>, takže prehliadač drží fokus v okne a po zavretí
 * ho vráti tam, kde bol. Prvok s `data-autofocus` dostane fokus pri otvorení.
 *
 * `dirty` = v okne sú neuložené zmeny, pred zavretím sa opýtame. `busy` = práve sa ukladá, okno sa nedá zavrieť.
 * S `onSubmit` je obsah okna formulár.
 */
export function Sheet({ title, icon, wide, dirty, busy, onClose, onSubmit, children }: {
  title: string; icon?: ReactNode; wide?: boolean; dirty?: boolean; busy?: boolean; onClose: () => void; onSubmit?: () => void; children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const downOutside = useRef(false);
  const titleId = useId();

  const requestClose = async () => {
    if (busy || (dirty && !(await askDiscard()))) return;
    onClose();
  };
  const closeRef = useRef(requestClose);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = requestClose;
    onCloseRef.current = onClose;
  });

  useLayoutEffect(() => {
    const d = box.current;
    if (!d) return;
    d.showModal();
    (d.querySelector<HTMLElement>("[data-autofocus]") ?? d).focus();
    // Escape spracujeme sami, aby ho nedostalo aj okno alebo formulár pod týmto oknom
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      void closeRef.current();
    };
    // systémové „späť“ na Androide
    const cancel = (e: Event) => {
      if (e.target !== d) return;
      e.preventDefault();
      void closeRef.current();
    };
    // prehliadač vie okno zavrieť aj napriek preventDefault (druhé „späť“ po sebe)
    const closed = (e: Event) => {
      if (e.target === d && !d.open) onCloseRef.current();
    };
    d.addEventListener("keydown", key);
    d.addEventListener("cancel", cancel);
    d.addEventListener("close", closed);
    return () => {
      d.removeEventListener("keydown", key);
      d.removeEventListener("cancel", cancel);
      d.removeEventListener("close", closed);
      d.close();
    };
  }, []);
  const content = (
    <>
      <div className="sheet-h">
        {icon}
        <h2 className="big" id={titleId}>{title}</h2>
        <button type="button" className="icon-btn" aria-label={S.close} disabled={busy} onClick={() => void requestClose()}><Icon name="close" /></button>
      </div>
      {children}
    </>
  );
  const cls = `sheet${wide ? " wide" : ""}`;
  return (
    <dialog
      ref={box}
      className="sheet-back"
      aria-labelledby={titleId}
      tabIndex={-1}
      // zavrie len ťuknutie, ktoré vedľa okna aj začalo (nie označovanie textu ťahaním von z okna)
      onPointerDown={(e) => { downOutside.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (e.target === e.currentTarget && downOutside.current) void requestClose(); }}
    >
      {onSubmit ? <form className={cls} onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(); }}>{content}</form> : <div className={cls}>{content}</div>}
    </dialog>
  );
}

/** Dve tlačidlá na konci okna: vľavo ústup, vpravo hlavná akcia. */
export function SheetButtons({ children }: { children: ReactNode }) {
  return <div className="sheet-btns">{children}</div>;
}
