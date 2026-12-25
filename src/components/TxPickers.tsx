"use client";

import { Fragment, useRef, useState } from "react";
import { Icon } from "./icons";
import { Popover } from "./Popover";
import { Avatar } from "./ui";
import { hasOperator, memberAmount } from "@/lib/calc";
import { memberColor } from "@/lib/colors";
import { fmt, unit as unitOf } from "@/lib/format";
import { S } from "@/lib/i18n";
import { itemLabel, STORED } from "@/lib/i18n/stored";
import { fold } from "@/lib/recentGroups";
import type { SharedItem } from "@/lib/split";
import type { Group, Share, SplitMode } from "@/lib/types";

export const MODES: SplitMode[] = ["equal", "exact", "percent", "weight"];

/** Prekrývajúce sa avatary (max. 5 a počet ostatných). */
export function AvatarStack({ group, ids }: { group: Group; ids: string[] }) {
  const show = ids.slice(0, 5);
  return (
    <div className="avstack" aria-hidden="true">
      {show.map((id) => <Avatar key={id} small name={group.members.find((m) => m.id === id)?.name ?? "?"} color={memberColor(group, id)} />)}
      {ids.length > 5 && <div className="av sm more">+{ids.length - 5}</div>}
    </div>
  );
}

function useAnchor() {
  const btn = useRef<HTMLButtonElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  return { btn, rect, open: () => setRect(btn.current?.getBoundingClientRect() ?? null), close: () => setRect(null) };
}

