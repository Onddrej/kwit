"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { RequireAuthor } from "@/components/AuthorPicker";
import { TxForm } from "@/components/TxForm";
import { Header, Loading } from "@/components/ui";
import { useData } from "@/lib/store";

export default function EditTransaction() {
  const { id, txId } = useParams<{ id: string; txId: string }>();
  const data = useData();
  const router = useRouter();
  const { bfcacheId } = router;
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  const tx = data.transactions.find((t) => t.id === txId && t.groupId === id);
  if (!group || !tx) return <main className="screen"><Header back={group ? `/groups/${id}` : "/"} title="Transakcia neexistuje" /></main>;
  if (group.archived)
    return (
      <main className="screen">
        <Header back={`/groups/${id}`} title="Archivovaná skupina" />
        <div className="card empty"><p className="mu">Skupina je archivovaná, len na čítanie.</p><Link className="btn" href={`/groups/${id}`}>Späť</Link></div>
      </main>
    );
  const events = data.events.filter((e) => e.txId === txId).sort((a, b) => b.at.localeCompare(a.at));
  // key: pri každom novom otvorení formulár načíta aktuálnu verziu transakcie
  return (
    <RequireAuthor group={group} onCancel={() => router.back()}>
      <TxForm key={`${tx.id}:${bfcacheId}`} group={group} tx={tx} events={events} />
    </RequireAuthor>
  );
}
