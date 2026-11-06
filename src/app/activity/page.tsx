"use client";

import Link from "next/link";
import { HistoryRow } from "@/components/History";
import { BottomNav, Header, Loading } from "@/components/ui";
import { useData } from "@/lib/store";

/** História zmien naprieč všetkými skupinami: kto čo pridal, upravil alebo zmazal. */
export default function Activity() {
  const data = useData();
  if (!data) return <Loading />;
  const events = [...data.events].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 80);

  return (
    <main className="screen">
      <Header title={<h1 className="h1">Aktivita</h1>} />
      {events.length ? (
        <div className="card list">
          {events.map((e) => {
            const g = data.groups.find((x) => x.id === e.groupId);
            if (!g) return null;
            const alive = e.txId && data.transactions.some((t) => t.id === e.txId);
            const row = <HistoryRow event={e} group={g} extra={g.name} />;
            return alive ? (
              <Link key={e.id} href={`/groups/${g.id}/tx/${e.txId}`} style={{ display: "block" }}>{row}</Link>
            ) : (
              <div key={e.id}>{row}</div>
            );
          })}
        </div>
      ) : (
        <div className="card empty"><p className="mu">Zatiaľ tu nič nie je. Zmeny v skupinách sa zobrazia tu.</p></div>
      )}
      <BottomNav active="activity" plusHref="/groups/new" />
    </main>
  );
}
