"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CategorySummary } from "@/components/CategorySummary";
import { Donut, Legend } from "@/components/CategoryViz";
import { GroupPhoto, Header, Loading } from "@/components/ui";
import { groupCategories, myShareTxs, totalsByCategory, tripDays } from "@/lib/categories";
import { fmt, fmtDate, unit } from "@/lib/format";
import { ScopeToggle } from "@/components/ScopeToggle";
import { S } from "@/lib/i18n";
import { useTripScope } from "@/lib/tripScope";
import { useTripDaysMap } from "@/lib/tripDays";
import { useGroup } from "@/lib/useGroup";

/** Detail výletu: koláč podľa kategórií, súčty a kopírovanie tabuľky do Excelu. */
export default function TripDetail() {
  const { id } = useParams<{ id: string }>();
  const view = useGroup(id);
  const scope = useTripScope();
  const savedDays = useTripDaysMap();
  if (view.loading) return <Loading />;
  if (!view.group)
    return (
      <main className="screen">
        <Header back="/trips" title={S.trips.trip} />
        <div className="card empty"><p className="mu">{S.trips.missing}</p><Link className="btn" href="/trips">{S.trips.back}</Link></div>
      </main>
    );

  const { group, txs } = view;
  const u = unit(group.currency);
  const mine = scope === "mine" && !!group.meId;
  const scoped = mine ? myShareTxs(txs, group.meId!) : txs;
  const allTotal = totalsByCategory(txs, groupCategories(group)).reduce((a, t) => a + t.total, 0);
  const totals = totalsByCategory(scoped, groupCategories(group));
  const total = totals.reduce((a, t) => a + t.total, 0);
  const days = savedDays[group.id] ?? tripDays(txs);
  const dates = txs.filter((t) => t.type === "expense").map((t) => t.date).sort();

  return (
    <main className="screen">
      <Header
        back="/trips"
        left={<GroupPhoto group={group} />}
        title={
          <div style={{ minWidth: 0 }}>
            <div className="big ellip" style={{ fontSize: "var(--fs-xl)" }}>{group.name}</div>
            <div className="mu small">
              {dates.length ? `${fmtDate(dates[0])} – ${fmtDate(dates[dates.length - 1])} · ` : ""}{S.days(days)}
            </div>
          </div>
        }
        right={<Link href={`/groups/${group.id}`} className="btn sm soft">{S.group}</Link>}
      />
      {group.meId && allTotal > 0 && <ScopeToggle />}
      {allTotal > 0 && total === 0 ? (
        <div className="card empty"><p className="mu">{S.trips.noneMine}</p></div>
      ) : allTotal > 0 ? (
        <>
          <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <Donut totals={totals}>
              <div>
                <div className="mu small">{mine ? S.trips.mine : S.total}</div>
                <div className="big tn" style={{ fontSize: "var(--fs-xl)" }}>{fmt(total)} {u}</div>
                <div className="mu small tn">{fmt(Math.round(total / days))} {u} {S.perDay}</div>
              </div>
            </Donut>
            <Legend totals={totals} />
          </div>
          <CategorySummary txs={scoped} currency={group.currency} name={group.name} categories={groupCategories(group)} members={group.members} mine={mine} autoDays={tripDays(txs)} groupId={group.id} />
        </>
      ) : (
        <div className="card empty"><p className="mu">{S.trips.none}</p></div>
      )}
    </main>
  );
}
