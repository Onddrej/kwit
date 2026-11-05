"use client";

import { useParams, useRouter } from "next/navigation";
import { PhotoPicker } from "@/components/PhotoPicker";
import { Header, Loading } from "@/components/ui";
import { deleteGroup, updateGroup, useData } from "@/lib/store";

export default function GroupSettings() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useData();
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  if (!group) return <main className="screen"><Header back="/" title="Skupina neexistuje" /></main>;

  return (
    <main className="screen form">
      <Header back={`/groups/${id}`} title="Nastavenia skupiny" />
      <PhotoPicker value={group.photo} name={group.name} onChange={(photo) => updateGroup(id, { photo })} />
      <div className="card">
        <div className="field">
          <label htmlFor="s-name">Názov</label>
          <input id="s-name" defaultValue={group.name} onBlur={(e) => e.target.value.trim() && updateGroup(id, { name: e.target.value.trim() })} />
        </div>
        <div className="field">
          <label>Mena</label>
          <b>{group.currency}</b>
        </div>
      </div>
      <p className="mu small" style={{ margin: "8px 4px 0" }}>
        Zdieľaný odkaz, export do CSV a archivácia prídu v ďalšej verzii spolu s prihlásením správcu.
      </p>
      <button
        className="btn red block"
        style={{ marginTop: 24 }}
        onClick={() => {
          if (confirm(`Naozaj zmazať skupinu „${group.name}“ aj so všetkými transakciami?`)) {
            deleteGroup(id);
            router.replace("/");
          }
        }}
      >
        Zmazať skupinu
      </button>
    </main>
  );
}
