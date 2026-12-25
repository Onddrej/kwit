"use client";

import { startTransition, useEffect, useState } from "react";
import { ActivityRow } from "@/components/History";
import { Header, Loading } from "@/components/ui";
import { dayLabel, localDay } from "@/lib/format";
import { S } from "@/lib/i18n";
import { useData } from "@/lib/store";
import type { Group, HistoryEvent } from "@/lib/types";

const PAGE = 40;
/** Koľko riadkov sa vykreslí hneď; zvyšok stránky sa dokreslí až po prvom zobrazení, aby prepnutie na Aktivitu nečakalo na celý zoznam. */
const FIRST = 12;

/** História zmien naprieč všetkými skupinami po dňoch: kto čo pridal, upravil alebo zmazal. */
export default function Activity() {
  const data = useData();
  const [groupId, setGroupId] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [full, setFull] = useState(false);
  useEffect(() => {
    // až keď je prvá časť na obrazovke; ako prechod, takže ťuknutie medzitým nečaká
    const id = requestAnimationFrame(() => startTransition(() => setFull(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  if (!data) return <Loading />;

  const groups = new Map(data.groups.map((g) => [g.id, g]));
  const txIds = new Set(data.transactions.map((t) => t.id));
  const events = data.events.filter((e) => groups.has(e.groupId)).sort((a, b) => b.at.localeCompare(a.at));

  // skupiny s aspoň jednou udalosťou, od naposledy aktívnej
  const active: Group[] = [];
  for (const e of events) {
    const g = groups.get(e.groupId)!;
    if (!active.includes(g)) active.push(g);
  }
  const hasMe = active.some((g) => g.meId);
  const group = active.some((g) => g.id === groupId) ? groupId : null;

  const filtered = events.filter((e) => (!group || e.groupId === group) && (!mine || (!!e.author && e.author === groups.get(e.groupId)?.meId)));
  const shown = filtered.slice(0, full ? limit : Math.min(limit, FIRST));

  const now = new Date();
  const days: { day: string; items: HistoryEvent[] }[] = [];
  for (const e of shown) {
    const day = localDay(e.at);
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(e);
    else days.push({ day, items: [e] });
  }

  const pickGroup = (id: string | null) => {
    setGroupId(id);
    setLimit(PAGE);
  };
  const toggleMine = () => {
    setMine((m) => !m);
    setLimit(PAGE);
  };
  const clearFilters = () => {
    setGroupId(null);
    setMine(false);
    setLimit(PAGE);
  };
  const unfiltered = !group && !mine;

  return (
    <main className="screen">
      <Header title={<h1 className="h1">{S.nav.activity}</h1>} />
      {events.length ? (
        <>
          {(active.length > 1 || hasMe) && (
            <div className="act-filters" role="group" aria-label={S.activity.filter}>
              <button type="button" className={`chip${unfiltered ? " on" : ""}`} aria-pressed={unfiltered} onClick={clearFilters}>{S.activity.everything}</button>
              {active.length > 1 && active.map((g) => (
                <button type="button" key={g.id} className={`chip${group === g.id ? " on" : ""}`} aria-pressed={group === g.id} onClick={() => pickGroup(g.id)}>{g.name}</button>
              ))}
              {hasMe && (
                <>
                  <span className="act-sep" aria-hidden="true" />
                  <button type="button" className={`chip${mine ? " on" : ""}`} aria-pressed={mine} onClick={toggleMine}>{S.activity.onlyMine}</button>
                </>
              )}
            </div>
          )}
          {days.length ? (
            days.map(({ day, items }) => (
              <section key={day}>
                <h2 className="act-day">{dayLabel(day, now)}</h2>
                <div className="card list">
                  {items.map((e) => {
                    const g = groups.get(e.groupId)!;
                    return <ActivityRow key={e.id} event={e} group={g} now={now} href={e.txId && txIds.has(e.txId) ? `/groups/${g.id}/tx/${e.txId}` : undefined} />;
                  })}
                </div>
              </section>
            ))
          ) : (
            <div className="card empty"><p className="mu">{S.activity.noMatch}</p></div>
          )}
          {full && filtered.length > shown.length && (
            <button type="button" className="btn soft block" style={{ marginTop: 16 }} onClick={() => setLimit((l) => l + PAGE)}>{S.activity.older}</button>
          )}
        </>
      ) : (
        <div className="card empty"><p className="mu">{S.activity.empty}</p></div>
      )}
    </main>
  );
}