function Search({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input className="am-q" placeholder={S.split.searchMember} value={value} onChange={(e) => onChange(e.target.value)} aria-label={S.split.searchMember} autoComplete="off" />;
}

/** Výber platiteľa: jeden riadok, zoznam s hľadaním, voliteľne viac platiteľov. */
export function PayerPicker({ group, selected, onSet, onToggle }: { group: Group; selected: string[]; onSet: (id: string) => void; onToggle: (id: string) => void }) {
  const { btn, rect, open, close: closeAnchor } = useAnchor();
  const [multi, setMulti] = useState(false);
  const [q, setQ] = useState("");
  const members = group.members;
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "?";
  const one = selected.length === 1;
  const shown = members.filter((m) => !q.trim() || fold(m.name).includes(fold(q.trim())));
  const close = () => { closeAnchor(); setQ(""); };

  return (
    <>
      <button ref={btn} type="button" className="pick" aria-haspopup="dialog" aria-expanded={rect !== null} onClick={open}>
        {one ? <Avatar name={nameOf(selected[0])} color={memberColor(group, selected[0])} /> : <AvatarStack group={group} ids={selected} />}
        <span className="pick-tx">
          <b>{one ? `${nameOf(selected[0])}${selected[0] === group.meId ? ` (${S.you})` : ""}` : S.split.payers(selected.length)}</b>
          <small className="ellip">{one ? S.split.paid : selected.map(nameOf).join(", ")}</small>
        </span>
        <Icon name="chevd" size={16} />
      </button>
      <Popover rect={rect} onClose={close} estH={420} label={S.form.whoPaid}>
        <div className="am">
          {members.length > 6 && <Search value={q} onChange={setQ} />}
          <div className="am-list">
            {shown.map((m) => {
              const on = selected.includes(m.id);
              const col = memberColor(group, m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className="am-item"
                  role={multi ? "checkbox" : "option"}
                  aria-checked={multi ? on : undefined}
                  aria-selected={multi ? undefined : on}
                  onClick={() => { if (multi) onToggle(m.id); else { onSet(m.id); close(); } }}
                >
                  <Avatar small name={m.name} color={col} />
                  <span className="grow ellip">{m.name}{m.id === group.meId && <span className="mu"> ({S.you})</span>}</span>
                  {multi ? <span className="mck" style={on ? { background: col, borderColor: col } : undefined}>{on && <Icon name="check" size={12} stroke={3} />}</span> : on && <Icon name="check" size={16} />}
                </button>
              );
            })}
            {!shown.length && <div className="am-h" style={{ textTransform: "none", letterSpacing: 0 }}>{S.nothingFound}</div>}
          </div>
          <div className="am-foot">
            <button type="button" className="am-link" onClick={() => { const next = !multi; setMulti(next); if (!next && selected.length > 1) onSet(selected[0]); }}>
              {multi ? S.split.onePayer : S.split.morePayers}
            </button>
            {multi && <button type="button" className="am-link" onClick={close}>{S.done}</button>}
          </div>
        </div>
      </Popover>
    </>
  );
}

interface SplitPickerProps {
  group: Group;
  /** Mena, v ktorej sa výdavok zadáva (sumy delenia sú v nej). */
  currency: string;
  mode: SplitMode;
  onMode: (m: SplitMode) => void;
  on: Record<string, boolean>;
  setOn: (v: Record<string, boolean>) => void;
  values: Record<string, string>;
  setValues: (v: Record<string, string>) => void;
  amounts: number[];
  amount: number;
  diff: number;
  shares: Share[];
  /** Režim Sumy: vlastné sumy členov a spoločná časť (poplatok za stôl, tringelt). */
  exact: ExactSplit;
}

/** Delenie presnými sumami so spoločnými položkami a spoločnou časťou; polia sú v poradí členov skupiny. */
export interface ExactSplit {
  /** Vlastná suma každého v centoch; null = v políčku je neplatný výpočet. */
  own: (number | null)[];
  /** Celková suma mínus vlastné sumy a spoločné položky (záporná = sumy sú vyššie ako výdavok). */
  remainder: number;
  /** Či sa zvyšok delí ako spoločná časť. */
  commonOn: boolean;
  /** Spoločná časť, ktorá sa delí (0, ak nič nezostáva). */
  common: number;
  /** Podiel každého zo spoločnej časti v centoch. */
  parts: number[];
  inCommon: boolean[];
  onCommon: (on: boolean) => void;
  toggleCommon: (memberId: string) => void;
  /** Spoločné položky (voda pre štyroch), podiel každého z nich a ich súčet. */
  items: SharedItem[];
  itemParts: number[];
  itemsTotal: number;
  /** Sumy sú ešte predvyplnené rovným dielom: nová položka sa odráta a zvyšok sa rozdelí znova. */
  prefilled: boolean;
  saveItem: (item: SharedItem) => void;
  removeItem: (id: string) => void;
}

/** Počet ľudí a podiel na osobu zo zvyšku (alebo zo spoločnej časti, ak je už rozdelená). */
function commonShare(exact: ExactSplit) {
  const n = exact.inCommon.filter(Boolean).length;
  const total = exact.commonOn ? exact.common : Math.max(0, exact.remainder);
  const per = n ? Math.floor(total / n) : 0;
  return { n, total, per, extra: n ? total - per * n : 0 };
}

/** Pruh nad zoznamom v režime Sumy: koľko je rozdelené a koľko ešte zostáva. */
function ExactProgress({ amount, exact, u }: { amount: number; exact: ExactSplit; u: string }) {
  const entered = amount - exact.remainder - exact.itemsTotal;
  const done = exact.commonOn && exact.remainder >= 0;
  const pct = (x: number) => `${Math.max(0, Math.min(100, (x / amount) * 100))}%`;
  const over = exact.remainder < 0;
  let right = "";
  if (over) right = S.split.more(`${fmt(-exact.remainder)} ${u}`);
  else if (done) right = `${fmt(amount)} ${u} ✓`;
  else right = exact.remainder === 0 ? `${S.split.sumOk} ✓` : S.split.left(`${fmt(exact.remainder)} ${u}`);
  const shared = exact.itemsTotal + (done ? exact.common : 0);
  return (
    <div className={`am-prog${over ? " bad" : ""}`}>
      <div className="am-prog-t tn">
        <span>{shared > 0 ? <>{S.split.entered} <b>{fmt(entered)}</b> + {S.split.shared} <b>{fmt(shared)}</b></> : <>{S.split.entered} <b>{fmt(entered)}</b> {S.split.of} <b>{fmt(amount)} {u}</b></>}</span>
        <b className="am-prog-r">{right}</b>
      </div>
      <div className="am-bar" aria-hidden="true">
        <i style={{ width: pct(Math.min(entered, amount)) }} />
        {exact.itemsTotal > 0 && <i className="sh" style={{ width: pct(exact.itemsTotal) }} />}
        {!over && exact.remainder > 0 && <i className={done ? "sh2" : "gap"} style={{ width: pct(exact.remainder) }} />}
      </div>
    </div>
  );
}

/** Súhrn v režime Sumy, kým nie je zadaná celková suma: koľko je zatiaľ rozpísané. */
function ExactTally({ exact, u }: { exact: ExactSplit; u: string }) {
  const own = exact.own.reduce<number>((a, v) => a + (v ?? 0), 0);
  if (own + exact.itemsTotal <= 0) return null;
  return (
    <div className="am-prog">
      <div className="am-prog-t tn">
        <span>{exact.itemsTotal > 0 ? <>{S.split.entered} <b>{fmt(own)}</b> + {S.split.shared} <b>{fmt(exact.itemsTotal)}</b></> : <>{S.split.entered} <b>{fmt(own)} {u}</b></>}</span>
        <b className="am-prog-r">{S.split.sum(`${fmt(own + exact.itemsTotal)} ${u}`)}</b>
      </div>
    </div>
  );
}

/** Zoznam spoločných položiek; ťuknutím na riadok sa upraví, krížik ju zruší. */
function ItemList({ group, exact, u, onEdit }: { group: Group; exact: ExactSplit; u: string; onEdit: (it: SharedItem) => void }) {
  if (!exact.items.length) return null;
  return (
    <div className="am-items">
      {exact.items.map((it) => (
        <div key={it.id} className="am-itrow">
          <button type="button" className="am-itmain" onClick={() => onEdit(it)} aria-label={S.split.editItem(itemLabel(it.label))}>
            <span className="grow ellip"><b>{itemLabel(it.label)}</b> <span className="tn">{fmt(it.amount)} {u}</span></span>
            <AvatarStack group={group} ids={it.memberIds} />
            <span className="mu small tn">{fmt(Math.floor(it.amount / Math.max(1, it.memberIds.length)))} {S.split.perPerson}</span>
          </button>
          <button type="button" className="am-x" onClick={() => exact.removeItem(it.id)} aria-label={S.split.removeItem(itemLabel(it.label))}><Icon name="close" size={14} /></button>
        </div>
      ))}
    </div>
  );
}

/** Nová alebo upravovaná spoločná položka: názov, suma a ľudia, medzi ktorých sa delí. */
function ItemEditor({ group, exact, amount, u, editing, onClose }: { group: Group; exact: ExactSplit; amount: number; u: string; editing: SharedItem | null; onClose: () => void }) {
  const [label, setLabel] = useState(editing?.label === STORED.item ? "" : editing?.label ?? "");
  const [raw, setRaw] = useState(editing ? fmt(editing.amount) : "");
  const [ids, setIds] = useState<string[]>(editing?.memberIds ?? group.members.map((m) => m.id));
  const cents = memberAmount(raw);
  // bez celkovej sumy (bloček ešte nie je dopočítaný) položka nemá limit;
  // pri predvyplnených sumách sa dá na položku použiť celý výdavok okrem ostatných položiek
  const noTotal = amount <= 0;
  const available = noTotal ? Infinity : exact.prefilled ? amount - exact.itemsTotal + (editing?.amount ?? 0) : Math.max(0, exact.remainder) + (editing?.amount ?? 0);
  let err = "";
  if (cents === null) err = S.form.checkCalc;
  else if (!available) err = S.split.nothingLeft;
  else if (cents > available) err = S.split.onlyLeft(`${fmt(available)} ${u}`);
  else if (cents > 0 && !ids.length) err = S.split.pickOne;
  const ok = !err && !!cents && ids.length > 0;
  const per = ids.length && cents ? Math.floor(cents / ids.length) : 0;
  const toggle = (id: string) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const save = () => {
    if (!ok || !cents) return;
    exact.saveItem({ id: editing?.id ?? `i_${Math.random().toString(36).slice(2, 8)}`, label: label.trim() || STORED.item, amount: cents, memberIds: group.members.filter((m) => ids.includes(m.id)).map((m) => m.id) });
    onClose();
  };
  return (
    <div className="am-dock am-ed" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }}>
      <b>{editing ? S.split.editShared : S.split.sharedItem}</b>
      <div className="am-fld">
        <input className="inp txt" placeholder={S.split.itemPlaceholder} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} aria-label={S.split.itemName} />
        <input className={`inp am-amt${cents === null ? " bad" : ""}`} inputMode="decimal" placeholder="0" value={raw} autoFocus onChange={(e) => setRaw(e.target.value)} aria-label={S.split.itemAmount} />
      </div>
      <span className="am-h">{S.split.splitAmong}</span>
      <div className="am-chips" role="group" aria-label={S.split.itemSplitAmong}>
        {group.members.map((m) => {
          const col = memberColor(group, m.id);
          const on = ids.includes(m.id);
          return (
            <button key={m.id} type="button" className="am-chip" aria-pressed={on} style={on ? { borderColor: col } : undefined} onClick={() => toggle(m.id)}>
              <Avatar small name={m.name} color={col} />
              {m.name}
            </button>
          );
        })}
      </div>
      <div className={`am-dock-ok tn${err ? " neg" : ""}`}>
        {err || (cents
          ? `${S.split.each(`${fmt(per)} ${u}`, ids.length)}${noTotal ? "" : ` · ${(exact.prefilled ? S.split.restEven : S.split.restLeft)(`${fmt(available - cents)} ${u}`)}`}`
          : S.split.enterItem)}
      </div>
      <button type="button" className="btn block" disabled={!ok} onClick={save}>{editing ? S.split.saveItem : S.split.addItem}</button>
      <button type="button" className="am-link" onClick={onClose}>{S.cancel}</button>
    </div>
  );
}

