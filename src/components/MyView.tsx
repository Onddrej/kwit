"use client";

import { useRef, useState } from "react";
import { CategorySummary } from "./CategorySummary";
import { Icon } from "./icons";
import { LogoMark } from "./Logo";
import { Avatar, TxRow } from "./ui";
import { WhyPayment } from "./WhyPayment";
import { IbanNudge } from "./IbanNudge";
import { shortIban } from "@/lib/iban";
import "./myview.css";
import { groupCategories, myShareOf, myShareTxs, totalsByCategory } from "@/lib/categories";
import { memberColor } from "@/lib/colors";
import { fmt, fmtSigned, unit } from "@/lib/format";
import { LIMITS, memberNameProblem, sameName } from "@/lib/limits";
import { addMember, setMe } from "@/lib/store";
import { setTripScope, useTripScope } from "@/lib/tripScope";
import type { Cents, Group, Payment, Transaction } from "@/lib/types";

/** Prepínač pohľadu na skupinu: Iba moje | Celá skupina. Voľba sa pamätá v zariadení. */
export function ScopePill() {
  const scope = useTripScope();
  return (
    <div className="sp" role="tablist" aria-label="Pohľad na skupinu">
      {([["mine", "user", "Iba moje"], ["all", "users", "Celá skupina"]] as const).map(([k, icon, label]) => (
        <button key={k} type="button" role="tab" aria-selected={scope === k} className={scope === k ? "on" : ""} onClick={() => setTripScope(k)}>
          <Icon name={icon} size={17} />
          {label}
        </button>
      ))}
    </div>
  );
}

/** Karta s tvojím zostatkom v skupine. */
export function MyBalanceCard({ group, balance }: { group: Group; balance: Cents }) {
  const me = group.members.find((m) => m.id === group.meId);
  const cls = balance > 0 ? "" : balance < 0 ? " neg" : " zero";
  const u = unit(group.currency);
  return (
    <div className={`mb${cls}`}>
      <div className="mb-lab ellip">{me ? `${me.name}, tvoj zostatok v skupine` : "Tvoj zostatok v skupine"}</div>
      <div className="mb-amt tn">{fmtSigned(balance)} {u}</div>
      <div className="mb-sub">{balance > 0 ? `Ostatní ti dlhujú spolu ${fmt(balance)} ${u}` : balance < 0 ? `Zostáva ti zaplatiť ${fmt(-balance)} ${u}` : "Si vyrovnaný"}</div>
    </div>
  );
}

