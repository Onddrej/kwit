"use client";

import { useState } from "react";
import { Icon } from "./icons";
import { Sheet, SheetButtons } from "./Sheet";
import { Avatar } from "./ui";
import { memberColor } from "@/lib/colors";
import { fmtSigned, unit } from "@/lib/format";
import { S } from "@/lib/i18n";
import { cleanText, LIMITS, memberNameProblem } from "@/lib/limits";
import { removeMember, renameMember, setMe, setMemberIban } from "@/lib/store";
import { formatIban } from "@/lib/iban";
import { IbanField, ibanState } from "./IbanField";
import type { Group, Member } from "@/lib/types";

/**
 * Okno „Upraviť člena“ (ceruzka v záložke Členovia): zmena mena, prepnutie „to som ja“ a odstránenie.
 * Ak člena odstrániť nejde, namiesto tlačidla je vysvetlenie prečo. `txCount` je počet transakcií, v ktorých člen je.
 */
export function MemberEditor({ group, member, balance, txCount, onClose }: { group: Group; member: Member; balance: number; txCount: number; onClose: () => void }) {
  const [name, setName] = useState(member.name);
  const [iban, setIban] = useState(member.iban ? formatIban(member.iban) : "");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "remove">("");
  const dirty = cleanText(name) !== member.name || iban.replace(/\s/g, "") !== (member.iban ?? "");
  const isMe = group.meId === member.id;
  const blocked =
    balance !== 0
      ? S.member.unsettled(`${fmtSigned(balance)} ${unit(group.currency)}`)
      : txCount > 0
        ? S.member.inEntries(txCount)
        : "";

  /** Zmeny členov idú len s pripojením; pri neúspechu ostane okno otvorené s vysvetlením. */
  const run = async (kind: "save" | "remove", action: () => Promise<void>, fallback: string) => {
    setBusy(kind);
    try {
      await action();
      onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : fallback);
      setBusy("");
    }
  };

  const save = () => {
    const nameChanged = cleanText(name) !== member.name;
    const ib = ibanState(iban);
    if (!ib.valid) return setProblem(S.member.badIban);
    const ibanChanged = ib.value !== (member.iban ?? "");
    if (!nameChanged && !ibanChanged) return onClose();
    const p = nameChanged ? memberNameProblem(name, group.members.filter((m) => m.id !== member.id).map((m) => m.name)) : "";
    setProblem(p);
    if (p) return;
    void run(
      "save",
      async () => {
        if (nameChanged) await renameMember(group.id, member.id, name);
        if (ibanChanged) await setMemberIban(group.id, member.id, ib.value);
      },
      S.saveFailed,
    );
  };

  return (
    <Sheet title={S.member.title} icon={<Avatar name={member.name} color={memberColor(group, member.id)} />} dirty={dirty} busy={!!busy} onClose={onClose} onSubmit={save}>
      <div className="field me-box">
        <label htmlFor="me-name">{S.who.name}</label>
        <input id="me-name" value={name} maxLength={LIMITS.member} onChange={(e) => { setName(e.target.value); setProblem(""); }} enterKeyHint="done" aria-invalid={!!problem} />
      </div>
      <p className="mu small" style={{ margin: "6px 4px 0" }}>{S.member.nameHint}</p>

      <div style={{ marginTop: 12 }}>
        <IbanField id="me-iban" label={S.member.iban} value={iban} onChange={(v) => { setIban(v); setProblem(""); }} hint={S.member.ibanHint} />
      </div>

      {group.meId &&
        (isMe ? (
          <div className="me-box me-who"><span>{S.member.isYou}</span><Icon name="check" size={18} /></div>
        ) : (
          <button type="button" className="me-box me-who" onClick={() => setMe(group.id, member.id)}>
            <span>{S.member.notYou}</span><b>{S.member.switch}</b>
          </button>
        ))}

      {blocked ? (
        <div className="me-no">
          <Icon name="lock" size={18} />
          <div><b>{S.member.locked}</b>{blocked}</div>
        </div>
      ) : (
        <button type="button" className="btn red block" style={{ marginTop: 14 }} disabled={!!busy} onClick={() => void run("remove", () => removeMember(group.id, member.id), S.member.removeFailed)}>
          {busy === "remove" ? S.member.removing : S.member.remove}
        </button>
      )}

      {problem && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}

      <SheetButtons>
        <button type="button" className="btn soft" disabled={!!busy} onClick={onClose}>{S.cancel}</button>
        <button type="submit" className="btn" disabled={!name.trim() || !ibanState(iban).valid || !!busy}>{busy === "save" ? S.saving : S.save}</button>
      </SheetButtons>
    </Sheet>
  );
}
