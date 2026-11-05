"use client";

import { useParams, useRouter } from "next/navigation";
import { TxForm } from "@/components/TxForm";
import { Header, Loading } from "@/components/ui";
import { useData } from "@/lib/store";

export default function EditTransaction() {
  const { id, txId } = useParams<{ id: string; txId: string }>();
  const data = useData();
  const { bfcacheId } = useRouter();
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  const tx = data.transactions.find((t) => t.id === txId && t.groupId === id);
  if (!group || !tx) return <main className="screen"><Header back={group ? `/groups/${id}` : "/"} title="Transakcia neexistuje" /></main>;
  // key: pri každom novom otvorení formulár načíta aktuálnu verziu transakcie
  return <TxForm key={`${tx.id}:${bfcacheId}`} group={group} tx={tx} />;
}
