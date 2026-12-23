"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DatePicker } from "./DatePicker";
import { Icon } from "./icons";
import { Select } from "./Select";
import { LogoMark } from "./Logo";
import { applyKey, Keypad } from "./Keypad";
import { HistoryRow } from "./History";
import { PayerPicker, SplitPicker } from "./TxPickers";
import { Avatar, Header } from "./ui";
import "./addflow.css";
import "./cash.css";
import { fmtRate } from "./CashForm";
import { evaluate, hasOperator, memberAmount } from "@/lib/calc";
import { CategoryEditor } from "./CategoryEditor";
import { CategoryIcon } from "./CategoryIcon";
import { categoryOf, groupCategories, OTHER, pickableCategories } from "@/lib/categories";
import { memberColor } from "@/lib/colors";
import { LIMITS } from "@/lib/limits";
import { rememberGroup } from "@/lib/recentGroups";
import { fmt, money, parseCents, today, unit } from "@/lib/format";
import { allocate, commonBreakdown, computeSplit, exactToBase, exactWithCommon, inputPayers, inputShares, payersToBase, type SharedItem } from "@/lib/split";
import { deleteTransaction, saveTransaction, updateTransaction, useData, useSyncStatus } from "@/lib/store";
import { cashRate, CURRENCIES, roundRate, wallets } from "@/lib/cash";
import { sameContent } from "@/lib/sync";
import { type CategoryId, type Group, type HistoryEvent, type Share, type SplitMode, type Transaction } from "@/lib/types";

/** Meny, v ktorých sa dá zadať suma; základná mena skupiny je vždy prvá a ostatné sa na ňu prepočítajú kurzom. */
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


const toInput = (mode: SplitMode, v: number) =>
  mode === "exact" ? fmt(v) : mode === "percent" ? String(v / 100).replace(".", ",") : String(v).replace(".", ",");

