"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { Donut } from "@/components/CategoryViz";
import { underWhite } from "@/lib/colors";
import { euro, pick, type Lang } from "@/lib/landing";
import { TRIP_DAYS, TRIP_EXPENSES, tripTotals, type TripCat } from "@/lib/landingTrip";
import { allocate } from "@/lib/split";
import { Bump, useAutoplay } from "./Motion";
import { Avatar, Bubbles, Check, Ico, Label, Phone, type Initial } from "./parts";

/** Štyri ukážky, ktoré si návštevník môže vyskúšať. Počítajú rovnakou funkciou ako appka. */

type P = { lang: Lang };

/** Prepínač Iba moje / Celá skupina s náhľadom v telefóne. */
export function ViewDemo({ lang, children }: P & { children: ReactNode }) {
  const t = pick(lang);
  const [mine, setMine] = useState(true);
  const { ref, take, live } = useAutoplay<HTMLDivElement>(() => setMine(!mine));
  const options = [
    { on: mine, value: true, icon: "user" as const, name: t("Iba moje", "Just mine"), text: t("Tvoj zostatok, komu máš zaplatiť a výdavky, ktoré sa ťa týkajú, aj s tvojím podielom.", "Your balance, who to pay and the expenses that involve you, with your share.") },
    { on: !mine, value: false, icon: "users" as const, name: t("Celá skupina", "Whole group"), text: t("Zostatky všetkých, návrh vyrovnania a každý výdavok v skupine.", "Everyone’s balances, how to settle up and every expense in the group.") },
  ];
  const paid = (who: string, girl: boolean) => t(`${girl ? "platila" : "platil"} ${who}`, `paid by ${who}`);
  const split = (who: string, girl: boolean, n: number) => t(`${girl ? "platila" : "platil"} ${who} · delené na ${n}`, `${who} · split ${n} ways`);
  const riad = t("Riad v Marrákeši", "Riad in Marrakesh"), dinner = t("Večera na námestí", "Dinner on the square"), taxi = t("Taxi z letiska", "Airport taxi");
  const share = t("tvoj podiel", "your share");
  const list = (rows: [string, string, number, string?][]) => (
    <div className="lp-rows flat">
      {rows.map(([name, sub, sum, note]) => (
        <div key={name}><span className="lp-grow"><b>{name}</b><small>{sub}</small></span><span className="lp-sum"><b>{euro(sum, lang)}</b>{note && <small>{note}</small>}</span></div>
      ))}
    </div>
  );
  return (
    <div className="lp-duo">
      <div data-rv style={{ flexBasis: 440 }}>
        {children}
        <div role="group" aria-label={t("Pohľad na skupinu", "Group view")} className="lp-opts lp-stag d3">
          {options.map((o) => (
            <button key={o.icon} type="button" className="lp-opt" aria-pressed={o.on} onClick={() => { take(); setMine(o.value); }}>
              <span className="lp-tile"><Ico name={o.icon} size={22} color="var(--ac-dk)" /></span>
              <span><b>{o.name}</b><span className="lp-sm-hide">{o.text}</span></span>
            </button>
          ))}
        </div>
      </div>
      <div data-rv ref={ref} className="lp-in lp-center" style={{ flexBasis: 340 }}>
        <Phone className="view" aria-live={live}>
          <div className="lp-screen">
            <b className="lp-screen-title">{t("Maroko 2026", "Morocco 2026")}</b>
            {mine ? (
              <div key="mine" className="lp-swap">
                <div className="lp-owe"><div>{t("Mia, tvoj zostatok v skupine", "Mia, your balance in the group")}</div><div className="lp-balance-sum">{euro(4210, lang, "−")}</div><div>{t("Zostáva ti zaplatiť", "Left to pay:")} {euro(4210, lang)}</div></div>
                <Label>{t("Vyrovnanie", "Settle up")}</Label>
                <div className="lp-pay"><Avatar who="J" /><span className="lp-grow"><b>{t("Zaplať Jane", "Pay Jana")}</b><b className="neg">{euro(4210, lang)}</b></span><span className="lp-mini">{t("Zaplatiť", "Pay")}</span></div>
                <Label right="9">{t("Moje transakcie", "My expenses")}</Label>
                {list([[riad, paid("Jana", true), 8000, share], [dinner, paid("Peter", false), 2130, share], [taxi, paid("Jana", true), 1120, share]])}
              </div>
            ) : (
              <div key="all" className="lp-swap">
                <div className="lp-bubbles white"><Bubbles lang={lang} small /></div>
                <Label right="12">{t("Všetky transakcie", "All expenses")}</Label>
                {list([[riad, split("Jana", true, 3), 24000], [t("Kurz surfovania", "Surf lesson"), split("Peter", false, 2), 7000], [dinner, split("Peter", false, 3), 6390], [taxi, split("Jana", true, 3), 3360]])}
              </div>
            )}
          </div>
        </Phone>
      </div>
    </div>
  );
}

