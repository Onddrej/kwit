"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "./icons";
import { memberColor } from "@/lib/colors";
import { LIMITS, memberNameProblem, sameName } from "@/lib/limits";
import { Avatar } from "./ui";
import { addMember, setMe } from "@/lib/store";
import type { Group } from "@/lib/types";

/** Okno „Kto si?“: výber člena skupiny, ktorý je používateľ, alebo pridanie nového člena. */
export function AuthorPicker({ group, onPick, onCancel }: { group: Group; onPick: (memberId: string) => void; onCancel?: () => void }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const pick = (id: string) => {
    setMe(group.id, id);
    onPick(id);
  };
  /** Nový člen sa dá pridať len s pripojením; pri neúspechu ostane okno otvorené s vysvetlením. */
  const add = async () => {
    setBusy(true);
    try {
      pick(await addMember(group.id, name));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Člena sa nepodarilo pridať.");
      setBusy(false);
    }
  };

  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Kto si?">
      <div className="sheet">
        <h2 className="big" style={{ fontSize: 20 }}>Kto si?</h2>
        <p className="mu small" style={{ margin: "4px 0 12px" }}>
          Pri úprave sa zapíše, kto ju urobil. Voľba sa zapamätá v tomto zariadení.
        </p>
        <div className="card list" style={{ boxShadow: "none", background: "var(--bg)" }}>
          {group.members.map((m) => (
            <button key={m.id} className="rowi" onClick={() => pick(m.id)}>
              <Avatar name={m.name} color={memberColor(group, m.id)} />
              <b className="grow">{m.name}</b>
            </button>
          ))}
        </div>
        {adding ? (
          <>
            <form
              className="field"
              style={{ marginTop: 8 }}
              onSubmit={(e) => {
                e.preventDefault();
                const existing = group.members.find((m) => sameName(m.name, name));
                if (existing) return pick(existing.id);
                const p = group.members.length >= LIMITS.members ? `Skupina môže mať najviac ${LIMITS.members} členov.` : memberNameProblem(name, group.members.map((m) => m.name));
                setProblem(p);
                if (!p) void add();
              }}
            >
              <label htmlFor="ap-name">Meno</label>
              <input id="ap-name" value={name} maxLength={LIMITS.member} onChange={(e) => { setName(e.target.value); setProblem(""); }} autoFocus placeholder="tvoje meno" />
              <button className="btn sm" type="submit" disabled={!name.trim() || busy}>{busy ? "Pridávam…" : "Pridať"}</button>
            </form>
            {problem && <div className="banner warn" style={{ marginTop: 8 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}
          </>
        ) : (
          <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => setAdding(true)}>
            Nie som v zozname
          </button>
        )}
        {onCancel && (
          <button className="btn soft block" style={{ marginTop: 8 }} onClick={onCancel}>
            Zrušiť
          </button>
        )}
      </div>
    </div>
  );
}

/** Zobrazí deti až keď je známe, kto je používateľ; dovtedy sa pýta „Kto si?“. */
export function RequireAuthor({ group, onCancel, children }: { group: Group; onCancel: () => void; children: ReactNode }) {
  if (group.meId && group.members.some((m) => m.id === group.meId)) return <>{children}</>;
  return <AuthorPicker group={group} onPick={() => {}} onCancel={onCancel} />;
}

/** Pre jednorazové akcie (zmazanie, zaznamenanie platby): `ensure(akcia)` sa opýta na autora, ak ho nepozná. */
export function useAuthorGate(group: Group) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const ensure = (action: () => void) => {
    if (group.meId) action();
    else setPending(() => action);
  };
  const picker = pending ? (
    <AuthorPicker
      group={group}
      onPick={() => {
        const run = pending;
        setPending(null);
        run();
      }}
      onCancel={() => setPending(null)}
    />
  ) : null;
  return { ensure, picker };
}
