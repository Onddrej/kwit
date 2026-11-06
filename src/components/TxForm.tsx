"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "./icons";
import { LogoMark } from "./Logo";
import { applyKey, Keypad } from "./Keypad";
import { HistoryRow } from "./History";
import { Avatar, Header } from "./ui";
import { evaluate, hasOperator } from "@/lib/calc";
import { fmt, parseCents, today } from "@/lib/format";
import { allocate, computeSplit } from "@/lib/split";
import { deleteTransaction, saveTransaction } from "@/lib/store";
import { CATEGORIES, type CategoryId, type Group, type HistoryEvent, type Share, type SplitMode, type Transaction } from "@/lib/types";

const FOREIGN = ["MAD", "USD", "GBP", "CZK", "PLN", "HUF", "CHF", "TRY", "EGP", "AED", "JPY", "THB"];
const RATES_KEY = "kwit:rates";

/** Kurz meny `from` voči `to` (open.er-api.com), s lokálnou zálohou pre prípad bez internetu. */
async function fetchRate(from: string, to: string): Promise<{ rate: number; cached: boolean } | null> {
  const key = `${from}>${to}`;
  try {
    const r = await fetch(`https://open.er-api.com/v6/latest/${from}`);
    const j = (await r.json()) as { rates?: Record<string, number> };
    const rate = j.rates?.[to];
    if (!rate) throw new Error("bez kurzu");
    try {
      const all = JSON.parse(localStorage.getItem(RATES_KEY) ?? "{}");
      localStorage.setItem(RATES_KEY, JSON.stringify({ ...all, [key]: rate }));
    } catch { /* nič */ }
    return { rate, cached: false };
  } catch {
    try {
      const cached = JSON.parse(localStorage.getItem(RATES_KEY) ?? "{}")[key];
      return cached ? { rate: cached, cached: true } : null;
    } catch {
      return null;
    }
  }
}

const MODES: [SplitMode, string][] = [["equal", "Rovnomerne"], ["exact", "Sumy"], ["percent", "%"], ["weight", "Váhy"]];

const toInput = (mode: SplitMode, v: number) =>
  mode === "exact" ? fmt(v) : mode === "percent" ? String(v / 100).replace(".", ",") : String(v).replace(".", ",");

