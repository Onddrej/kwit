"use client";

import { useParams, useRouter } from "next/navigation";
import { TxForm } from "@/components/TxForm";
import { Header, Loading } from "@/components/ui";
import { useData } from "@/lib/store";

export default function NewTransaction() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  // nový výdavok má pri každom otvorení začínať prázdny (Next inak stav stránky zachová)
  const { bfcacheId } = useRouter();
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  if (!group) return <main className="screen"><Header back="/" title="Skupina neexistuje" /></main>;
  return <TxForm key={bfcacheId} group={group} />;
}
