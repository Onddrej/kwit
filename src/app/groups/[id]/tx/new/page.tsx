"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RequireAuthor } from "@/components/AuthorPicker";
import { CashForm } from "@/components/CashForm";
import { TxForm } from "@/components/TxForm";
import { Header, Loading } from "@/components/ui";
import { useData } from "@/lib/store";

export default function NewTransaction() {
  return (
    <Suspense fallback={<Loading />}>
      <NewTransactionInner />
    </Suspense>
  );
}

function NewTransactionInner() {
  const { id } = useParams<{ id: string }>();
  const typeParam = useSearchParams().get("type");
  const initialType = typeParam === "transfer" ? "transfer" : "expense";
  const data = useData();
  // nový výdavok má pri každom otvorení začínať prázdny (Next inak stav stránky zachová)
  const router = useRouter();
  const { bfcacheId } = router;
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  if (!group) return <main className="screen"><Header back="/" title="Skupina neexistuje" /></main>;
  if (group.archived)
    return (
      <main className="screen">
        <Header back={`/groups/${id}`} title="Archivovaná skupina" />
        <div className="card empty"><p className="mu">Skupina je archivovaná, len na čítanie.</p><Link className="btn" href={`/groups/${id}`}>Späť</Link></div>
      </main>
    );
  return (
    <RequireAuthor group={group} onCancel={() => router.back()}>
      {typeParam === "withdrawal" ? <CashForm key={`${bfcacheId}-cash`} group={group} /> : <TxForm key={`${bfcacheId}-${initialType}`} group={group} initialType={initialType} />}
    </RequireAuthor>
  );
}