/** Nový výdavok sa ťuknutím zaradí do kategórie a graf výletu sa hneď prepočíta. */
export function CatsDemo({ lang, icons, children }: P & { icons: Record<TripCat, ReactNode>; children: ReactNode }) {
  const t = pick(lang);
  const [step, setStep] = useState(0);
  const [cat, setCat] = useState(TRIP_EXPENSES[0].cat);
  const { ref, take, live } = useAutoplay<HTMLDivElement>(() => {
    const next = (step + 1) % TRIP_EXPENSES.length;
    setStep(next);
    setCat(TRIP_EXPENSES[next].cat);
  });
  const now = TRIP_EXPENSES[step];
  const totals = tripTotals(lang, step, cat);
  const sum = totals.reduce((a, c) => a + c.total, 0), top = Math.max(...totals.map((c) => c.total));
  const picked = totals.find((c) => c.id === cat)!;
  return (
    <div className="lp-catbox" ref={ref}>
      <div data-rv className="lp-catbox-new">
        {children}
        <div className="lp-new lp-in d3">
          <b>{t("Nový výdavok", "New expense")}</b>
          <div className="lp-new-row"><span key={step} className="lp-type">{t(now.sk, now.en)}</span><Bump>{euro(now.sum, lang)}</Bump></div>
          <div role="group" aria-label={t("Kategória výdavku", "Expense category")} className="lp-picks">
            {totals.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === cat} style={{ "--c": c.color, "--on": underWhite(c.color) } as CSSProperties} onClick={() => { take(); setCat(c.id); }}>
                {icons[c.id]}{c.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div data-rv className="lp-in lp-center lp-catbox-trip d1">
        <Phone className="cats" role="group" aria-label={t("Prehľad výletu podľa kategórií", "Trip overview by category")}>
          <div className="lp-screen">
            <div className="lp-trip"><b className="lp-screen-title">{t("Maroko 2026", "Morocco 2026")}</b><small>{t("12. 9. – 16. 9. · 5 dní", "Sep 12 – 16 · 5 days")}</small></div>
            <div className="lp-donut">
              <Donut totals={totals} size={160} width={25}>
                <div><span>{t("Spolu", "Total")}</span><Bump>{euro(sum, lang)}</Bump><span className="lp-sm-hide">{euro(Math.round(sum / TRIP_DAYS), lang)} / {t("deň", "day")}</span></div>
              </Donut>
            </div>
            <div className="lp-catrows">
              {totals.map((c) => (
                <div key={c.id} className={c.id === cat ? "on" : undefined} style={{ "--c": c.color } as CSSProperties}>
                  <span>{icons[c.id]}</span>
                  <div className="lp-grow">
                    <div className="lp-between"><span>{c.label}</span>{c.id === cat && <span key={step} className="lp-plus lp-pop d3" style={{ background: underWhite(c.color) }}>+{euro(now.sum, lang).replace(/[^\d.,]/g, "")}</span>}<Bump>{euro(c.total, lang)}</Bump></div>
                    <div className="lp-bar"><div style={{ width: `${(c.total / top) * 100}%` }} /></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Phone>
      </div>
      <p className="sr-only" aria-live={live}>{picked.label}: {euro(picked.total, lang)}</p>
      <ul data-rv className="lp-checks inline lp-stag lp-sm-hide">
        <Check>{t("Vlastné kategórie", "Custom categories")}</Check>
        <Check>{t("Moje, alebo celá skupina", "Mine or whole group")}</Check>
        <Check>{t("Export do CSV a Excelu", "CSV and Excel export")}</Check>
      </ul>
    </div>
  );
}

const guests = (lang: Lang) => [
  { id: "J" as Initial, name: "Jana", own: 1800 },
  { id: "P" as Initial, name: "Peter", own: 2400 },
  { id: "M" as Initial, name: "Mia", own: 1500 },
  { id: "T" as Initial, name: pick(lang)("Tomáš", "Tom"), own: 2100 },
];
const WATER = 600, TIP = 1200;

/** Večera pre štyroch: vlastné jedlo, spoločná voda a tringelt. */
export function BillDemo({ lang }: P) {
  const t = pick(lang);
  const people = guests(lang);
  const [water, setWater] = useState([true, true, true, false]);
  const [tip, setTip] = useState([true, true, true, true]);
  const { ref, take, live } = useAutoplay<HTMLDivElement>(() => setWater([true, true, true, !water[3]]));
  const waterShare = allocate(WATER, water.map(Number)), tipShare = allocate(TIP, tip.map(Number));
  const items = [
    { name: t("Spoločná voda", "Shared water"), ask: t("Kto pil vodu", "Who shared the water"), sum: WATER, on: water, set: setWater },
    { name: t("Tringelt", "Tip"), ask: t("Kto dáva tringelt", "Who tips"), sum: TIP, on: tip, set: setTip },
  ];
  return (
    <div className="lp-inset" ref={ref}>
      <div className="lp-between big"><b>{t("Večera pre štyroch", "Dinner for four")}</b><b>{euro(people.reduce((s, p) => s + p.own, WATER + TIP), lang)}</b></div>
      <div className="lp-items">
        {items.map((it) => (
          <div key={it.sum} role="group" aria-label={it.ask}>
            <div className="lp-between"><b>{it.name}</b><b>{euro(it.sum, lang)}</b></div>
            <div className="lp-chips">
              {people.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={it.on[i]}
                  onClick={() => {
                    take();
                    const next = it.on.map((v, k) => (k === i ? !v : v));
                    if (next.some(Boolean)) it.set(next); // položka musí byť aspoň na jedného
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="lp-bill lp-stag d3" aria-live={live}>
        {people.map((p, i) => (
          <div key={p.id}>
            <Avatar who={p.id} size={34} />
            <span className="lp-grow">
              <b>{p.name}</b>
              <small>
                {euro(p.own, lang)}
                {waterShare[i] > 0 && <> + {euro(waterShare[i], lang)}<span className="lp-sm-hide"> {t("voda", "water")}</span></>}
                {tipShare[i] > 0 && <> + {euro(tipShare[i], lang)}<span className="lp-sm-hide"> {t("tringelt", "tip")}</span></>}
              </small>
            </span>
            <Bump>{euro(p.own + waterShare[i] + tipShare[i], lang)}</Bump>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Štyri spôsoby delenia toho istého výdavku. */
export function ModeDemo({ lang }: P) {
  const t = pick(lang);
  const pct = (n: number) => t(`${n}\u00a0%`, `${n}%`);
  const weight = (n: number) => t(`váha ${n}`, `weight ${n}`);
  const modes = [
    { name: t("Rovnako", "Equally"), parts: [1, 1, 1], notes: ["1/3", "1/3", "1/3"] },
    { name: t("Sumami", "Amounts"), parts: [100, 80, 60], notes: [] },
    { name: t("Percentá", "Percent"), parts: [50, 30, 20], notes: [50, 30, 20].map(pct) },
    { name: t("Váhy", "Weights"), parts: [2, 1, 1], notes: [2, 1, 1].map(weight) },
  ];
  const TOTAL = 24000;
  const [mode, setMode] = useState(0);
  const { ref, take, live } = useAutoplay<HTMLDivElement>(() => setMode((mode + 1) % modes.length));
  const shares = allocate(TOTAL, modes[mode].parts);
  return (
    <div className="lp-inset lp-mode" ref={ref}>
      <div className="lp-between"><b>{t("Riad v Marrákeši", "Riad in Marrakesh")}</b><b>{euro(TOTAL, lang)}</b></div>
      <div role="group" aria-label={t("Spôsob delenia", "Split method")} className="lp-modes">
        {modes.map((m, i) => <button key={m.name} type="button" aria-pressed={i === mode} onClick={() => { take(); setMode(i); }}>{m.name}</button>)}
      </div>
      <div className="lp-shares" aria-live={live}>
        {guests(lang).slice(0, 3).map((p, i) => (
          <div key={p.id}>
            <Avatar who={p.id} size={34} />
            <div className="lp-grow">
              <div className="lp-between"><b>{p.name}</b><span>{modes[mode].notes[i]}</span></div>
              <div className="lp-bar"><div className="lp-grow-x" style={{ width: `${Math.round(shares[i] / 120)}%` }} /></div>
            </div>
            <Bump className="w">{euro(shares[i], lang)}</Bump>
          </div>
        ))}
      </div>
    </div>
  );
}
