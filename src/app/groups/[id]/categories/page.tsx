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
import { S } from "@/lib/i18n";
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
  if (!group) return <main className="screen"><Header back="/" title={S.groupMissing} /></main>;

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
      setMsg(e instanceof Error ? e.message : S.cat.saveFailed);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const meta = (c: Category) => {
    const n = categoryUsage(txs, c.id);
    return n ? S.expenses(n) : S.cat.unused;
  };
  const badge = (c: Category) => (!isBuiltin(c.id) ? <span className="tag ok">{S.cat.customTag}</span> : isDefaultLook(c) ? null : <span className="tag">{S.cat.changedTag}</span>);
  const tile = (c: Category) => <span className="cl-tile" style={categoryTileStyle(c)}><CategoryIcon name={c.icon} size={19} /></span>;

  return (
    <main className="screen form">
      <Header back={`/groups/${id}/settings`} title={S.cat.pageTitle} />
      {canEdit ? (
        <p className="mu small" style={{ margin: "0 4px 4px" }}>{S.cat.pageText}</p>
      ) : (
        <div className="cl-lock"><Icon name="lock" size={16} />{group.archived ? S.cat.lockedArchived : S.cat.lockedAdmin}</div>
      )}

      <div className="sec">
        <b>{S.cat.offered}</b>
        {canEdit && visible.length > 1 && (
          draft ? (
            <span style={{ display: "flex", gap: 12 }}>
              <button className="mu small" onClick={() => setDraft(null)} disabled={busy}>{S.cancel}</button>
              <button className="small" style={{ color: "var(--ac)", fontWeight: 700 }} disabled={busy} onClick={() => void run(draft).then((ok) => ok && setDraft(null))}>{busy ? S.saving : S.done}</button>
            </span>
          ) : (
            <button className="small" style={{ color: "var(--ac)", fontWeight: 700 }} onClick={() => setDraft([...cats])}>{S.cat.sort}</button>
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
                  <button aria-label={S.cat.up(c.label)} disabled={i === 0} onClick={() => setDraft(moveCategory(draft, c.id, -1))}><Icon name="chevu" size={18} /></button>
                  <button aria-label={S.cat.down(c.label)} disabled={i === visible.length - 1} onClick={() => setDraft(moveCategory(draft, c.id, 1))}><Icon name="chevd" size={18} /></button>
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
            <Icon name="plus" size={18} /> {S.cat.add}
          </button>
          {full && <p className="mu small" style={{ margin: "6px 4px 0", textAlign: "center" }}>{S.cat.full(LIMITS.categories)}</p>}
        </>
      )}

      {hidden.length > 0 && (
        <>
          <div className="sec"><b>{S.cat.hiddenHead}</b><span className="mu small">{S.cat.hiddenText}</span></div>
          <div className="card list">
            {hidden.map((c) => (
              <div key={c.id} className="rowi cl-row hid">
                {tile(c)}
                <div className="grow"><b className="mu">{c.label}</b><small>{meta(c)}</small></div>
                {canEdit && !draft && (
                  <>
                    <button className="btn soft sm" disabled={busy} onClick={() => void run(cats.map((x) => (x.id === c.id ? { ...x, hidden: false } : x)))}>
                      <Icon name="eye" size={15} /> {S.cat.show}
                    </button>
                    <button className="icon-btn" aria-label={S.cat.editOf(c.label)} onClick={() => setEditing(c)}><Icon name="edit" size={18} /></button>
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
              if (await ask({ title: S.cat.restoreTitle, text: S.cat.restoreText, yes: S.cat.restoreYes })) void run(restoreDefaults(cats));
            }}
          >
            <Icon name="reset" size={17} /> {S.cat.restore}
          </button>
          <p className="mu small" style={{ margin: "6px 4px 0", textAlign: "center" }}>{S.cat.pageHint}</p>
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
