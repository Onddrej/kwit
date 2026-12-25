"use client";

import { Icon } from "@/components/icons";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CategoryIcon, categoryTileStyle } from "@/components/CategoryIcon";
import "@/components/categories.css";
import { groupCategories, isBuiltin } from "@/lib/categories";
import { useState } from "react";
import { GroupColorPicker } from "@/components/GroupColorPicker";
import { PhotoPicker } from "@/components/PhotoPicker";
import { Header, Loading } from "@/components/ui";
import { ask } from "@/lib/ask";
import { computeBalances } from "@/lib/balances";
import { downloadText, transactionsCsv } from "@/lib/export";
import { S } from "@/lib/i18n";
import { cleanText, LIMITS } from "@/lib/limits";
import { copyText } from "@/lib/clipboard";
import { deleteGroup, forgetGroup, pendingCount, regenerateLink, setArchived, updateGroup, useData } from "@/lib/store";

export default function GroupSettings() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useData();
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  if (!group) return <main className="screen"><Header back="/" title={S.groupMissing} /></main>;

  const cats = groupCategories(group);
  const customCount = cats.filter((c) => !isBuiltin(c.id)).length;
  const hiddenCount = cats.filter((c) => c.hidden).length;
  const catMeta = [customCount ? S.settings.customCount(customCount) : "", hiddenCount ? S.settings.hiddenCount(hiddenCount) : ""].filter(Boolean).join(" · ");
  const link = group.token ?`${window.location.origin}/join/${group.token}` : "";
  const run = async (fn: () => Promise<unknown>) => {
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : S.settings.failed);
    }
  };

  const copy = async () => {
    await copyText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <main className="screen form">
      <Header back={`/groups/${id}`} title={S.groupPage.settings} />
      <PhotoPicker value={group.photo} name={group.name} onChange={(photo, photoThumb) => void run(() => updateGroup(id, { photo, photoThumb }))} />
      <div className="card">
        <div className="field">
          <label htmlFor="s-name">{S.title}</label>
          <input
            id="s-name"
            defaultValue={group.name}
            maxLength={LIMITS.group}
            onBlur={(e) => {
              const el = e.target;
              const n = cleanText(el.value);
              if (!n || n === group.name) {
                el.value = group.name;
                return;
              }
              setMsg("");
              // názov sa mení len s pripojením: pri neúspechu sa pole vráti k pôvodnému názvu
              void updateGroup(id, { name: n }).catch((err) => {
                el.value = group.name;
                setMsg(err instanceof Error ? err.message : S.settings.renameFailed);
              });
            }}
          />
        </div>
        <div className="field">
          <label>{S.currency}</label>
          <b>{group.currency}</b>
        </div>
      </div>
      <p className="mu small" style={{ margin: "8px 4px 0" }}>{S.settings.currencyHint(group.currency)}</p>

      <div className="sec"><b>{S.settings.color}</b></div>
      <GroupColorPicker name={group.name} value={group.color} onChange={(color) => void run(() => updateGroup(id, { color }))} />

      <div className="sec"><b>{S.settings.categories}</b></div>
      <Link href={`/groups/${id}/categories`} className="card rowi" style={{ borderRadius: "var(--r)", padding: 14 }}>
        <div className="grow">
          <div className="cat-strip" aria-hidden="true">
            {cats.filter((c) => !c.hidden).map((c) => <span key={c.id} style={categoryTileStyle(c)}><CategoryIcon name={c.icon} size={15} /></span>)}
          </div>
          <b>{S.settings.categoryCount(cats.filter((c) => !c.hidden).length)}</b>
          <div className="mu small">{(group.isOwner || !group.token) && !group.archived ? catMeta || S.settings.defaultSet : S.settings.adminEdits}</div>
        </div>
        <span className="mu"><Icon name={(group.isOwner || !group.token) && !group.archived ? "chev" : "lock"} size={18} /></span>
      </Link>

      {msg && <div className="banner warn" style={{ marginTop: 12 }} role="alert"><Icon name="alert" size={16} /> {msg}</div>}

      {link && (
        <>
          <div className="sec"><b>{S.settings.sharing}</b></div>
          <div className="card" style={{ padding: 14 }}>
            <p className="mu small" style={{ marginBottom: 8 }}>{S.settings.sharingText}</p>
            <div className="linkbox">{link}</div>
            <button className="btn block" style={{ marginTop: 10 }} onClick={() => void copy()}>{copied ? S.settings.linkCopied : S.settings.copyLink}</button>
            {group.isOwner && (
              <button
                className="btn soft block"
                style={{ marginTop: 8 }}
                onClick={async () => {
                  if (await ask({ title: S.settings.newLinkTitle, text: S.settings.newLinkText, yes: S.settings.newLinkYes })) void run(() => regenerateLink(id));
                }}
              >
                {S.settings.newLink}
              </button>
            )}
          </div>
        </>
      )}

      <div className="sec"><b>{S.settings.export}</b></div>
      <button
        className="btn soft block"
        onClick={() => downloadText(`${group.name.replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`, transactionsCsv(group, data.transactions.filter((t) => t.groupId === id)))}
      >
        {S.settings.downloadCsv}
      </button>

      {group.isOwner ? (
        <>
          <div className="sec"><b>{S.settings.admin}</b></div>
          <button
            className="btn ghost block"
            onClick={async () => {
              if (!group.archived) {
                const bal = computeBalances(group.members, data.transactions.filter((t) => t.groupId === id));
                const open = [...bal.values()].some((v) => v !== 0);
                const text = open ? S.settings.archiveDebts : S.settings.archiveText;
                if (!(await ask({ title: S.settings.archiveTitle, text, note: S.settings.archiveNote, yes: S.settings.archiveYes }))) return;
              }
              void run(async () => {
                await setArchived(id, !group.archived);
                if (!group.archived) router.replace("/");
              });
            }}
          >
            {group.archived ? S.settings.unarchive : S.settings.archive}
          </button>
          <p className="mu small" style={{ margin: "6px 4px 0" }}>{S.settings.archiveHint}</p>
          <button
            className="btn red block"
            style={{ marginTop: 16 }}
            onClick={async () => {
              const n = data.transactions.filter((t) => t.groupId === id).length;
              const text = S.settings.deleteText(group.name, n);
              if (await ask({ title: S.settings.deleteTitle, text, note: S.noUndo, yes: S.settings.delete, danger: true })) {
                void run(async () => {
                  await deleteGroup(id);
                  router.replace("/");
                });
              }
            }}
          >
            {S.settings.delete}
          </button>
        </>
      ) : (
        <button
          className="btn red block"
          style={{ marginTop: 24 }}
          onClick={async () => {
            const n = pendingCount(id);
            const text = n ? S.settings.forgetPending(n) : S.settings.forgetText;
            if (await ask({ title: S.settings.forgetTitle, text, yes: S.settings.forgetYes, danger: true })) {
              forgetGroup(id);
              router.replace("/");
            }
          }}
        >
          {S.settings.forget}
        </button>
      )}
    </main>
  );
}
