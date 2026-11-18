"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CategorySummary } from "@/components/CategorySummary";
import { Donut, Legend } from "@/components/CategoryViz";
import { BottomNav, GroupPhoto, Header, Loading } from "@/components/ui";
import { groupCategories, myShareTxs, totalsByCategory, tripDays } from "@/lib/categories";
import { fmt, fmtDate, plural, unit } from "@/lib/format";
import { ScopeToggle } from "@/components/ScopeToggle";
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
        <Header back="/trips" title="Výlet" />
        <div className="card empty"><p className="mu">Tento výlet neexistuje.</p><Link className="btn" href="/trips">Späť na výlety</Link></div>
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
            <div className="big ellip" style={{ fontSize: 20 }}>{group.name}</div>
            <div className="mu small">
              {dates.length ? `${fmtDate(dates[0])} – ${fmtDate(dates[dates.length - 1])} · ` : ""}{plural(days, "deň", "dni", "dní")}
            </div>
          </div>
        }
        right={<Link href={`/groups/${group.id}`} className="btn sm soft">Skupina</Link>}
      />
      {group.meId && allTotal > 0 && <ScopeToggle />}
      {allTotal > 0 && total === 0 ? (
        <div className="card empty"><p className="mu">V tomto výlete nemáš žiadne výdavky.</p></div>
      ) : allTotal > 0 ? (
        <>
          <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <Donut totals={totals}>
              <div>
                <div className="mu small">{mine ? "Moje výdavky" : "Spolu"}</div>
                <div className="big tn" style={{ fontSize: 24 }}>{fmt(total)} {u}</div>
                <div className="mu small tn">{fmt(Math.round(total / days))} {u} / deň</div>
              </div>
            </Donut>
            <Legend totals={totals} />
          </div>
          <CategorySummary txs={scoped} currency={group.currency} name={group.name} categories={groupCategories(group)} autoDays={tripDays(txs)} groupId={group.id} />
        </>
      ) : (
        <div className="card empty"><p className="mu">Zatiaľ žiadne výdavky.</p></div>
      )}
      <BottomNav active="trips" groupId={group.id} />
    </main>
  );
}