/** Spodná lišta v režime Sumy: spoločná položka, jedno tlačidlo na rozdelenie zvyšku a po ňom stav so zrušením. */
function ExactDock({ exact, amount, u, onAddItem }: { exact: ExactSplit; amount: number; u: string; onAddItem: () => void }) {
  const { n, total, per, extra } = commonShare(exact);
  const addItem = (
    <button type="button" className="btn sm block am-additem" onClick={onAddItem}>{S.split.addShared}</button>
  );
  if (amount <= 0) {
    // bloček ešte nie je dopočítaný: dá sa zadávať, kto čo mal, aj spoločné položky; zvyšok sa rieši po zadaní sumy
    return (
      <div className="am-dock">
        {addItem}
        <small className="mu">{S.split.noTotal}</small>
      </div>
    );
  }
  if (!exact.commonOn) {
    if (exact.remainder <= 0) {
      return (
        <div className="am-dock">
          {addItem}
          <div className={`am-dock-ok tn${exact.remainder < 0 ? " neg" : ""}`}>
            {exact.remainder < 0 ? S.split.tooHigh(`${fmt(-exact.remainder)} ${u}`) : S.split.allSplit}
          </div>
        </div>
      );
    }
    return (
      <div className="am-dock">
        {addItem}
        <button type="button" className="btn block" disabled={!n} onClick={() => exact.onCommon(true)}>
          {n ? S.split.splitRest(`${fmt(total)} ${u}`, n) : S.split.pickRest}
        </button>
        <small className="mu">{n ? S.split.restHint(`${fmt(per)} ${u}`, extra ? S.split.centMore(extra) : "") : S.split.tickPeople}</small>
      </div>
    );
  }
  let line = "";
  let bad = false;
  if (exact.remainder < 0) { line = S.split.tooHigh(`${fmt(-exact.remainder)} ${u}`); bad = true; }
  else if (!exact.common) line = S.split.allSplit;
  else if (!n) { line = S.split.pickCommon; bad = true; }
  else line = S.split.restSplit(`${fmt(exact.common)} ${u}`, `${fmt(per)} ${u}`, n, extra ? S.split.centMore(extra) : "");
  return (
    <div className="am-dock">
      {addItem}
      <div className={`am-dock-ok tn${bad ? " neg" : ""}`}>{line}</div>
      <button type="button" className="am-link" onClick={() => exact.onCommon(false)}>{S.split.undoRest}</button>
    </div>
  );
}