const coarseSub = (cb: () => void) => {
  const m = window.matchMedia("(pointer: coarse)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** True na dotykových zariadeniach: tam sa suma píše číselníkom v appke, nie systémovou klávesnicou. */
const useCoarse = () => useSyncExternalStore(coarseSub, () => window.matchMedia("(pointer: coarse)").matches, () => false);

const KEYMAP: Record<string, string> = { ".": ",", "*": "×", x: "×", X: "×", "/": "÷", "-": "−" };
/** Prevedie písaný alebo vložený text na výraz kalkulačky (rovnaké pravidlá ako číselník). */
/** Veľkosť písma sumy: dlhší výraz sa zmenší, aby sa zmestil na šírku obrazovky. */
const amountFontSize = (len: number) => (len <= 8 ? 42 : len <= 12 ? 34 : len <= 18 ? 27 : len <= 28 ? 21 : 17);

const normalizeExpr = (text: string) => [...text].reduce((e, ch) => (/^[0-9,+−×÷]$/.test(KEYMAP[ch] ?? ch) ? applyKey(e, KEYMAP[ch] ?? ch) : e), "");

/** Jedna obrazovka na pridanie aj úpravu výdavku alebo prevodu (podľa návrhu Mint Fresh). */
export function TxForm({ group, tx, events = [], initialType = "expense", onReload }: { group: Group; tx?: Transaction; events?: HistoryEvent[]; initialType?: "expense" | "transfer"; onReload?: () => void }) {
  const router = useRouter();
  const back = `/groups/${group.id}`;
  const members = group.members;
  const defaultPayer = group.meId ?? members[0]?.id ?? "";
  // verzia transakcie, z ktorej formulár vychádza: ak ju medzitým niekto zmení, upozorníme pred prepísaním
  const [base] = useState(tx);
  const savedRef = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);

  const [type, setType] = useState<"expense" | "transfer">(() => (tx?.type === "transfer" ? "transfer" : tx ? "expense" : initialType));
  const [title, setTitle] = useState(tx && tx.type === "expense" ? tx.title : "");
  const [note, setNote] = useState(tx?.note ?? "");
  const [date, setDate] = useState(tx?.date ?? today());
  const [saved, setSaved] = useState(false);
  // úprava a zmazanie čakajú na potvrdenie servera (idú len s pripojením)
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [savedOffline, setSavedOffline] = useState(false);
  const { offline } = useSyncStatus();
  // existujúcu transakciu možno meniť len online; nový výdavok a vlastný ešte neodoslaný aj offline
  const needsOnline = !!tx && !tx.pending && !!group.token;
  const cats = groupCategories(group);
  const [category, setCategory] = useState<CategoryId>(() => (tx ? categoryOf(tx, cats) : OTHER));
  // novú kategóriu priamo z formulára pridáva len správca (lokálnu ukážku môže ktokoľvek)
  const canEditCats = (!!group.isOwner || !group.token) && !group.archived && cats.length < LIMITS.categories;
  const [newCat, setNewCat] = useState(false);
  const [expr, setExpr] = useState(tx ? fmt(tx.originalAmount ?? tx.amount) : "");
  // mena zadania: základná mena skupiny alebo cudzia (prepočíta sa kurzom na základnú)
  const [cur, setCur] = useState(tx?.originalCurrency ?? group.currency);
  const [rate, setRate] = useState(tx?.exchangeRate ? String(tx.exchangeRate).replace(".", ",") : "");
  const [rateNote, setRateNote] = useState("");
  const rateReq = useRef(0);
  const foreign = cur !== group.currency;
  // výdavok v cudzej mene zaplatený z hotovosti tohto člena (z jeho výberov): kurz sa vezme z výberov
  const [cashFrom, setCashFrom] = useState<string | null>(() => tx?.payers.find((p) => p.cash)?.memberId ?? null);
  const data = useData();
  const groupTxs = (data?.transactions ?? []).filter((t) => t.groupId === group.id);
  // celý formulár (delenie, platitelia, hlásenia) je v mene zadania; na menu skupiny sa prepočíta až pri uložení
  const u = unit(cur);
  const coarse = useCoarse();
  const amountRef = useRef<HTMLInputElement>(null);
  // pri dlhom výraze ostáva viditeľný jeho koniec (naposledy zadané)
  useEffect(() => {
    const el = amountRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [expr]);

  useEffect(() => rememberGroup(group.id), [group.id]);
  useEffect(() => {
    // na počítači je pole sumy hneď aktívne, na dotyku sa nechá číselník v appke
    if (!window.matchMedia("(pointer: coarse)").matches) amountRef.current?.focus();
  }, []);

  /** Načíta trhový kurz meny `c` (pri platbe kartou alebo bez výberov hotovosti). */
  const loadMarket = (c: string) => {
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

  const changeCur = (c: string) => {
    setCur(c);
    // kto platí a má v tejto mene vybratú hotovosť, platí predvolene z nej
    const own = payerIds.length === 1 && c !== group.currency ? wallets(group, groupTxs, c, tx?.id).find((w) => w.memberId === payerIds[0]) : undefined;
    setCashFrom(own ? own.memberId : null);
    if (own) {
      rateReq.current++;
      setRateNote("");
    } else loadMarket(c);
  };

  /** Voľba „Platené z“: hotovosť člena (nastaví aj platiteľa) alebo karta s trhovým kurzom. */
  const pickSource = (memberId: string | null) => {
    if (memberId === cashFrom) return;
    setCashFrom(memberId);
    if (memberId) {
      rateReq.current++;
      setRateNote("");
      setPayerIds([memberId]);
      setPayerAmounts({});
    } else loadMarket(cur);
  };

  // platitelia výdavku
  const [payerIds, setPayerIds] = useState<string[]>(tx?.type === "expense" ? tx.payers.map((p) => p.memberId) : [defaultPayer]);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(
    tx?.type === "expense" ? Object.fromEntries(inputPayers(tx).map((p) => [p.memberId, fmt(p.amount)])) : {},
  );
  // delenie
  const [mode, setMode] = useState<SplitMode>(tx?.type === "expense" ? tx.splitMode : "equal");
  const [on, setOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(members.map((m) => [m.id, tx?.type === "expense" ? (tx.shares.find((s) => s.memberId === m.id)?.value ?? 0) > 0 : true])),
  );
  // pri delení so spoločnou časťou sa do políčok vrátia vlastné sumy (own), nie konečné
  const [values, setValues] = useState<Record<string, string>>(() =>
    tx?.type === "expense" && tx.splitMode !== "equal" ? Object.fromEntries(inputShares(tx).map((s) => [s.memberId, toInput(tx.splitMode, s.own ?? s.value)])) : {},
  );
  // spoločná časť pri delení presnými sumami: zvyšok do celkovej sumy (poplatok za stôl, tringelt) sa delí rovnomerne
  const [savedCommon] = useState(() => (tx?.type === "expense" && tx.splitMode === "exact" ? commonBreakdown(inputShares(tx)) : null));
  const [commonOn, setCommonOn] = useState(savedCommon !== null);
  // kto sa delí o spoločnú časť; null = tí, čo majú vlastnú sumu
  const [commonIds, setCommonIds] = useState<string[] | null>(savedCommon?.commonIds ?? null);
  // spoločné položky (voda pre štyroch): suma sa delí medzi vybraných a odráta sa zo zvyšku
  const [items, setItems] = useState<SharedItem[]>(savedCommon?.items ?? []);
  // prevod
  const [from, setFrom] = useState(tx?.type === "transfer" ? tx.payers[0]?.memberId : defaultPayer);
  const [to, setTo] = useState(tx?.type === "transfer" ? tx.shares[0]?.memberId : members.find((m) => m.id !== defaultPayer)?.id ?? "");

  // odchod z rozpracovaného formulára: ak sa niečo zmenilo oproti úvodnému stavu, najprv sa opýtame
  const snapshot = JSON.stringify([type, title, note, date, category, expr, cur, rate, cashFrom, payerIds, payerAmounts, mode, on, values, commonOn, commonIds, items, from, to]);
  const [initialSnap] = useState(snapshot);
  const dirty = snapshot !== initialSnap && !saved;
  const [askLeave, setAskLeave] = useState(false);
  // guard = v histórii je navyše zarážka, vďaka ktorej systémové „späť“ nezavrie formulár hneď
  const guard = useRef(false);
  const leaving = useRef(false);
  const dirtyRef = useRef(dirty);
  const askRef = useRef(askLeave);
  useEffect(() => {
    dirtyRef.current = dirty;
    askRef.current = askLeave;
  });

  /** Odstráni zarážku z histórie a potom zavolá `then` (po dokončení návratu). */
  const dropGuard = (then: () => void) => {
    if (!guard.current) return then();
    guard.current = false;
    leaving.current = true;
    window.addEventListener("popstate", then, { once: true });
    window.history.go(-1);
  };
  const leave = () => {
    leaving.current = true;
    setAskLeave(false);
    if (guard.current) window.history.go(-2);
    else router.back();
  };
  const requestLeave = () => (dirtyRef.current ? setAskLeave(true) : leave());
  const leaveRef = useRef(requestLeave);
  useEffect(() => {
    leaveRef.current = requestLeave;
  });

  useEffect(() => {
    if (dirty && !guard.current) {
      window.history.pushState(null, "", window.location.href);
      guard.current = true;
    }
  }, [dirty]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".pop")) return;
      if (askRef.current) setAskLeave(false);
      else leaveRef.current();
    };
    const onPop = () => {
      if (leaving.current || !guard.current) return;
      if (dirtyRef.current) {
        // „späť“ sme zachytili: zarážku vrátime a opýtame sa
        window.history.pushState(null, "", window.location.href);
        setAskLeave(true);
      } else {
        guard.current = false;
        leaving.current = true;
        router.back();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current && !leaving.current) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [router]);

  const typed = evaluate(expr) ?? 0;
  // hotovosti v mene výdavku (bez tohto výdavku, ak sa upravuje)
  const holders = foreign && type === "expense" ? wallets(group, groupTxs, cur, tx?.id) : [];
  const cashW = holders.find((w) => w.memberId === cashFrom);
  const autoRate = cashW ? cashRate(cashW, typed) : null;
  const autoStr = autoRate ? String(roundRate(autoRate)).replace(".", ",") : "";
  // pri hotovosti kurz počíta appka; pri otvorení uloženého výdavku ostáva jeho kurz, kým sa nezmení suma alebo zdroj
  // (úprava stavu počas vykreslenia podľa zmeneného vstupu, bez efektu)
  const autoKey = `${cashFrom}|${typed}|${cur}|${autoStr}`;
  const [lastAutoKey, setLastAutoKey] = useState(tx ? autoKey : "");
  if (autoKey !== lastAutoKey) {
    setLastAutoKey(autoKey);
    if (autoStr) setRate(autoStr);
  }
  const cashOverdraw = cashW && typed > Math.max(0, cashW.left) ? cashW : null;
  const rateNum = parseFloat(rate.replace(",", ".")) || 0;
  const amount = foreign ? Math.round(typed * rateNum) : typed;
  const exprInvalid = expr !== "" && evaluate(expr) === null;
  // delenie a platitelia sa počítajú zo sumy v mene zadania (typed), nie z prepočtu (amount)

  // presné sumy: v políčku môže byť aj výpočet (12,90+4,50); null = neplatný výpočet
  const exactOwn = members.map((m) => memberAmount(values[m.id] ?? ""));
  const ownCents = exactOwn.map((v) => v ?? 0);
  const inCommon = members.map((m, i) => (commonIds ? commonIds.includes(m.id) : ownCents[i] > 0));
  // sumy sú ešte tak, ako ich appka predvyplnila (rovným dielom zo zvyšku po spoločných položkách)
  const evenFill = (total: number) => allocate(total, members.map(() => 1)).map((c) => fmt(c));
  const itemsSum = (list: SharedItem[]) => list.reduce((a, it) => a + it.amount, 0);
  const prefilled = mode === "exact" && typed > 0 && !commonOn && evenFill(typed - itemsSum(items)).every((v, i) => (values[members[i].id] ?? "") === v);
  /** Zmena spoločných položiek; ak sú sumy ešte predvyplnené, zvyšok po položkách sa znova rozdelí rovným dielom. */
  const changeItems = (next: SharedItem[]) => {
    setItems(next);
    if (prefilled) setValues(Object.fromEntries(evenFill(typed - itemsSum(next)).map((v, i) => [members[i].id, v])));
  };
  const withCommon = mode === "exact" && (commonOn || items.length) ? exactWithCommon(typed, members.map((m) => m.id), ownCents, inCommon, items, commonOn) : null;

  const shares: Share[] = withCommon?.shares ?? members.map((m, i) => {
    const raw = values[m.id] ?? "";
    let value = 0;
    if (mode === "equal") value = on[m.id] ? 1 : 0;
    else if (mode === "exact") value = ownCents[i];
    else if (mode === "percent") value = Math.round((parseFloat(raw.replace(",", ".")) || 0) * 100);
    else value = Math.max(0, parseFloat(raw.replace(",", ".")) || 0);
    return { memberId: m.id, value };
  });
  const split = computeSplit(typed, mode, shares);
  const badMember = mode === "exact" ? members.find((_, i) => exactOwn[i] === null) : undefined;

  const multiPayer = payerIds.length > 1;
  const payers = multiPayer
    ? payerIds.map((id) => ({ memberId: id, amount: parseCents(payerAmounts[id] ?? "") ?? 0 }))
    : payerIds.map((id) => ({ memberId: id, amount: typed }));
  const payersDiff = payers.reduce((a, p) => a + p.amount, 0) - typed;

  let problem = "";
  if (exprInvalid) problem = "Suma nie je platný výpočet.";
  else if (foreign && typed > 0 && rateNum <= 0) problem = "Zadaj kurz.";
  else if (amount <= 0) problem = "Zadaj sumu.";
  else if (amount > LIMITS.maxAmount || typed > LIMITS.maxTyped) problem = "Suma je príliš veľká.";
  else if (type === "expense") {
    if (!title.trim()) problem = "Zadaj názov výdavku.";
    else if (!payerIds.length) problem = "Vyber, kto platil.";
    else if (multiPayer && payersDiff !== 0) problem = payersDiff < 0 ? `Platiteľom chýba ešte ${money(-payersDiff, cur)}.` : `Platitelia majú o ${money(payersDiff, cur)} viac.`;
    else if (badMember) problem = `${badMember.name}: suma nie je platný výpočet.`;
    else if (mode === "exact" && items.some((it) => !it.memberIds.length)) problem = "Vyber, medzi koho sa delí spoločná položka.";
    else if (withCommon && withCommon.common > 0 && !inCommon.some(Boolean)) problem = "Vyber, medzi koho sa delí spoločná časť.";
    else if (!split.valid) {
      if (mode === "percent") {
        const pct = shares.reduce((a, s) => a + s.value, 0) / 100;
        problem = `Percentá dávajú ${String(pct).replace(".", ",")} % namiesto 100 %.`;
      } else if (split.diff < 0) problem = `Chýba ešte ${fmt(-split.diff)} ${u}. Súčet je ${fmt(typed + split.diff)} ${u} z ${fmt(typed)} ${u}.`;
      else if (split.diff > 0) problem = `O ${fmt(split.diff)} ${u} viac. Súčet je ${fmt(typed + split.diff)} ${u} z ${fmt(typed)} ${u}.`;
      else problem = "Vyber, medzi koho sa výdavok delí.";
    }
  } else if (!from || !to || from === to) problem = "Vyber dvoch rôznych členov.";

  const changedElsewhere = !!tx && !!base && !saved && !busy && !sameContent(tx, base);
  const changedBy = changedElsewhere ? members.find((m) => m.id === tx?.updatedBy)?.name : undefined;

  const save = () => {
    // savedRef: druhý Enter alebo dvojklik počas animácie „Uložené“ nesmie uložiť výdavok ešte raz
    if (problem || savedRef.current) return;
    if (changedElsewhere && !confirm(`Túto transakciu medzitým upravil(a) ${changedBy ?? "niekto iný"}. Ak ju uložíš, jeho/jej zmeny sa prepíšu. Uložiť aj tak?`)) return;
    savedRef.current = true;
    const common = {
      groupId: group.id, note: note.trim() || undefined, date, amount,
      originalAmount: foreign ? typed : undefined, originalCurrency: foreign ? cur : undefined, exchangeRate: foreign ? rateNum : undefined,
    };
    const name = (id: string) => members.find((m) => m.id === id)?.name ?? "?";
    // sumy zadané v cudzej mene sa prepočítajú na menu skupiny tak, aby súčty presne sedeli s prepočítanou sumou
    const savedPayers = !foreign ? payers : multiPayer ? payersToBase(amount, payers) : payers.map((p) => ({ ...p, amount, ...(cashW && p.memberId === cashFrom ? { cash: true } : {}) }));
    const savedShares = foreign && mode === "exact" ? exactToBase(amount, shares) : shares;
    const data = type === "expense"
      ? { ...common, type, category, title: title.trim(), payers: savedPayers, splitMode: mode, shares: savedShares }
      : {
          ...common, type, category: tx?.category === "settlement" ? ("settlement" as const) : undefined, title: `${name(from)} → ${name(to)}`,
          payers: [{ memberId: from, amount }], splitMode: "exact" as const, shares: [{ memberId: to, value: amount }],
        };
    const done = (waiting: boolean) => {
      setSavedOffline(waiting);
      setSaved(true);
      dropGuard(() => {});
      // správa o uložení len do telefónu ostane dlhšie, aby si ju človek stihol prečítať
      leaveTimer.current = setTimeout(() => router.replace(back), waiting ? 2600 : 900);
    };
    if (!tx) {
      saveTransaction(data);
      done(offline && !!group.token);
      return;
    }
    setSaveError("");
    setBusy(true);
    updateTransaction(tx.id, data).then(
      () => done(!!tx.pending && offline),
      (e) => {
        savedRef.current = false;
        setBusy(false);
        setSaveError(e instanceof Error ? e.message : "Zmenu sa nepodarilo uložiť.");
      },
    );
  };

  const remove = () => {
    if (!tx || busy || !confirm("Naozaj zmazať túto transakciu?")) return;
    setSaveError("");
    setBusy(true);
    deleteTransaction(tx.id).then(
      () => dropGuard(() => router.replace(back)),
      (e) => {
        setBusy(false);
        setSaveError(e instanceof Error ? e.message : "Transakciu sa nepodarilo zmazať.");
      },
    );
  };

  /** Pri prepnutí módu predvyplní hodnoty tak, aby delenie hneď sedelo (rovnaké diely). */
  const changeMode = (k: SplitMode) => {
    setMode(k);
    setCommonOn(false);
    setCommonIds(null);
    setItems([]);
    if (k === "equal") return;
    const ones = members.map(() => 1);
    const eq = allocate(typed, ones);
    const pct = allocate(10000, ones);
    setValues(Object.fromEntries(members.map((m, i) => [m.id, k === "exact" ? (typed ? fmt(eq[i]) : "") : k === "percent" ? toInput("percent", pct[i]) : "1"])));
  };

  /** Pridá alebo odoberie platiteľa; pri viacerých platiteľoch im sumu predvyplní rovným dielom. */
  const togglePayer = (id: string) => {
    const next = payerIds.includes(id) ? payerIds.filter((x) => x !== id) : [...payerIds, id];
    if (!next.length) return;
    setPayerIds(next);
    if (cashFrom && next.length > 1) pickSource(null);
    const parts = allocate(typed, next.map(() => 1));
    setPayerAmounts(Object.fromEntries(next.map((pid, i) => [pid, typed ? fmt(parts[i]) : ""])));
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
        left={<button className="icon-btn" onClick={requestLeave} aria-label="Zavrieť"><Icon name="close" /></button>}
        title={tx ? (type === "expense" ? "Upraviť výdavok" : "Upraviť prevod") : type === "expense" ? "Nový výdavok" : "Nový prevod"}
        right={
          tx ? (
            <button className="icon-btn" style={{ color: "var(--neg)" }} aria-label="Zmazať" disabled={busy} onClick={remove}>
              <Icon name="trash" />
            </button>
          ) : undefined
        }
      />

      {offline && !!group.token && (
        <div className={`banner ${needsOnline ? "warn" : "info"}`} role="status" style={{ marginBottom: 10 }}>
          <Icon name="alert" size={16} />
          <span>
            {needsOnline
              ? "Si offline. Úprava a zmazanie sa dajú uložiť len s pripojením, aby sa neprepísali zmeny ostatných."
              : "Si offline. Uloží sa to do tohto telefónu a odošle sa, keď appku otvoríš s internetom."}
          </span>
        </div>
      )}
      {changedElsewhere && (
        <div className="banner warn" role="alert" style={{ marginBottom: 10, flexWrap: "wrap" }}>
          <Icon name="alert" size={16} />
          <span style={{ flex: 1, minWidth: 180 }}>Túto transakciu medzitým upravil(a) {changedBy ?? "niekto iný"}. Uložením prepíšeš jeho/jej zmeny.</span>
          {onReload && <button type="button" className="btn sm soft" onClick={onReload}>Načítať novú verziu</button>}
        </div>
      )}

      <div className="seg">
        <button className={type === "expense" ? "on" : ""} onClick={() => setType("expense")}>Výdavok</button>
        <button className={type === "transfer" ? "on" : ""} onClick={() => setType("transfer")}>Prevod</button>
      </div>

      <div className="txgrid">
        <div className="txcol">
          {type === "expense" && (
            <div className="tf-title">
              <label className="f-lab" htmlFor="tx-title">Názov</label>
              <div className="f-box">
                <input id="tx-title" value={title} maxLength={LIMITS.title} onChange={(e) => setTitle(e.target.value)} placeholder="napr. Večera v koliba" autoComplete="off" />
              </div>
            </div>
          )}

          <div className="fld-row tf-datenote">
            <div>
              <label className="f-lab" htmlFor="tx-date">Dátum</label>
              <div className="f-box"><DatePicker id="tx-date" value={date} onChange={setDate} align="left" /></div>
            </div>
            <div>
              <label className="f-lab" htmlFor="tx-note">Poznámka</label>
              <div className="f-box">
                <input id="tx-note" value={note} maxLength={LIMITS.note} onChange={(e) => setNote(e.target.value)} placeholder="napr. bez alkoholu" autoComplete="off" />
              </div>
            </div>
          </div>

          {type === "expense" && (
            <div className="tf-cat">
              <span className="f-lab" id="tx-cat-lab">Kategória</span>
              <div className="catrow" role="group" aria-labelledby="tx-cat-lab">
                {pickableCategories(cats, category).map((c) => {
                  const on = category === c.id;
                  return (
                    <button key={c.id} type="button" className="catchip" aria-pressed={on} style={on ? { background: c.color, borderColor: c.color } : undefined} onClick={() => setCategory(c.id)}>
                      <span style={on ? { display: "inline-flex" } : { color: c.color, display: "inline-flex" }}><CategoryIcon name={c.icon} size={16} /></span>
                      {c.label}
                    </button>
                  );
                })}
                {canEditCats && (
                  <button type="button" className="catchip add" onClick={() => setNewCat(true)} title={offline ? "Novú kategóriu možno pridať len s pripojením" : undefined}>
                    <Icon name="plus" size={16} />Nová
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="amtcard tf-amt">
            <div className="amtrow">
              <input
                ref={amountRef}
                className={`amtin ${exprInvalid ? "bad" : ""}`}
                style={{ width: `${Math.max(expr.length, 1) + 0.4}ch`, fontSize: amountFontSize(expr.length) }}
                value={expr}
                inputMode={coarse ? "none" : "decimal"}
                autoComplete="off"
                aria-label="Suma"
                placeholder="0"
                enterKeyHint="done"
                onChange={(e) => setExpr(normalizeExpr(e.target.value))}
                onKeyDown={(e) => {
                  if (e.ctrlKey || e.metaKey || e.altKey) return;
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (!problem) save();
                    return;
                  }
                  if (e.key === "Backspace" || e.key === "Delete") {
                    e.preventDefault();
                    setExpr((x) => applyKey(x, "⌫"));
                    return;
                  }
                  if (e.key.length !== 1) return;
                  e.preventDefault();
                  const k = KEYMAP[e.key] ?? e.key;
                  if (/^[0-9,+−×÷]$/.test(k)) setExpr((x) => applyKey(x, k));
                }}
              />
              <Select
                variant="inline"
                ariaLabel="Mena sumy"
                value={cur}
                onChange={changeCur}
                options={[group.currency, ...CURRENCIES.filter((c) => c !== group.currency)].map((c) => ({ value: c, label: unit(c) }))}
              />
            </div>
            <div className="amtsub tn" aria-live="polite">
              {exprInvalid
                ? "Skontroluj výpočet"
                : [hasOperator(expr) ? `= ${money(typed, cur)}` : "", foreign && rateNum > 0 ? `≈ ${money(amount, group.currency)}` : ""].filter(Boolean).join("   ")}
            </div>
          </div>

          {foreign && (
            <div className="card tf-fx">
              {holders.length > 0 && (
                <div className="cash-src" role="radiogroup" aria-label="Platené z">
                  <span className="f-lab" style={{ margin: "0 2px 2px" }}>Platené z</span>
                  {holders.map((w) => {
                    const n = members.find((m) => m.id === w.memberId)?.name ?? "?";
                    const r = cashRate(w, typed);
                    return (
                      <button key={w.memberId} type="button" role="radio" aria-checked={cashFrom === w.memberId} className="cash-opt" onClick={() => pickSource(w.memberId)}>
                        <span className="cash-radio" aria-hidden="true" />
                        <Avatar small name={n} color={memberColor(group, w.memberId)} />
                        <span className="grow"><b>Hotovosť · {n}</b><small className={w.left < 0 ? "neg" : undefined}>zostáva {money(w.left, cur)}</small></span>
                        {r && <span className="rt">{fmtRate(r)} {unit(group.currency)}</span>}
                      </button>
                    );
                  })}
                  <button type="button" role="radio" aria-checked={!cashW} className="cash-opt" onClick={() => pickSource(null)}>
                    <span className="cash-radio" aria-hidden="true" />
                    <span className="cash-ic"><Icon name="card" size={18} /></span>
                    <span className="grow"><b>Karta alebo iný kurz</b><small>kurz z internetu, dá sa upraviť</small></span>
                  </button>
                </div>
              )}
              <div className="field">
                <label htmlFor="tx-rate">Kurz 1 {cur} =</label>
                <input id="tx-rate" inputMode="decimal" value={rate} readOnly={!!cashW} onChange={(e) => setRate(e.target.value)} placeholder="0,0000" />
                <span className="mu">{group.currency}</span>
              </div>
              {cashW ? (
                <div className="mu small" style={{ padding: "0 14px 8px" }}>Kurz z výberov hotovosti vrátane poplatkov. Iný kurz zadáš cez „Karta alebo iný kurz“.</div>
              ) : (
                rateNote && <div className="mu small" style={{ padding: "0 14px 8px" }}>{rateNote}</div>
              )}
              {cashOverdraw && (
                <div className="banner warn" style={{ margin: "0 10px 10px" }}>
                  <Icon name="alert" size={16} /> V hotovosti ({members.find((m) => m.id === cashOverdraw.memberId)?.name}) zostáva len {money(Math.max(0, cashOverdraw.left), cur)}. Výdavok sa uloží a zostatok pôjde do mínusu. Chýba zapísaný výber?
                </div>
              )}
            </div>
          )}

          <div className="kp-touch tf-kp"><Keypad onKey={(k) => setExpr((e) => applyKey(e, k))} /></div>
        </div>

        <div className="txcol">
          {type === "expense" ? (
            <>
              <div className="tf-payer">
                <span className="f-lab">Kto platil</span>
                <PayerPicker
                  group={group}
                  selected={payerIds}
                  onSet={(id) => {
                    setPayerIds([id]);
                    setPayerAmounts({});
                    // iný platiteľ platí zo svojej hotovosti, ak ju má; inak kartou
                    if (cashFrom && id !== cashFrom) pickSource(holders.some((w) => w.memberId === id) ? id : null);
                  }}
                  onToggle={togglePayer}
                />
                {multiPayer && (
                  <div className="card list" style={{ marginTop: 8 }}>
                    {payerIds.map((id) => (
                      <div key={id} className="rowi" style={{ padding: "6px 12px", gap: 10 }}>
                        <Avatar small name={members.find((m) => m.id === id)?.name ?? "?"} color={memberColor(group, id)} />
                        <div className="grow">{members.find((m) => m.id === id)?.name} <span className="mu small">zaplatil</span></div>
                        <input className="inp" inputMode="decimal" value={payerAmounts[id] ?? ""} placeholder="0,00" onChange={(e) => setPayerAmounts({ ...payerAmounts, [id]: e.target.value })} aria-label={`Koľko zaplatil ${members.find((m) => m.id === id)?.name}`} />
                        <span className="mu small">{u}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="tf-split">
                <span className="f-lab">Delí sa</span>
                <SplitPicker
                  group={group}
                  currency={cur}
                  mode={mode}
                  onMode={changeMode}
                  on={on}
                  setOn={setOn}
                  values={values}
                  setValues={setValues}
                  amounts={split.amounts}
                  amount={typed}
                  diff={split.diff}
                  shares={shares}
                  exact={{
                    own: exactOwn,
                    remainder: typed - ownCents.reduce((a, b) => a + b, 0) - (withCommon?.itemsTotal ?? 0),
                    commonOn,
                    common: withCommon?.common ?? 0,
                    parts: withCommon?.commonParts ?? members.map(() => 0),
                    items,
                    itemParts: withCommon?.itemParts ?? members.map(() => 0),
                    itemsTotal: withCommon?.itemsTotal ?? 0,
                    prefilled,
                    saveItem: (it) => changeItems(items.some((x) => x.id === it.id) ? items.map((x) => (x.id === it.id ? it : x)) : [...items, it]),
                    removeItem: (id) => changeItems(items.filter((x) => x.id !== id)),
                    inCommon,
                    onCommon: setCommonOn,
                    toggleCommon: (id) => setCommonIds(members.filter((m, i) => (m.id === id ? !inCommon[i] : inCommon[i])).map((m) => m.id)),
                  }}
                />
              </div>
            </>
          ) : (
            <div className="tf-transfer">
              <span className="f-lab">Prevod</span>
              <div className="card" style={{ padding: 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div className="center" style={{ flex: 1 }}>
                  <div className="mu small" style={{ marginBottom: 4 }}>Od</div>
                  <Select variant="chip-on" ariaLabel="Od" value={from} onChange={setFrom} options={members.map((m) => ({ value: m.id, label: m.name }))} />
                </div>
                <button type="button" className="icon-btn mu" onClick={() => { setFrom(to); setTo(from); }} aria-label="Vymeniť odosielateľa a príjemcu" title="Vymeniť odosielateľa a príjemcu"><Icon name="swap" /></button>
                <div className="center" style={{ flex: 1 }}>
                  <div className="mu small" style={{ marginBottom: 4 }}>Komu</div>
                  <Select variant="chip-on" ariaLabel="Komu" value={to} onChange={setTo} options={members.map((m) => ({ value: m.id, label: m.name }))} />
                </div>
              </div>
            </div>
          )}

          <div className="tf-status" aria-live="polite">
            {problem ? (
              amount > 0 && <div className="banner warn"><Icon name="alert" size={16} /> {problem}</div>
            ) : (
              <div className="small pos center" style={{ fontWeight: 600 }}>✓ {type === "expense" ? `Delenie sedí: ${fmt(typed)} ${u} z ${fmt(typed)} ${u}` : "Prevod je pripravený"}</div>
            )}
          </div>
        </div>
      </div>

      {askLeave && (
        <div className="sheet-back" role="dialog" aria-modal="true" aria-label={tx ? "Zahodiť zmeny" : "Zahodiť výdavok"} onClick={() => setAskLeave(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2 className="big" style={{ fontSize: 20 }}>{tx ? "Zahodiť zmeny?" : type === "expense" ? "Zahodiť rozpracovaný výdavok?" : "Zahodiť rozpracovaný prevod?"}</h2>
            <p className="mu small" style={{ marginTop: 4 }}>{tx ? "Zmeny, ktoré si urobil, sa neuložia." : "Čo si vyplnil, sa stratí."}</p>
            <div className="why-btns">
              <button type="button" className="btn" autoFocus onClick={() => setAskLeave(false)}>Pokračovať v úprave</button>
              <button type="button" className="btn red" onClick={leave}>Zahodiť</button>
            </div>
          </div>
        </div>
      )}
      {newCat && <CategoryEditor group={group} onClose={() => setNewCat(false)} onSaved={(id) => setCategory(id)} />}
      {saveError && <div className="banner warn" role="alert" style={{ marginTop: 10 }}><Icon name="alert" size={16} /> {saveError}</div>}
      <button className="btn block lg" style={{ marginTop: 10 }} disabled={!!problem || saved || busy} onClick={save}>
        {busy ? "Ukladám…" : tx ? "Uložiť zmeny" : type === "expense" ? "Uložiť výdavok" : "Uložiť prevod"}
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