/** Karta „Kto si?": výber člena skupiny, ktorý je používateľ, alebo pridanie nového člena. */
export function WhoAmICard({ group }: { group: Group }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const pick = (id: string) => setMe(group.id, id);
  /** Nový člen sa dá pridať len s pripojením. */
  const add = async () => {
    setBusy(true);
    try {
      pick(await addMember(group.id, name));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Člena sa nepodarilo pridať.");
    }
    setBusy(false);
  };

  return (
    <div className="who card">
      <h3 className="big">Kto si?</h3>
      <p className="mu small">Aby sme ti ukázali tvoj zostatok a platby, vyber svoje meno. Zapamätá sa to v tomto zariadení.</p>
      <div className="who-list">
        {group.members.map((m) => (
          <button key={m.id} type="button" className="who-m" onClick={() => pick(m.id)}>
            <Avatar small name={m.name} color={memberColor(group, m.id)} />
            <span className="ellip">{m.name}</span>
          </button>
        ))}
      </div>
      {adding ? (
        <>
          <form
            className="field"
            onSubmit={(e) => {
              e.preventDefault();
              const existing = group.members.find((m) => sameName(m.name, name));
              if (existing) return pick(existing.id);
              const p = group.members.length >= LIMITS.members ? `Skupina môže mať najviac ${LIMITS.members} členov.` : memberNameProblem(name, group.members.map((m) => m.name));
              setProblem(p);
              if (!p) void add();
            }}
          >
            <label htmlFor="who-name">Meno</label>
            <input id="who-name" value={name} maxLength={LIMITS.member} onChange={(e) => { setName(e.target.value); setProblem(""); }} autoFocus placeholder="tvoje meno" />
            <button className="btn sm" type="submit" disabled={!name.trim() || busy}>{busy ? "Pridávam…" : "Pridať"}</button>
          </form>
          {problem && <div className="banner warn" style={{ marginTop: 8 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}
        </>
      ) : !group.archived && (
        <button type="button" className="who-more" onClick={() => setAdding(true)}>Nie som v zozname</button>
      )}
    </div>
  );
}

const involved = (t: Transaction, id: string) => t.payers.some((p) => p.memberId === id) || t.shares.some((s) => s.memberId === id && s.value > 0);

/** Zjednodušený pohľad: moje vyrovnanie, moje výdavky podľa kategórií a moje transakcie s mojím podielom. */
export function MyView({ group, txs, payments, archived, onRecord, onPay }: { group: Group; txs: Transaction[]; payments: Payment[]; archived?: boolean; onRecord: (p: Payment) => void; onPay: (p: Payment) => void }) {
  const me = group.meId!;
  const u = unit(group.currency);
  const name = (id: string) => group.members.find((m) => m.id === id)?.name ?? "?";
  const [showAll, setShowAll] = useState(false);
  const [why, setWhy] = useState<Payment | null>(null);
  const [flash, setFlash] = useState(false);
  const txHead = useRef<HTMLDivElement>(null);
  /** Zavrie vysvetlenie, posunie na Moje transakcie a nechá podiely postupne rozsvietiť. */
  const checkTxs = () => {
    setWhy(null);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    txHead.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    setFlash(true);
    window.setTimeout(() => setFlash(false), 2800);
  };
  const mine = payments.filter((p) => p.from === me || p.to === me);
  const owed = mine.filter((p) => p.to === me).reduce((a, p) => a + p.amount, 0);
  const iban = (id: string) => group.members.find((m) => m.id === id)?.iban;
  const myTxs = txs.filter((t) => involved(t, me));
  const shown = showAll ? myTxs : myTxs.slice(0, 8);
  const shareTxs = myShareTxs(txs, me);
  const hasShare = totalsByCategory(shareTxs).some((r) => r.total > 0);

  return (
    <>
      {owed > 0 && !archived && !iban(me) && <IbanNudge group={group} owed={owed} />}
      <div className="sec"><b>Vyrovnanie</b>{iban(me) && <span className="ib-line"><Icon name="bank" size={13} />{shortIban(iban(me)!)}</span>}</div>
      {mine.length ? (
        <div className="card list">
          {mine.map((p) => {
            const out = p.from === me;
            const other = out ? p.to : p.from;
            return (
              <div key={p.from + p.to} className="rowi pay-row">
                <Avatar name={name(other)} small color={memberColor(group, other)} />
                <div className="pay-main">
                  <div className="pay-names"><b>{out ? `Zaplať ${name(p.to)}` : `${name(p.from)} ti dlží`}</b></div>
                  <span className={`amt pill ${out ? "neg" : "pos"}`}>{fmt(p.amount)} {u}</span>
                  {out && (iban(p.to) ? <span className="ib-line"><Icon name="bank" size={13} />{shortIban(iban(p.to)!)}</span> : <span className="ib-none">{name(p.to)} zatiaľ nezadal(a) IBAN</span>)}
                  {out && <button type="button" className="whylink" onClick={() => setWhy(p)}>Prečo práve {name(p.to)}?</button>}
                </div>
                {out && iban(p.to) ? (
                  <button className="btn sm" onClick={() => onPay(p)}>Zaplatiť</button>
                ) : (
                  !archived && <button className="btn sm" onClick={() => onRecord(p)}>{out ? "Zaplatené" : "Prijaté"}</button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card" style={{ padding: 14, display: "flex", alignItems: "center", gap: 12 }}>
          <LogoMark anim="settled-once" tone="green" size={32} />
          <span className="mu">Si vyrovnaný, nikomu nič nedlžíš.</span>
        </div>
      )}

      {hasShare && <CategorySummary txs={shareTxs} currency={group.currency} name={group.name} categories={groupCategories(group)} members={group.members} mine tools={false} title="Moje výdavky podľa kategórií" />}

      <div className="sec tx-anchor" ref={txHead}><b>Moje transakcie</b><span className="mu small">{myTxs.length}</span></div>
      {myTxs.length ? (
        <>
          <div className={`card list${flash ? " flash" : ""}`}>
            {shown.map((t) => {
              const share: Cents = myShareOf(t, me);
              return (
                <TxRow
                  key={t.id}
                  tx={t}
                  members={group.members}
                  currency={group.currency}
                  categories={groupCategories(group)}
                  href={`/groups/${group.id}/tx/${t.id}`}
                  share={t.type === "expense" ? share : undefined}
                />
              );
            })}
          </div>
          {myTxs.length > shown.length && <button className="btn soft block" style={{ marginTop: 10 }} onClick={() => setShowAll(true)}>Zobraziť všetky ({myTxs.length})</button>}
        </>
      ) : (
        <div className="card empty"><p className="mu">Zatiaľ sa ťa netýka žiadna transakcia.</p></div>
      )}
      {why && <WhyPayment group={group} txs={txs} payment={why} onCheck={checkTxs} onClose={() => setWhy(null)} />}
    </>
  );
}
