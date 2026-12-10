"use client";

import { GroupCreated } from "@/components/GroupCreated";
import { GroupColorPicker } from "@/components/GroupColorPicker";
import { Select } from "@/components/Select";
import { cleanText, LIMITS, memberNameProblem, sameName } from "@/lib/limits";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { PhotoPicker } from "@/components/PhotoPicker";
import { Avatar, Header } from "@/components/ui";
import { useUser } from "@/lib/auth";
import { createGroup } from "@/lib/store";
import Link from "next/link";

const CURRENCIES = ["EUR", "CZK", "USD", "GBP", "PLN", "HUF", "CHF"];

export default function NewGroupPage() {
  // nová skupina má pri každom otvorení začínať prázdna
  const { bfcacheId } = useRouter();
  const { user, loading } = useUser();
  if (loading) return <main className="screen" aria-busy="true" />;
  if (!user)
    return (
      <main className="screen">
        <Header back="/" title="Nová skupina" />
        <div className="card empty">
          <p className="mu">Skupiny zakladá správca, ktorý sa musí prihlásiť. Ostatní sa pripájajú odkazom a účet nepotrebujú.</p>
          <Link className="btn" href="/profile">Prihlásiť sa</Link>
        </div>
      </main>
    );
  return <NewGroup key={bfcacheId} />;
}

function NewGroup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [photo, setPhoto] = useState<string>();
  const [photoThumb, setPhotoThumb] = useState<number>();
  const [color, setColor] = useState<number>();
  const [memberError, setMemberError] = useState("");
  const [me, setMe] = useState("");
  const [others, setOthers] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // po vytvorení sa ukáže krátka oslava a až potom sa otvorí nová skupina
  const [createdId, setCreatedId] = useState<string>();
  const openCreated = useCallback(() => { if (createdId) router.replace(`/groups/${createdId}`); }, [createdId, router]);

  const used = [me, ...others];
  const addOther = () => {
    if (!draft.trim()) return setDraft("");
    const p = used.length >= LIMITS.members ? `Skupina môže mať najviac ${LIMITS.members} členov.` : memberNameProblem(draft, used.filter((x) => x.trim()));
    setMemberError(p);
    if (p) return;
    setOthers([...others, cleanText(draft)]);
    setDraft("");
  };
  const meProblem = me.trim() && others.some((o) => sameName(o, me)) ? "Toto meno už v skupine je." : "";
  const valid = cleanText(name) && cleanText(me) && !meProblem;

  return (
    <main className="screen form">
      <Header back="/" title="Nová skupina" />
      <PhotoPicker value={photo} name={name} onChange={(p, t) => { setPhoto(p); setPhotoThumb(t); }} />

      <div className="card">
        <div className="field">
          <label htmlFor="g-name">Názov</label>
          <input id="g-name" value={name} maxLength={LIMITS.group} onChange={(e) => setName(e.target.value)} placeholder="napr. Chata Tatry" autoFocus />
        </div>
        <div className="field">
          <label htmlFor="g-cur">Mena</label>
          <Select id="g-cur" variant="field" value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
        </div>
      </div>

      <p className="mu small" style={{ margin: "8px 4px 0" }}>Menu neskôr nezmeníš. Výdavky zadané v inej mene sa hneď prepočítajú na {currency}.</p>

      <div className="sec"><b>Farba skupiny</b></div>
      <GroupColorPicker name={name} value={color} onChange={setColor} />

      <div className="sec"><b>Členovia</b><span className="mu small">{(me.trim() ? 1 : 0) + others.length}</span></div>
      <div className="card list">
        <div className="field">
          <label htmlFor="g-me">Ty</label>
          <input id="g-me" value={me} maxLength={LIMITS.member} onChange={(e) => setMe(e.target.value)} placeholder="tvoje meno" />
        </div>
        {others.map((o, i) => (
          <div className="rowi row-in" key={i}>
            <Avatar name={o} />
            <b className="grow">{o}</b>
            <button className="icon-btn" aria-label={`Odobrať ${o}`} onClick={() => setOthers(others.filter((_, j) => j !== i))}><Icon name="close" size={18} /></button>
          </div>
        ))}
        <form className="field" onSubmit={(e) => { e.preventDefault(); addOther(); }}>
          <label htmlFor="g-add" style={{ color: "var(--ac)", fontWeight: 700 }}>+ Člen</label>
          <input id="g-add" value={draft} maxLength={LIMITS.member} onChange={(e) => { setDraft(e.target.value); setMemberError(""); }} onBlur={addOther} placeholder="meno, potom Enter" enterKeyHint="done" />
        </form>
      </div>
      <p className="mu small" style={{ margin: "8px 4px 0" }}>Členovia nepotrebujú účet. Ďalších môžeš pridať aj neskôr.</p>

      {(memberError || meProblem) && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {memberError || meProblem}</div>}
      {error && <div className="banner warn" style={{ marginTop: 10 }}><Icon name="alert" size={16} /> {error}</div>}
      <button
        className="btn block lg"
        style={{ marginTop: "auto", position: "sticky", bottom: 16 }}
        disabled={!valid || busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const id = await createGroup({ name: cleanText(name), currency, photo, photoThumb, color, members: [cleanText(me), ...others], meIndex: 0 });
            router.prefetch(`/groups/${id}`);
            setCreatedId(id);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Nepodarilo sa vytvoriť skupinu.");
            setBusy(false);
          }
        }}
      >
        {busy ? "Vytváram…" : "Vytvoriť skupinu"}
      </button>
      {createdId && <GroupCreated group={{ name: cleanText(name), photo, photoThumb, color }} members={[cleanText(me), ...others]} currency={currency} onDone={openCreated} />}
    </main>
  );
}
