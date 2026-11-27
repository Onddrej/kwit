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
import { computeBalances } from "@/lib/balances";
import { downloadText, transactionsCsv } from "@/lib/export";
import { cleanText, LIMITS } from "@/lib/limits";
import { plural } from "@/lib/format";
import { copyText } from "@/lib/clipboard";
import { formatCode } from "@/lib/invite";
import { deleteGroup, forgetGroup, pendingCount, regenerateLink, setArchived, updateGroup, useData } from "@/lib/store";

export default function GroupSettings() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useData();
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState<false | "link" | "code">(false);
  if (!data) return <Loading />;
  const group = data.groups.find((g) => g.id === id);
  if (!group) return <main className="screen"><Header back="/" title="Skupina neexistuje" /></main>;

  const cats = groupCategories(group);
  const customCount = cats.filter((c) => !isBuiltin(c.id)).length;
  const hiddenCount = cats.filter((c) => c.hidden).length;
  const catMeta = [customCount ? plural(customCount, "vlastná", "vlastné", "vlastných") : "", hiddenCount ? plural(hiddenCount, "skrytá", "skryté", "skrytých") : ""].filter(Boolean).join(" · ");
  const link = group.token ?`${window.location.origin}/join/${group.token}` : "";
  const run = async (fn: () => Promise<unknown>) => {
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nepodarilo sa.");
    }
  };

  const copy = async (what: "link" | "code") => {
    await copyText(what === "link" ? link : formatCode(group.code ?? ""));
    setCopied(what);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <main className="screen form">
      <Header back={`/groups/${id}`} title="Nastavenia skupiny" />
      <PhotoPicker value={group.photo} name={group.name} onChange={(photo) => void run(() => updateGroup(id, { photo }))} />
      <div className="card">
        <div className="field">
          <label htmlFor="s-name">Názov</label>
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
                setMsg(err instanceof Error ? err.message : "Názov sa nepodarilo zmeniť.");
              });
            }}
          />
        </div>
        <div className="field">
          <label>Mena</label>
          <b>{group.currency}</b>
        </div>
      </div>
      <p className="mu small" style={{ margin: "8px 4px 0" }}>Mena skupiny sa po založení nemení. Výdavok zadaný v inej mene sa hneď prepočíta na {group.currency}.</p>

      <div className="sec"><b>Farba skupiny</b></div>
      <GroupColorPicker name={group.name} value={group.color} onChange={(color) => void run(() => updateGroup(id, { color }))} />

      <div className="sec"><b>Kategórie výdavkov</b></div>
      <Link href={`/groups/${id}/categories`} className="card rowi" style={{ borderRadius: "var(--r)", padding: 14 }}>
        <div className="grow">
          <div className="cat-strip" aria-hidden="true">
            {cats.filter((c) => !c.hidden).map((c) => <span key={c.id} style={categoryTileStyle(c)}><CategoryIcon name={c.icon} size={15} /></span>)}
          </div>
          <b>{plural(cats.filter((c) => !c.hidden).length, "kategória", "kategórie", "kategórií")}</b>
          <div className="mu small">{(group.isOwner || !group.token) && !group.archived ? catMeta || "predvolená sada" : "upravuje správca"}</div>
        </div>
        <span className="mu"><Icon name={(group.isOwner || !group.token) && !group.archived ? "chev" : "lock"} size={18} /></span>
      </Link>

      {msg && <div className="banner warn" style={{ marginTop: 12 }} role="alert"><Icon name="alert" size={16} /> {msg}</div>}

      {link && (
        <>
          <div className="sec"><b>Zdieľanie</b></div>
          <div className="card" style={{ padding: 14 }}>
            <p className="mu small" style={{ marginBottom: 8 }}>Kto má tento odkaz alebo kód, môže skupinu pozerať aj upravovať. Pošli ho členom skupiny.</p>
            <div className="linkbox">{link}</div>
            <button className="btn block" style={{ marginTop: 10 }} onClick={() => void copy("link")}>{copied === "link" ? "✓ Odkaz skopírovaný" : "Kopírovať odkaz"}</button>
            {group.code && (
              <>
                <div className="code-row">
                  <div className="grow">
                    <div className="mu small">Kód skupiny</div>
                    <b className="code-val">{formatCode(group.code)}</b>
                  </div>
                  <button className="btn soft sm" onClick={() => void copy("code")}>{copied === "code" ? "✓ Skopírovaný" : "Kopírovať"}</button>
                </div>
                <p className="mu small" style={{ marginTop: 6 }}>Kód sa zadáva v appke cez Pripojiť sa ku skupine. Hodí sa, keď si niekto Kwit nainštaloval na plochu a odkaz sa mu otvára v prehliadači.</p>
              </>
            )}
            {group.isOwner && (
              <button
                className="btn soft block"
                style={{ marginTop: 8 }}
                onClick={() => {
                  if (confirm("Vygenerovať nový odkaz a kód? Starý odkaz aj kód prestanú platiť a ostatní budú musieť dostať nové.")) void run(() => regenerateLink(id));
                }}
              >
                Vygenerovať nový odkaz a kód
              </button>
            )}
          </div>
        </>
      )}

      <div className="sec"><b>Export</b></div>
      <button
        className="btn soft block"
        onClick={() => downloadText(`${group.name.replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`, transactionsCsv(group, data.transactions.filter((t) => t.groupId === id)))}
      >
        Stiahnuť transakcie ako CSV
      </button>

      {group.isOwner ? (
        <>
          <div className="sec"><b>Správca</b></div>
          <button
            className="btn ghost block"
            onClick={() => {
              if (!group.archived) {
                const bal = computeBalances(group.members, data.transactions.filter((t) => t.groupId === id));
                const open = [...bal.values()].some((v) => v !== 0);
                const text = open
                  ? "V skupine sú nevyrovnané dlhy. Archivovať aj tak? Bude len na čítanie a nepočíta sa do tvojho celkového zostatku."
                  : "Archivovať skupinu? Bude len na čítanie a presunie sa do archívu.";
                if (!confirm(text)) return;
              }
              void run(async () => {
                await setArchived(id, !group.archived);
                if (!group.archived) router.replace("/");
              });
            }}
          >
            {group.archived ? "Obnoviť z archívu" : "Archivovať skupinu"}
          </button>
          <p className="mu small" style={{ margin: "6px 4px 0" }}>Archivovaná skupina je len na čítanie, nikto do nej nemôže pridávať ani upravovať.</p>
          <button
            className="btn red block"
            style={{ marginTop: 16 }}
            onClick={() => {
              if (confirm(`Naozaj zmazať skupinu „${group.name}“ aj so všetkými transakciami pre všetkých?`)) {
                void run(async () => {
                  await deleteGroup(id);
                  router.replace("/");
                });
              }
            }}
          >
            Zmazať skupinu
          </button>
        </>
      ) : (
        <button
          className="btn red block"
          style={{ marginTop: 24 }}
          onClick={() => {
            const n = pendingCount(id);
            const text = n
              ? `Na odoslanie ešte čaká ${plural(n, "zmena", "zmeny", "zmien")} v tejto skupine. Ak ju odstrániš teraz, stratia sa. Odstrániť aj tak?`
              : "Odstrániť skupinu z tohto zariadenia? Vrátiš sa k nej cez odkaz.";
            if (confirm(text)) {
              forgetGroup(id);
              router.replace("/");
            }
          }}
        >
          Odstrániť zo zariadenia
        </button>
      )}
    </main>
  );
}
