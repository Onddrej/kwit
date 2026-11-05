"use client";

import { BottomNav, Header, Loading } from "@/components/ui";
import { useRouter } from "next/navigation";
import { resetAll, useData } from "@/lib/store";

export default function Profile() {
  const data = useData();
  const router = useRouter();
  if (!data) return <Loading />;
  return (
    <main className="screen">
      <Header title={<h1 className="h1">Profil</h1>} />
      <div className="card" style={{ padding: 16 }}>
        <b>Prihlásenie príde v ďalšej verzii</b>
        <p className="mu" style={{ marginTop: 6 }}>
          V prototype sa všetko ukladá len v tomto prehliadači. Skupín: {data.groups.length}, transakcií: {data.transactions.length}.
        </p>
      </div>
      <button
        className="btn red block"
        style={{ marginTop: 16 }}
        onClick={() => {
          if (confirm("Naozaj vymazať všetky lokálne dáta?")) {
            resetAll();
            router.push("/");
          }
        }}
      >
        Vymazať lokálne dáta
      </button>
      <BottomNav active="profile" plusHref="/groups/new" />
    </main>
  );
}
