import { useSyncExternalStore } from "react";
import { S } from "./i18n";

/** Otázka v okne appky (náhrada za systémové confirm()). `danger` = nevratný krok, tlačidlo je červené. */
export type Question = { title: string; text?: string; note?: string; yes: string; no?: string; danger?: boolean };
type Asked = Question & { id: number; resolve: (ok: boolean) => void };

let current: Asked | null = null;
let lastId = 0;
const subs = new Set<() => void>();
const set = (next: Asked | null) => {
  current = next;
  subs.forEach((cb) => cb());
};

/** Opýta sa v okne a vráti true, ak človek súhlasí. Zavretie okna je nesúhlas. */
export function ask(q: Question): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => set({ ...q, id: ++lastId, resolve }));
}

/** Odpovie na otvorenú otázku; bez otvorenej otázky nerobí nič. */
export function answer(ok: boolean) {
  const asked = current;
  if (!asked) return;
  set(null);
  asked.resolve(ok);
}

export const currentQuestion = () => current;

const subscribe = (cb: () => void) => {
  subs.add(cb);
  return () => void subs.delete(cb);
};
export const useQuestion = () => useSyncExternalStore(subscribe, currentQuestion, () => null);

/** Otázka pred zahodením rozpísaných zmien v okne. */
export const askDiscard = () => ask({ title: S.ask.discardTitle, text: S.ask.discardText, yes: S.discard, no: S.keepEditing, danger: true });
