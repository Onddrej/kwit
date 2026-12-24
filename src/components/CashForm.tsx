"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ask } from "@/lib/ask";
import { DatePicker } from "./DatePicker";
import { HistoryRow } from "./History";
import { Icon } from "./icons";
import { LogoMark } from "./Logo";
import { Select } from "./Select";
import { Header } from "./ui";
import "./addflow.css";
import "./cash.css";
import { CURRENCIES, foreignCurrencies, wallet } from "@/lib/cash";
import { fmt, money, parseCents, today, unit } from "@/lib/format";
import { LIMITS } from "@/lib/limits";
import { rememberGroup } from "@/lib/recentGroups";
import { deleteTransaction, saveTransaction, updateTransaction, useData, useSyncStatus } from "@/lib/store";
import type { Group, HistoryEvent, Transaction } from "@/lib/types";

/** Kurz na zobrazenie: 0,0933 */
export const fmtRate = (r: number) => r.toFixed(4).replace(".", ",");

/**
 * Výber hotovosti v cudzej mene (bankomat alebo zmenáreň). Kurz = suma z účtu ÷ hotovosť v ruke, poplatok je v ňom.
 * Ukladá sa ako transakcia typu `withdrawal`, ktorá nemení zostatky.
 */
export function CashForm({ group, tx, events = [] }: { group: Group; tx?: Transaction; events?: HistoryEvent[] }) {
  const router = useRouter();
  const back = `/groups/${group.id}`;
  const members = group.members;
  const data = useData();
  const txs = (data?.transactions ?? []).filter((t) => t.groupId === group.id);
  const { offline } = useSyncStatus();
  const needsOnline = !!tx && !tx.pending && !!group.token;

  const [used] = useState(() => foreignCurrencies(group, txs));
  const [who, setWho] = useState(tx?.payers[0]?.memberId ?? group.meId ?? members[0]?.id ?? "");
  const [date, setDate] = useState(tx?.date ?? today());
  const [cur, setCur] = useState(tx?.originalCurrency ?? used[0] ?? CURRENCIES.find((c) => c !== group.currency) ?? "USD");
  const [cashStr, setCashStr] = useState(tx?.originalAmount ? fmt(tx.originalAmount) : "");
  const [hasFee, setHasFee] = useState(!!tx?.payers[0]?.fee);
  const [feeStr, setFeeStr] = useState(tx?.payers[0]?.fee ? fmt(tx.payers[0].fee) : "");
  const [baseStr, setBaseStr] = useState(tx ? fmt(tx.amount) : "");
  const [note, setNote] = useState(tx?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [error, setError] = useState("");
  const savedRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => rememberGroup(group.id), [group.id]);

  const cash = parseCents(cashStr);
  const fee = hasFee ? parseCents(feeStr) : 0;
  const base = parseCents(baseStr);
  const ok = !!cash && !!base && fee !== null;
  const rate = ok ? base! / cash! : 0;
  const bankRate = ok ? base! / (cash! + fee!) : 0;
  // hotovosť člena bez tohto výberu (pri úprave sa pôvodná verzia nezapočíta)
  const beforeLeft = wallet(txs.filter((t) => t.id !== tx?.id), who, cur).left;
  const name = members.find((m) => m.id === who)?.name ?? "";
  const gu = unit(group.currency);

  let problem = "";
  if (cashStr && cash === null) problem = "Hotovosť nie je platná suma.";
  else if (hasFee && feeStr && fee === null) problem = "Poplatok nie je platná suma.";
  else if (baseStr && base === null) problem = "Suma z účtu nie je platná suma.";
  else if (!cash) problem = "Zadaj, koľko hotovosti si dostal.";
  else if (!base) problem = `Zadaj, koľko ti odišlo z účtu v ${gu}.`;
  else if (base > LIMITS.maxAmount || cash > LIMITS.maxTyped) problem = "Suma je príliš veľká.";
  else if (!who) problem = "Vyber, kto vyberal.";

  const finish = (waiting: boolean) => {
    setSavedOffline(waiting);
    setSaved(true);
    timer.current = setTimeout(() => router.replace(back), waiting ? 2600 : 900);
  };

  const save = () => {
    if (problem || savedRef.current) return;
    savedRef.current = true;
    const amount = base!;
    const input = {
      groupId: group.id,
      type: "withdrawal" as const,
      title: "Výber hotovosti",
      note: note.trim() || undefined,
      date,
      amount,
      originalAmount: cash!,
      originalCurrency: cur,
      // server ukladá kurz na 8 desatinných miest
      exchangeRate: Math.round((amount / cash!) * 1e8) / 1e8,
      payers: [{ memberId: who, amount, ...(fee ? { fee } : {}) }],
      splitMode: "exact" as const,
      shares: [{ memberId: who, value: amount }],
    };
    if (!tx) {
      saveTransaction(input);
      finish(offline && !!group.token);
      return;
    }
    setError("");
    setBusy(true);
    updateTransaction(tx.id, input).then(
      () => finish(!!tx.pending && offline),
      (e) => {
        savedRef.current = false;
        setBusy(false);
        setError(e instanceof Error ? e.message : "Zmenu sa nepodarilo uložiť.");
      },
    );
  };

  const remove = async () => {
    if (!tx || busy || !(await ask({ title: "Zmazať výber hotovosti?", text: "Výdavky, ktoré sa z neho platili, si kurz ponechajú.", yes: "Zmazať", danger: true }))) return;
    setError("");
    setBusy(true);
    deleteTransaction(tx.id).then(
      () => router.replace(back),
      (e) => {
        setBusy(false);
        setError(e instanceof Error ? e.message : "Výber sa nepodarilo zmazať.");
      },
    );
  };

  return (
    <main className="screen form">
      {saved && (
        <div className="saved-overlay" role="status">
          <LogoMark anim="split" tone="green" size={96} />
          <span>{savedOffline ? "Uložené len v tomto telefóne" : "Uložené"}</span>
          {savedOffline && <small className="mu" style={{ fontWeight: 500, maxWidth: 280, textAlign: "center" }}>Si offline. Ostatní ho uvidia, až keď appku otvoríš s internetom.</small>}
        </div>
      )}
      <Header
        left={<button className="icon-btn" onClick={() => router.back()} aria-label="Zavrieť"><Icon name="close" /></button>}
        title={tx ? "Upraviť výber hotovosti" : "Výber hotovosti"}
        right={tx ? <button className="icon-btn" style={{ color: "var(--neg)" }} aria-label="Zmazať" disabled={busy} onClick={remove}><Icon name="trash" /></button> : undefined}
      />

      {offline && !!group.token && (
        <div className={`banner ${needsOnline ? "warn" : "info"}`} role="status" style={{ marginBottom: 10 }}>
          <Icon name="alert" size={16} />
          <span>{needsOnline ? "Si offline. Úprava a zmazanie sa dajú uložiť len s pripojením." : "Si offline. Uloží sa to do tohto telefónu a odošle sa, keď appku otvoríš s internetom."}</span>
        </div>
      )}

      <div className="txgrid">
        <div className="cash-stack">
          <div className="fld-row">
            <div>
              <span className="f-lab" id="cw-who-lab">Kto vyberal</span>
              <div className="f-box"><Select variant="field" ariaLabel="Kto vyberal" value={who} onChange={setWho} options={members.map((m) => ({ value: m.id, label: m.name }))} /></div>
            </div>
            <div>
              <label className="f-lab" htmlFor="cw-date">Dátum</label>
              <div className="f-box"><DatePicker id="cw-date" value={date} onChange={setDate} /></div>
            </div>
          </div>
          <div className="fld-row">
            <div>
              <span className="f-lab">Mena hotovosti</span>
              <div className="f-box">
                <Select variant="field" ariaLabel="Mena hotovosti" value={cur} onChange={setCur}
                  options={[...used, ...CURRENCIES.filter((c) => c !== group.currency && !used.includes(c))].map((c) => ({ value: c, label: c }))} />
              </div>
            </div>
            <div>
              <label className="f-lab" htmlFor="cw-note">Poznámka</label>
              <div className="f-box"><input id="cw-note" value={note} maxLength={LIMITS.note} onChange={(e) => setNote(e.target.value)} placeholder="napr. bankomat pri pláži" autoComplete="off" /></div>
            </div>
          </div>

          <div>
            <label className="f-lab" htmlFor="cw-cash">Dostal som v hotovosti</label>
            <div className="f-box"><input id="cw-cash" inputMode="decimal" value={cashStr} onChange={(e) => setCashStr(e.target.value)} placeholder="0,00" autoComplete="off" /><span className="cash-unit">{unit(cur)}</span></div>
          </div>
          <button type="button" className="cash-toggle" role="switch" aria-checked={hasFee} onClick={() => setHasFee((v) => !v)}>
            <span className={`cash-sw${hasFee ? " on" : ""}`} aria-hidden="true" />Bankomat si zobral poplatok
          </button>
          {hasFee && (
            <div>
              <label className="f-lab" htmlFor="cw-fee">Poplatok bankomatu</label>
              <div className="f-box"><input id="cw-fee" inputMode="decimal" value={feeStr} onChange={(e) => setFeeStr(e.target.value)} placeholder="0,00" autoComplete="off" /><span className="cash-unit">{unit(cur)}</span></div>
            </div>
          )}
          <div>
            <label className="f-lab" htmlFor="cw-base">Z účtu mi odišlo</label>
            <div className="f-box"><input id="cw-base" inputMode="decimal" value={baseStr} onChange={(e) => setBaseStr(e.target.value)} placeholder="0,00" autoComplete="off" /><span className="cash-unit">{gu}</span></div>
          </div>
        </div>

        <div className="cash-stack">
          <div>
            <span className="f-lab">Kurz pre výdavky z tejto hotovosti</span>
            <div className="cash-res" aria-live="polite">
              {ok ? (
                <>
                  <div className="rate">1 {unit(cur)} = {fmtRate(rate)} {gu}</div>
                  {fee ? (
                    <>
                      <div className="cash-kv"><span>Kurz banky bez poplatku</span><b>{fmtRate(bankRate)} {gu}</b></div>
                      <div className="cash-kv"><span>Poplatok {money(fee, cur)}</span><b>{money(Math.round((base! * fee) / (cash! + fee)), group.currency)}</b></div>
                    </>
                  ) : (
                    <div className="cash-kv"><span>Bez poplatku</span><b>kurz banky</b></div>
                  )}
                  <div className="cash-kv"><span>Hotovosť {name} po výbere</span><b>{money(beforeLeft + cash!, cur)}</b></div>
                </>
              ) : (
                <span className="small" style={{ color: "var(--ac-dk)" }}>Vyplň hotovosť aj sumu z účtu.</span>
              )}
            </div>
          </div>
          <p className="mu small" style={{ margin: "0 4px" }}>
            Poplatok je už v kurze, preto ho netreba zapisovať ako výdavok. Výber nemení zostatky v skupine. Pri výdavku v {unit(cur)} potom vyber „Platené z: hotovosť {name}“.
          </p>
          {problem && (cashStr || baseStr) && <div className="banner warn"><Icon name="alert" size={16} /> {problem}</div>}
        </div>
      </div>

      {error && <div className="banner warn" role="alert" style={{ marginTop: 10 }}><Icon name="alert" size={16} /> {error}</div>}
      <button className="btn block lg" style={{ marginTop: 14 }} disabled={!!problem || saved || busy} onClick={save}>
        {busy ? "Ukladám…" : tx ? "Uložiť zmeny" : "Uložiť výber"}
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
