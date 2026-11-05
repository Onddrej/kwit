"use client";

import { BottomNav, Header, Loading, TxRow } from "@/components/ui";
import { useData } from "@/lib/store";

/** Posledné transakcie naprieč všetkými skupinami. */
export default function Activity() {
  const data = useData();
  if (!data) return <Loading />;
  const txs = [...data.transactions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 50);
  const group = (id: string) => data.groups.find((g) => g.id === id);

  return (
    <main className="screen">
      <Header title={<h1 className="h1">Aktivita</h1>} />
      {txs.length ? (
        <div className="card list">
          {txs.map((t) => {
            const g = group(t.groupId);
            if (!g) return null;
            return <TxRow key={t.id} tx={t} members={g.members} href={`/groups/${g.id}/tx/${t.id}`} extra={<> · {g.name}</>} />;
          })}
        </div>
      ) : (
        <div className="card empty"><p className="mu">Zatiaľ tu nič nie je.</p></div>
      )}
      <BottomNav active="activity" plusHref="/groups/new" />
    </main>
  );
}
