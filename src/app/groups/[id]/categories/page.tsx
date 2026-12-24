"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { CategoryEditor } from "@/components/CategoryEditor";
import { CategoryIcon, categoryTileStyle } from "@/components/CategoryIcon";
import { Icon } from "@/components/icons";
import { Header, Loading } from "@/components/ui";
import "@/components/categories.css";
import { ask } from "@/lib/ask";
import { categoryUsage, groupCategories, isBuiltin, isDefaultLook, moveCategory, restoreDefaults } from "@/lib/categories";
import { plural } from "@/lib/format";
import { LIMITS } from "@/lib/limits";
import { saveCategories, useData } from "@/lib/store";
import type { Category } from "@/lib/types";

/** Kategórie výdavkov skupiny. Upravuje ich len správca; ostatní ich tu len vidia. */
export default function GroupCategories() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  // poradie sa upravuje v koncepte a ukladá sa naraz tlačidlom Hotovo (jeden záznam v histórii)
  const [draft, setDraft] = useState<Category[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  if (!group) return <main className="screen"><Header back="/" title="Skupina neexistuje" /></main>;

  const cats = draft ?? [...groupCategories(group)];
  const txs = data.transactions.filter((t) => t.groupId === id);
  // lokálna ukážková skupina (bez servera) sa dá upravovať, aby sa to dalo vyskúšať
  const canEdit = (!!group.isOwner || !group.token) && !group.archived;
  const visible = cats.filter((c) => !c.hidden);
  const hidden = cats.filter((c) => c.hidden);
  const full = cats.length >= LIMITS.categories;

  const run = async (next: Category[]) => {
    setBusy(true);
    setMsg("");
    try {
      await saveCategories(id, next);
      return true;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Kategórie sa nepodarilo uložiť.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const meta = (c: Category) => {
    const n = categoryUsage(txs, c.id);
    return n ? plural(n, "výdavok", "výdavky", "výdavkov") : "zatiaľ bez výdavkov";
  };
  const badge = (c: Category) => (!isBuiltin(c.id) ? <span className="tag ok">vlastná</span> : isDefaultLook(c) ? null : <span className="tag">upravená</span>);
  const tile = (c: Category) => <span className="cl-tile" style={categoryTileStyle(c)}><CategoryIcon name={c.icon} size={19} /></span>;

  return (
    <main className="screen form">
      <Header back={`/groups/${id}/settings`} title="Kategórie výdavkov" />
      {canEdit ? (
        <p className="mu small" style={{ margin: "0 4px 4px" }}>Platia len pre túto skupinu. Poradie je rovnaké pri výdavku, v súhrne aj v tabuľke pre Excel.</p>
      ) : (
        <div className="cl-lock"><Icon name="lock" size={16} />{group.archived ? "Skupina je archivovaná, kategórie sa nedajú meniť." : "Kategórie mení len správca skupiny. Pri výdavku si z nich vyberieš."}</div>
      )}

      <div className="sec">
        <b>Ponúkajú sa pri výdavku</b>
        {canEdit && visible.length > 1 && (
          draft ? (
            <span style={{ display: "flex", gap: 12 }}>
              <button className="mu small" onClick={() => setDraft(null)} disabled={busy}>Zrušiť</button>
              <button className="small" style={{ color: "var(--ac)", fontWeight: 700 }} disabled={busy} onClick={() => void run(draft).then((ok) => ok && setDraft(null))}>{busy ? "Ukladám…" : "Hotovo"}</button>
            </span>
          ) : (
            <button className="small" style={{ color: "var(--ac)", fontWeight: 700 }} onClick={() => setDraft([...cats])}>Zoradiť</button>
          )
        )}
      </div>
      <div className="card list">
        {visible.map((c, i) => {
          const body = (
            <>
              {tile(c)}
              <div className="grow"><b>{c.label}</b>{badge(c)}<small>{meta(c)}</small></div>
            </>
          );
          if (draft) {
            return (
              <div key={c.id} className="rowi cl-row">
                {body}
                <div className="cl-mv">
                  <button aria-label={`Posunúť ${c.label} vyššie`} disabled={i === 0} onClick={() => setDraft(moveCategory(draft, c.id, -1))}><Icon name="chevu" size={18} /></button>
                  <button aria-label={`Posunúť ${c.label} nižšie`} disabled={i === visible.length - 1} onClick={() => setDraft(moveCategory(draft, c.id, 1))}><Icon name="chevd" size={18} /></button>
                </div>
              </div>
            );
          }
          return canEdit ? (
            <button key={c.id} className="rowi cl-row" onClick={() => setEditing(c)}>{body}<span className="mu"><Icon name="chev" size={18} /></span></button>
          ) : (
            <div key={c.id} className="rowi cl-row">{body}</div>
          );
        })}
      </div>

      {canEdit && !draft && (
        <>
          <button className="btn ghost block" style={{ marginTop: 12 }} disabled={full} onClick={() => setEditing("new")}>
            <Icon name="plus" size={18} /> Pridať kategóriu
          </button>
          {full && <p className="mu small" style={{ margin: "6px 4px 0", textAlign: "center" }}>Skupina má najviac {LIMITS.categories} kategórií. Nepoužívanú vlastnú môžeš zmazať.</p>}
        </>
      )}

      {hidden.length > 0 && (
        <>
          <div className="sec"><b>Skryté</b><span className="mu small">neponúkajú sa pri výdavku</span></div>
          <div className="card list">
            {hidden.map((c) => (
              <div key={c.id} className="rowi cl-row hid">
                {tile(c)}
                <div className="grow"><b className="mu">{c.label}</b><small>{meta(c)}</small></div>
                {canEdit && !draft && (
                  <>
                    <button className="btn soft sm" disabled={busy} onClick={() => void run(cats.map((x) => (x.id === c.id ? { ...x, hidden: false } : x)))}>
                      <Icon name="eye" size={15} /> Zobraziť
                    </button>
                    <button className="icon-btn" aria-label={`Upraviť ${c.label}`} onClick={() => setEditing(c)}><Icon name="edit" size={18} /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {msg && <div className="banner warn" style={{ marginTop: 12 }} role="alert"><Icon name="alert" size={16} /> {msg}</div>}

      {canEdit && !draft && (
        <>
          <button
            className="btn soft block"
            style={{ marginTop: 24 }}
            disabled={busy}
            onClick={async () => {
              if (await ask({ title: "Obnoviť predvolené kategórie?", text: "Vrátia sa ich pôvodné názvy, farby, ikony a poradie a skryté sa znova zobrazia. Vlastné kategórie ostanú.", yes: "Obnoviť" })) void run(restoreDefaults(cats));
            }}
          >
            <Icon name="reset" size={17} /> Obnoviť predvolené
          </button>
          <p className="mu small" style={{ margin: "6px 4px 0", textAlign: "center" }}>Zmeny kategórií vidia všetci v skupine a zapíšu sa do aktivity.</p>
        </>
      )}

      {editing && (
        <CategoryEditor
          group={group}
          category={editing === "new" ? undefined : editing}
          usage={editing === "new" ? 0 : categoryUsage(txs, editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  );
}