/** Jedna obrazovka na pridanie aj úpravu výdavku alebo prevodu (podľa návrhu Mint Fresh). */
export function TxForm({ group, tx, events = [] }: { group: Group; tx?: Transaction; events?: HistoryEvent[] }) {
  const router = useRouter();
  const back = `/groups/${group.id}`;
  const members = group.members;
  const defaultPayer = group.meId ?? members[0]?.id ?? "";

  const [type, setType] = useState<Transaction["type"]>(tx?.type ?? "expense");
  const [title, setTitle] = useState(tx && tx.type === "expense" ? tx.title : "");
  const [note, setNote] = useState(tx?.note ?? "");
  const [date, setDate] = useState(tx?.date ?? today());
  const [saved, setSaved] = useState(false);
  const [category, setCategory] = useState<CategoryId>(tx?.category && tx.category !== "settlement" ? tx.category : "other");
  const [expr, setExpr] = useState(tx ? fmt(tx.originalAmount ?? tx.amount) : "");
  // mena zadania: základná mena skupiny alebo cudzia (prepočíta sa kurzom na základnú)
  const [cur, setCur] = useState(tx?.originalCurrency ?? group.currency);
  const [rate, setRate] = useState(tx?.exchangeRate ? String(tx.exchangeRate).replace(".", ",") : "");
  const [rateNote, setRateNote] = useState("");
  const rateReq = useRef(0);
  const foreign = cur !== group.currency;

  const changeCur = (c: string) => {
    setCur(c);
    setRate("");
    setRateNote("");
    if (c === group.currency) return;
    const req = ++rateReq.current;
    setRateNote("Načítavam kurz…");
    void fetchRate(c, group.currency).then((r) => {
      if (req !== rateReq.current) return;
      if (r) {
        setRate(String(Math.round(r.rate * 1e6) / 1e6).replace(".", ","));
        setRateNote(r.cached ? "Posledný uložený kurz (bez internetu), uprav ho podľa potreby." : "Aktuálny kurz, môžeš ho upraviť podľa skutočnej výmeny.");
      } else setRateNote("Kurz sa nepodarilo načítať, zadaj ho ručne.");
    });
  };

  // platitelia výdavku
  const [payerIds, setPayerIds] = useState<string[]>(tx?.type === "expense" ? tx.payers.map((p) => p.memberId) : [defaultPayer]);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(
    tx?.type === "expense" ? Object.fromEntries(tx.payers.map((p) => [p.memberId, fmt(p.amount)])) : {},
  );
  // delenie
  const [mode, setMode] = useState<SplitMode>(tx?.type === "expense" ? tx.splitMode : "equal");
  const [on, setOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(members.map((m) => [m.id, tx?.type === "expense" ? (tx.shares.find((s) => s.memberId === m.id)?.value ?? 0) > 0 : true])),
  );
  const [values, setValues] = useState<Record<string, string>>(() =>
    tx?.type === "expense" && tx.splitMode !== "equal" ? Object.fromEntries(tx.shares.map((s) => [s.memberId, toInput(tx.splitMode, s.value)])) : {},
  );
  // prevod
  const [from, setFrom] = useState(tx?.type === "transfer" ? tx.payers[0]?.memberId : defaultPayer);
  const [to, setTo] = useState(tx?.type === "transfer" ? tx.shares[0]?.memberId : members.find((m) => m.id !== defaultPayer)?.id ?? "");

  const typed = evaluate(expr) ?? 0;
  const rateNum = parseFloat(rate.replace(",", ".")) || 0;
  const amount = foreign ? Math.round(typed * rateNum) : typed;
  const exprInvalid = expr !== "" && evaluate(expr) === null;

  const shares: Share[] = members.map((m) => {
    const raw = values[m.id] ?? "";
    let value = 0;
    if (mode === "equal") value = on[m.id] ? 1 : 0;
    else if (mode === "exact") value = parseCents(raw) ?? 0;
    else if (mode === "percent") value = Math.round((parseFloat(raw.replace(",", ".")) || 0) * 100);
    else value = Math.max(0, parseFloat(raw.replace(",", ".")) || 0);
    return { memberId: m.id, value };
  });
  const split = computeSplit(amount, mode, shares);

  const multiPayer = payerIds.length > 1;
  const payers = multiPayer
    ? payerIds.map((id) => ({ memberId: id, amount: parseCents(payerAmounts[id] ?? "") ?? 0 }))
    : payerIds.map((id) => ({ memberId: id, amount }));
  const payersDiff = payers.reduce((a, p) => a + p.amount, 0) - amount;

  let problem = "";
  if (exprInvalid) problem = "Suma nie je platný výpočet.";
  else if (foreign && typed > 0 && rateNum <= 0) problem = "Zadaj kurz.";
  else if (amount <= 0) problem = "Zadaj sumu.";
  else if (type === "expense") {
    if (!title.trim()) problem = "Zadaj názov výdavku.";
    else if (!payerIds.length) problem = "Vyber, kto platil.";
    else if (multiPayer && payersDiff !== 0) problem = payersDiff < 0 ? `Platiteľom chýba ešte ${fmt(-payersDiff)} €.` : `Platitelia majú o ${fmt(payersDiff)} € viac.`;
    else if (!split.valid) {
      if (mode === "percent") {
        const pct = shares.reduce((a, s) => a + s.value, 0) / 100;
        problem = `Percentá dávajú ${String(pct).replace(".", ",")} % namiesto 100 %.`;
      } else if (split.diff < 0) problem = `Chýba ešte ${fmt(-split.diff)} €. Súčet je ${fmt(amount + split.diff)} € z ${fmt(amount)} €.`;
      else if (split.diff > 0) problem = `O ${fmt(split.diff)} € viac. Súčet je ${fmt(amount + split.diff)} € z ${fmt(amount)} €.`;
      else problem = "Vyber, medzi koho sa výdavok delí.";
    }
  } else if (!from || !to || from === to) problem = "Vyber dvoch rôznych členov.";

  const save = () => {
    if (problem) return;
    const base = {
      id: tx?.id, groupId: group.id, note: note.trim() || undefined, date, amount,
      originalAmount: foreign ? typed : undefined, originalCurrency: foreign ? cur : undefined, exchangeRate: foreign ? rateNum : undefined,
    };
    if (type === "expense") {
      saveTransaction({ ...base, type, category, title: title.trim(), payers, splitMode: mode, shares });
    } else {
      const name = (id: string) => members.find((m) => m.id === id)?.name ?? "?";
      saveTransaction({
        ...base, type, category: tx?.category === "settlement" ? ("settlement" as const) : undefined, title: `${name(from)} → ${name(to)}`,
        payers: [{ memberId: from, amount }], splitMode: "exact", shares: [{ memberId: to, value: amount }],
      });
    }
    setSaved(true);
    setTimeout(() => router.replace(back), 900);
  };

  /** Pri prepnutí módu predvyplní hodnoty tak, aby delenie hneď sedelo (rovnaké diely). */
  const changeMode = (k: SplitMode) => {
    setMode(k);
    if (k === "equal") return;
    const ones = members.map(() => 1);
    const eq = allocate(amount, ones);
    const pct = allocate(10000, ones);
    setValues(Object.fromEntries(members.map((m, i) => [m.id, k === "exact" ? (amount ? fmt(eq[i]) : "") : k === "percent" ? toInput("percent", pct[i]) : "1"])));
  };

  /** Pridá alebo odoberie platiteľa; pri viacerých platiteľoch im sumu predvyplní rovným dielom. */
  const togglePayer = (id: string) => {
    const next = payerIds.includes(id) ? payerIds.filter((x) => x !== id) : [...payerIds, id];
    if (!next.length) return;
    setPayerIds(next);
    const parts = allocate(amount, next.map(() => 1));
    setPayerAmounts(Object.fromEntries(next.map((pid, i) => [pid, amount ? fmt(parts[i]) : ""])));
  };

  return (
    <main className="screen form">
      {saved && (
        <div className="saved-overlay" role="status">
          <LogoMark anim="split" tone="green" size={96} />
          <span>Uložené</span>
        </div>
      )}
      <Header
        left={<button className="icon-btn" onClick={() => router.back()} aria-label="Zavrieť"><Icon name="close" /></button>}
        title={tx ? (type === "expense" ? "Upraviť výdavok" : "Upraviť prevod") : type === "expense" ? "Nový výdavok" : "Nový prevod"}
        right={
          tx ? (
            <button className="icon-btn" style={{ color: "var(--neg)" }} aria-label="Zmazať" onClick={() => { if (confirm("Naozaj zmazať túto transakciu?")) { deleteTransaction(tx.id); router.replace(back); } }}>
              <Icon name="trash" />
            </button>
          ) : undefined
        }
      />

      <div className="seg">
        <button className={type === "expense" ? "on" : ""} onClick={() => setType("expense")}>Výdavok</button>
        <button className={type === "transfer" ? "on" : ""} onClick={() => setType("transfer")}>Prevod</button>
      </div>

      {type === "expense" ? (
        <div className="card" style={{ marginTop: 10 }}>
          <div className="field">
            <label htmlFor="tx-title">Názov</label>
            <input id="tx-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="napr. Večera v koliba" />
          </div>
          <div className="field">
            <label htmlFor="tx-note">Poznámka</label>
            <input id="tx-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="voliteľná" style={{ fontWeight: 500 }} />
          </div>
          <div className="field">
            <label htmlFor="tx-date">Dátum</label>
            <input id="tx-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
      ) : (
        <>
          <div className="card" style={{ marginTop: 10, padding: 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <label className="center" style={{ flex: 1 }}>
              <div className="mu small">Od</div>
              <select value={from} onChange={(e) => setFrom(e.target.value)} className="chip on" style={{ marginTop: 4 }}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <span className="mu"><Icon name="swap" /></span>
            <label className="center" style={{ flex: 1 }}>
              <div className="mu small">Komu</div>
              <select value={to} onChange={(e) => setTo(e.target.value)} className="chip on" style={{ marginTop: 4 }}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
          </div>
          <div className="card" style={{ marginTop: 6 }}>
            <div className="field">
              <label htmlFor="tx-note2">Poznámka</label>
              <input id="tx-note2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="voliteľná" style={{ fontWeight: 500 }} />
            </div>
            <div className="field">
              <label htmlFor="tx-date2">Dátum</label>
              <input id="tx-date2" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
        </>
      )}

      {type === "expense" && (
        <div className="chips" style={{ marginTop: 10 }} role="group" aria-label="Kategória">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`chip ${category === c.id ? "on" : ""}`} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
              <Icon name={c.icon} size={15} /> {c.label}
            </button>
          ))}
        </div>
      )}

      <div className="center" style={{ margin: "10px 0 6px" }} aria-live="polite">
        <div className="mu small tn" style={{ minHeight: 16 }}>{hasOperator(expr) ? expr.replace(/([÷×−+])/g, " $1 ") : ""}</div>
        <div className={`big tn ${exprInvalid ? "neg" : ""}`} style={{ fontSize: 40 }}>
          {exprInvalid ? "?" : fmt(typed)}{" "}
          <select
            value={cur}
            onChange={(e) => changeCur(e.target.value)}
            aria-label="Mena sumy"
            className="mu"
            style={{ fontSize: 22, fontWeight: 700, background: "transparent", border: 0 }}
          >
            {[group.currency, ...FOREIGN.filter((c) => c !== group.currency)].map((c) => <option key={c} value={c}>{c === "EUR" ? "€" : c}</option>)}
          </select>
        </div>
        {foreign && !exprInvalid && rateNum > 0 && <div className="mu tn" style={{ marginTop: 2 }}>≈ {fmt(amount)} {group.currency === "EUR" ? "€" : group.currency}</div>}
      </div>

      {foreign && (
        <div className="card" style={{ marginBottom: 8 }}>
          <div className="field">
            <label htmlFor="tx-rate">Kurz 1 {cur} =</label>
            <input id="tx-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0,0000" />
            <span className="mu">{group.currency}</span>
          </div>
          {rateNote && <div className="mu small" style={{ padding: "0 14px 8px" }}>{rateNote}</div>}
        </div>
      )}

      {type === "expense" && (
      <div className="chips" style={{ marginBottom: 8 }}>
        <span className="mu small">Platil</span>
        {members.map((m) => (
          <button key={m.id} className={`chip ${payerIds.includes(m.id) ? "on" : ""}`} onClick={() => togglePayer(m.id)} aria-pressed={payerIds.includes(m.id)}>
            {m.name}
          </button>
        ))}
      </div>
      )}

      {type === "expense" && multiPayer && (
        <div className="card list" style={{ marginBottom: 8 }}>
          {payerIds.map((id) => (
            <div key={id} className="rowi" style={{ padding: "6px 12px", gap: 10 }}>
              <Avatar small name={members.find((m) => m.id === id)?.name ?? "?"} />
              <div className="grow">{members.find((m) => m.id === id)?.name} <span className="mu small">zaplatil</span></div>
              <input className="inp" inputMode="decimal" value={payerAmounts[id] ?? ""} placeholder="0,00" onChange={(e) => setPayerAmounts({ ...payerAmounts, [id]: e.target.value })} aria-label={`Koľko zaplatil ${members.find((m) => m.id === id)?.name}`} />
            </div>
          ))}
        </div>
      )}

      {type === "expense" && (
        <>
          <div className="chips" style={{ marginBottom: 8 }}>
            {MODES.map(([k, l]) => (
              <button key={k} className={`chip ${mode === k ? "on" : ""}`} onClick={() => changeMode(k)}>{l}</button>
            ))}
          </div>
          <div className="card list">
            {members.map((m, i) => (
              <div key={m.id} className="rowi" style={{ padding: "5px 12px", gap: 10, minHeight: 44 }}>
                <Avatar small name={m.name} />
                <div className="grow">{m.name}</div>
                {mode === "equal" ? (
                  <>
                    <div className="amt small">{on[m.id] ? `${fmt(split.amounts[i])} €` : ""}</div>
                    <button className={`ok-dot ${on[m.id] ? "on" : ""}`} aria-pressed={on[m.id]} aria-label={`${m.name} sa delí`} onClick={() => setOn({ ...on, [m.id]: !on[m.id] })}>
                      {on[m.id] && <Icon name="check" size={12} stroke={3} />}
                    </button>
                  </>
                ) : (
                  <>
                    {mode !== "exact" && <div className="mu small tn">{fmt(split.amounts[i] ?? 0)} €</div>}
                    <input
                      className="inp"
                      inputMode="decimal"
                      value={values[m.id] ?? ""}
                      placeholder={mode === "exact" ? "0,00" : mode === "percent" ? "0 %" : "0"}
                      onChange={(e) => setValues({ ...values, [m.id]: e.target.value })}
                      aria-label={`${m.name}: ${mode === "exact" ? "suma" : mode === "percent" ? "percentá" : "váha"}`}
                    />
                  </>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ margin: "8px 0" }} aria-live="polite">
        {problem ? (
          amount > 0 && <div className="banner warn"><Icon name="alert" size={16} /> {problem}</div>
        ) : (
          <div className="small pos center" style={{ fontWeight: 600 }}>✓ {type === "expense" ? `Delenie sedí: ${fmt(amount)} € z ${fmt(amount)} €` : "Prevod je pripravený"}</div>
        )}
      </div>

      <Keypad onKey={(k) => setExpr((e) => applyKey(e, k))} />
      <button className="btn block lg" style={{ marginTop: 10 }} disabled={!!problem} onClick={save}>
        {tx ? "Uložiť zmeny" : type === "expense" ? "Uložiť výdavok" : "Uložiť prevod"}
      </button>
      {tx && (
        <>
          <div className="sec"><b>História zmien</b></div>
          {events.length ? (
            <div className="card list">{events.map((e) => <HistoryRow key={e.id} event={e} group={group} />)}</div>
          ) : (
            <div className="card" style={{ padding: 14 }}><span className="mu small">Zatiaľ bez zaznamenaných zmien.</span></div>
          )}
        </>
      )}
    </main>
  );
}
