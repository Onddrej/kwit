"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { PhotoPicker } from "@/components/PhotoPicker";
import { Avatar, Header } from "@/components/ui";
import { createGroup } from "@/lib/store";

const CURRENCIES = ["EUR", "CZK", "USD", "GBP", "PLN", "HUF", "CHF"];

export default function NewGroupPage() {
  // nová skupina má pri každom otvorení začínať prázdna
  const { bfcacheId } = useRouter();
  return <NewGroup key={bfcacheId} />;
}

function NewGroup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [photo, setPhoto] = useState<string>();
  const [me, setMe] = useState("");
  const [others, setOthers] = useState<string[]>([]);
  const [draft, setDraft] = useState("");

  const addOther = () => {
    const n = draft.trim();
    if (n) setOthers([...others, n]);
    setDraft("");
  };
  const valid = name.trim() && me.trim();

  return (
    <main className="screen form">
      <Header back="/" title="Nová skupina" />
      <PhotoPicker value={photo} name={name} onChange={setPhoto} />

      <div className="card">
        <div className="field">
          <label htmlFor="g-name">Názov</label>
          <input id="g-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="napr. Chata Tatry" autoFocus />
        </div>
        <div className="field">
          <label htmlFor="g-cur">Mena</label>
          <select id="g-cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="sec"><b>Členovia</b><span className="mu small">{(me.trim() ? 1 : 0) + others.length}</span></div>
      <div className="card list">
        <div className="field">
          <label htmlFor="g-me">Ty</label>
          <input id="g-me" value={me} onChange={(e) => setMe(e.target.value)} placeholder="tvoje meno" />
        </div>
        {others.map((o, i) => (
          <div className="rowi" key={i}>
            <Avatar name={o} />
            <b className="grow">{o}</b>
            <button className="icon-btn" aria-label={`Odobrať ${o}`} onClick={() => setOthers(others.filter((_, j) => j !== i))}><Icon name="close" size={18} /></button>
          </div>
        ))}
        <form className="field" onSubmit={(e) => { e.preventDefault(); addOther(); }}>
          <label htmlFor="g-add" style={{ color: "var(--ac)", fontWeight: 700 }}>+ Člen</label>
          <input id="g-add" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={addOther} placeholder="meno, potom Enter" enterKeyHint="done" />
        </form>
      </div>
      <p className="mu small" style={{ margin: "8px 4px 0" }}>Členovia nepotrebujú účet. Ďalších môžeš pridať aj neskôr.</p>

      <button
        className="btn block lg"
        style={{ marginTop: "auto", position: "sticky", bottom: 16 }}
        disabled={!valid}
        onClick={() => {
          const id = createGroup({ name: name.trim(), currency, photo, members: [me.trim(), ...others], meIndex: 0 });
          router.replace(`/groups/${id}`);
        }}
      >
        Vytvoriť skupinu
      </button>
    </main>
  );
}