/** Výber delenia: súhrn v jednom riadku, zoznam členov s hľadaním a štyri spôsoby delenia. */
export function SplitPicker({ group, currency, mode, onMode, on, setOn, values, setValues, amounts, amount, diff, shares, exact }: SplitPickerProps) {
  const { btn, rect, open, close: closeAnchor } = useAnchor();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState<string | null>(null);
  /** Otvorené okno spoločnej položky: null = zatvorené, item null = nová. */
  const [editor, setEditor] = useState<{ item: SharedItem | null } | null>(null);
  const members = group.members;
  const n = members.length;
  const u = unitOf(currency);
  const parts = members.filter((m, i) => (mode === "equal" ? on[m.id] : (shares[i]?.value ?? 0) > 0));
  const shown = members.filter((m) => !q.trim() || fold(m.name).includes(fold(q.trim())));
  const pctSum = shares.reduce((x, s) => x + s.value, 0) / 100;
  const weightSum = shares.reduce((x, s) => x + s.value, 0);
  const num = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");

  let sub = "";
  let bad = false;
  if (mode === "equal") sub = parts.length ? S.split.perHead(`${fmt(amounts[members.indexOf(parts[0])] ?? 0)} ${u}`) : S.split.pickOne;
  else if (mode === "exact") {
    const common = exact.commonOn ? exact.common : 0;
    if (exact.own.some((v) => v === null)) { sub = S.form.checkCalc; bad = true; }
    else if (amount <= 0) {
      const sum = exact.own.reduce<number>((a, v) => a + (v ?? 0), 0) + exact.itemsTotal;
      sub = sum > 0 ? S.split.soFar(`${fmt(sum)} ${u}`) : S.split.enterAmounts;
    }
    else if (common && diff === 0) sub = S.split.ownPlus(`${fmt(common)} ${u}`);
    else if (common) { sub = S.split.pickShared; bad = true; }
    else { sub = diff === 0 ? S.split.sumOk : diff < 0 ? S.split.missing(`${fmt(-diff)} ${u}`) : S.split.more(`${fmt(diff)} ${u}`); bad = diff !== 0; }
  }
  else if (mode === "percent") { sub = pctSum === 100 ? S.percent(100) : pctSum < 100 ? S.split.pctMissing(num(100 - pctSum)) : S.split.pctOver(num(pctSum - 100)); bad = pctSum !== 100; }
  else { sub = weightSum > 0 ? S.split.weights(num(weightSum), `${fmt(Math.round(amount / weightSum))} ${u}`) : S.split.enterWeights; bad = weightSum <= 0; }
  const title = mode === "equal" ? (parts.length === n ? S.split.everyone(n) : S.split.some(parts.length, n)) : S.split.somePeople(parts.length, n);

  const setVal = (id: string, v: string) => setValues({ ...values, [id]: v });
  const fill = (id: string) => {
    if (mode === "exact") setVal(id, fmt((exact.own[members.findIndex((m) => m.id === id)] ?? 0) - diff));
    else if (mode === "percent") setVal(id, num((parseFloat((values[id] ?? "").replace(",", ".")) || 0) + 100 - pctSum));
  };
  const bulk = (k: "all" | "none" | "inv" | "me") =>
    setOn(Object.fromEntries(members.map((m) => [m.id, k === "all" ? true : k === "none" ? false : k === "me" ? m.id !== group.meId : !on[m.id]])));
  const close = () => { closeAnchor(); setQ(""); setFocus(null); setEditor(null); };
  const unit = mode === "exact" ? u : mode === "percent" ? "%" : S.split.unitWeight;
  const rem = mode === "exact" ? -diff : mode === "percent" ? 100 - pctSum : 0;
  // na pilulke stačí „Súčet sedí“, dlhší súhrn so spoločnou časťou je v riadku Delí sa
  const pill = mode === "exact" && !bad && exact.commonOn && exact.common ? S.split.sumOk : sub;
  // spodná lišta so spoločnou položkou je v režime Sumy vždy; zaškrtávanie zvyšku len keď nejaký je
  const showDock = mode === "exact" && !exact.own.some((v) => v === null);
  const showCommon = showDock && amount > 0 && (exact.commonOn || exact.remainder > 0 || exact.items.length > 0);
  /** Rozpis pod riadkom v režime Sumy: výsledok výpočtu a podiel zo spoločnej časti. */
  const share = commonShare(exact);
  const exactSub = (i: number, raw: string) => {
    const o = exact.own[i];
    const p = exact.commonOn ? exact.parts[i] : 0;
    const ip = exact.itemParts[i] ?? 0;
    if (o === null) return <span className="neg">{S.form.checkCalc}</span>;
    if (ip > 0 || p > 0) {
      const mine = exact.items.filter((it) => it.memberIds.includes(members[i].id));
      const ipLabel = mine.length === 1 ? itemLabel(mine[0].label).toLowerCase() : S.split.items;
      return <>{fmt(o)} {u}{ip > 0 && <> + {fmt(ip)} {ipLabel}</>}{p > 0 && <> + {fmt(p)} {S.split.shared}</>} = <b>{fmt(o + ip + p)} {u}</b></>;
    }
    if (o > 0 && hasOperator(raw)) return <>= {fmt(o)} {u}</>;
    return null;
  };

  return (
    <>
      <button ref={btn} type="button" className="pick" aria-haspopup="dialog" aria-expanded={rect !== null} onClick={open}>
        <AvatarStack group={group} ids={parts.map((m) => m.id)} />
        <span className="pick-tx">
          <b>{title}</b>
          <small className={bad ? "neg" : ""}>{sub}</small>
        </span>
        <Icon name="chevd" size={16} />
      </button>
      <Popover rect={rect} onClose={close} estH={mode === "exact" ? 640 : 480} label={S.split.label}>
        <div className="am">
          <div className="seg" style={{ marginBottom: 8 }}>
            {MODES.map((k) => (
              <button key={k} type="button" className={mode === k ? "on" : ""} onClick={() => { setFocus(null); onMode(k); }}>{S.split[k]}</button>
            ))}
          </div>
          <div className="am-qa">
            {mode === "equal" ? (
              <>
                <button type="button" onClick={() => bulk("all")}>{S.split.all}</button>
                <button type="button" onClick={() => bulk("none")}>{S.split.none}</button>
                <button type="button" onClick={() => bulk("inv")}>{S.split.invert}</button>
                {group.meId && <button type="button" onClick={() => bulk("me")}>{S.split.butMe}</button>}
              </>
            ) : (
              <>
                <button type="button" onClick={() => onMode(mode)}>{S.split.evenly}</button>
                <button type="button" onClick={() => setValues({})}>{S.split.reset}</button>
                {mode !== "exact" && <span className={`am-rem ${bad ? "neg" : "pos"}`}>{pill}</span>}
              </>
            )}
          </div>
          {mode === "exact" && amount > 0 && <ExactProgress amount={amount} exact={exact} u={u} />}
          {mode === "exact" && amount <= 0 && <ExactTally exact={exact} u={u} />}
          {mode === "exact" && <ItemList group={group} exact={exact} u={u} onEdit={(item) => setEditor({ item })} />}
          {n > 6 && <Search value={q} onChange={setQ} />}
          <div className="am-list">
            {shown.map((m) => {
              const i = members.indexOf(m);
              const col = memberColor(group, m.id);
              if (mode === "equal") {
                const isOn = !!on[m.id];
                return (
                  <button key={m.id} type="button" className="am-item" role="checkbox" aria-checked={isOn} onClick={() => setOn({ ...on, [m.id]: !isOn })}>
                    <Avatar small name={m.name} color={col} />
                    <span className="grow ellip">{m.name}</span>
                    <span className="amt small">{isOn ? `${fmt(amounts[i] ?? 0)} ${u}` : ""}</span>
                    <span className="mck" style={isOn ? { background: col, borderColor: col } : undefined}>{isOn && <Icon name="check" size={12} stroke={3} />}</span>
                  </button>
                );
              }
              const isExact = mode === "exact";
              const fillBtn = focus === m.id && rem > 0 && <button type="button" className="am-fill" onClick={() => fill(m.id)}>{S.split.plusRest}</button>;
              // v režime Sumy sú tlačidlá pod riadkom, aby meno a výpočet v políčku ostali čitateľné
              const sumLine = isExact ? exactSub(i, values[m.id] ?? "") : null;
              const actions = isExact && focus === m.id && (
                <>
                  {/* číselná klávesnica na dotyku nemá plus: pridá ďalšiu položku do výpočtu a nechá políčko aktívne */}
                  <button
                    type="button"
                    className="am-fill am-plus"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setVal(m.id, `${(values[m.id] ?? "").replace(/[+−-]\s*$/, "")}+`)}
                  >
                    {S.split.plusItem}
                  </button>
                  {fillBtn}
                </>
              );
              return (
                <Fragment key={m.id}>
                  <div className="am-item am-row">
                    <Avatar small name={m.name} color={col} />
                    <span className="grow ellip">{m.name}</span>
                    {!isExact && <span className="mu small tn">{amounts[i] ? `${fmt(amounts[i])} ${u}` : ""}</span>}
                    {!isExact && fillBtn}
                    {isExact && showCommon && !exact.commonOn && exact.inCommon[i] && share.per > 0 && <span className="am-ghost tn">+{fmt(share.per)}</span>}
                    <input
                      className={`inp${isExact ? " wide" : ""}${isExact && exact.own[i] === null ? " bad" : ""}`}
                      inputMode="decimal"
                      value={values[m.id] ?? ""}
                      placeholder="0"
                      onFocus={() => setFocus(m.id)}
                      onChange={(e) => setVal(m.id, e.target.value)}
                      aria-label={`${m.name}: ${S.split.aria[mode]}`}
                    />
                    <span className="mu small am-unit">{unit}</span>
                    {isExact && showCommon && (
                      <button type="button" className="mck" role="checkbox" aria-checked={exact.inCommon[i]} aria-label={S.split.sharesRest(m.name)} onClick={() => exact.toggleCommon(m.id)} style={exact.inCommon[i] ? { background: col, borderColor: col } : undefined}>
                        {exact.inCommon[i] && <Icon name="check" size={12} stroke={3} />}
                      </button>
                    )}
                  </div>
                  {(sumLine || actions) && <div className="am-sub">{actions}{sumLine && <span>{sumLine}</span>}</div>}
                </Fragment>
              );
            })}
            {!shown.length && <div className="am-h" style={{ textTransform: "none", letterSpacing: 0 }}>{S.nothingFound}</div>}
          </div>
          {showDock && (editor ? <ItemEditor key={editor.item?.id ?? "new"} group={group} exact={exact} amount={amount} u={u} editing={editor.item} onClose={() => setEditor(null)} /> : <ExactDock exact={exact} amount={amount} u={u} onAddItem={() => setEditor({ item: null })} />)}
          <div className="am-foot"><span /><button type="button" className="am-link" onClick={close}>{S.done}</button></div>
        </div>
      </Popover>
    </>
  );
}
