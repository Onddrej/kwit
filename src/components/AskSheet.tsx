"use client";

import { answer, useQuestion } from "@/lib/ask";
import { S } from "@/lib/i18n";
import { Sheet, SheetButtons } from "./Sheet";

/** Zobrazí otázku z `ask()`. Je v hlavnom rozložení raz pre celú appku. */
export function AskSheet() {
  const q = useQuestion();
  if (!q) return null;
  return (
    <Sheet key={q.id} title={q.title} onClose={() => answer(false)}>
      {q.text && <p className="ask-text">{q.text}</p>}
      {q.note && <p className="mu small" style={{ marginTop: 6 }}>{q.note}</p>}
      <SheetButtons>
        {/* pri nevratnom kroku je predvolené ústupové tlačidlo, aby ho nepotvrdil náhodný Enter */}
        <button type="button" className="btn soft" data-autofocus={q.danger ? "" : undefined} onClick={() => answer(false)}>{q.no ?? S.cancel}</button>
        <button type="button" className={`btn${q.danger ? " danger" : ""}`} data-autofocus={q.danger ? undefined : ""} onClick={() => answer(true)}>{q.yes}</button>
      </SheetButtons>
    </Sheet>
  );
}
