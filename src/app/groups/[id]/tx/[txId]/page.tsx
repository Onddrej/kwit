"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RequireAuthor } from "@/components/AuthorPicker";
import { CashForm } from "@/components/CashForm";
import { TxForm } from "@/components/TxForm";
import { Header, Loading } from "@/components/ui";
import { S } from "@/lib/i18n";
import { useData } from "@/lib/store";

export default function EditTransaction() {
  const { id, txId } = useParams<{ id: string; txId: string }>();
  const data = useData();
  const router = useRouter();
  const { bfcacheId } = router;
  // zvýšením sa formulár načíta nanovo z aktuálnej verzie (po upozornení, že transakciu medzitým niekto upravil)
  const [rev, setRev] = useState(0);
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  const tx = data.transactions.find((t) => t.id === txId && t.groupId === id);
  if (!group || !tx) return <main className="screen"><Header back={group ? `/groups/${id}` : "/"} title={S.form.missing} /></main>;
  if (group.archived)
    return (
      <main className="screen">
        <Header back={`/groups/${id}`} title={S.archivedTitle} />
        <div className="card empty"><p className="mu">{S.archivedText}</p><Link className="btn" href={`/groups/${id}`}>{S.back}</Link></div>
      </main>
    );
  const events = data.events.filter((e) => e.txId === txId).sort((a, b) => b.at.localeCompare(a.at));
  // key: pri každom novom otvorení formulár načíta aktuálnu verziu transakcie
  return (
    <RequireAuthor group={group} onCancel={() => router.back()}>
      {tx.type === "withdrawal" ? (
        <CashForm key={`${tx.id}:${bfcacheId}`} group={group} tx={tx} events={events} />
      ) : (
        <TxForm key={`${tx.id}:${bfcacheId}:${rev}`} group={group} tx={tx} events={events} onReload={() => setRev((r) => r + 1)} />
      )}
    </RequireAuthor>
  );
}
