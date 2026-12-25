"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthorPicker } from "@/components/AuthorPicker";
import { Select } from "@/components/Select";
import { BubbleChart } from "@/components/BubbleChart";
import { CashSection } from "@/components/CashSection";
import { CategorySummary } from "@/components/CategorySummary";
import { groupCategories } from "@/lib/categories";
import { Icon } from "@/components/icons";
import { LogoMark } from "@/components/Logo";
import { ConfirmPayment } from "@/components/ConfirmPayment";
import { PaySheet } from "@/components/PaySheet";
import { MyBalanceCard, MyView, ScopePill, WhoAmICard } from "@/components/MyView";
import { Avatar, GroupCover, GroupPhoto, Header, Loading, TxRow } from "@/components/ui";
import { memberColor } from "@/lib/colors";
import { S } from "@/lib/i18n";
import { LIMITS, memberNameProblem } from "@/lib/limits";
import { fmt, fmtSigned, today, unit } from "@/lib/format";
import { MemberEditor } from "@/components/MemberEditor";
import { addMember, deleteTransaction, saveTransaction, setMe } from "@/lib/store";
import type { Payment } from "@/lib/types";
import { useTripScope } from "@/lib/tripScope";
import { useGroup } from "@/lib/useGroup";

type Tab = "balances" | "transactions" | "members";

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const view = useGroup(id);
  const scope = useTripScope();
  const [tab, setTab] = useState<Tab>("balances");
  const [toast, setToast] = useState<{ text: string; undo?: () => void; bad?: boolean } | null>(null);
  const [adding, setAdding] = useState(false);
  /** Zmeny členov a mazanie idú len s pripojením: neúspech sa ukáže ako upozornenie. */
  const failed = (e: unknown) => setToast({ text: e instanceof Error ? e.message : S.saveFailed, bad: true });
  const [memberFilter, setMemberFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | "expense" | "transfer">("");
  const [newMember, setNewMember] = useState("");
  const [memberError, setMemberError] = useState("");
  const [askAuthor, setAskAuthor] = useState<Payment | null>(null);
  const [confirm, setConfirm] = useState<Payment | null>(null);
  /** platba, pri ktorej je otvorené okno Zaplatiť (IBAN, QR) */
  const [paying, setPaying] = useState<Payment | null>(null);
  /** id člena, ktorého okno „Upraviť člena“ je otvorené */
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  if (view.loading) return <Loading />;
  if (!view.group)
    return (
      <main className="screen">
        <Header back="/" title={S.group} />
        <div className="card empty"><p className="mu">{S.groupPage.missing}</p><Link className="btn" href="/">{S.backToGroups}</Link></div>
      </main>
    );

  const { group, txs, all, balances, payments } = view;
  const u = unit(group.currency);
  const name = (mid: string) => group.members.find((m) => m.id === mid)?.name ?? "?";
  // zjednodušený pohľad má zmysel len pri skupine s viac než jedným členom
  const multi = group.members.length > 1;
  const mine = multi && scope === "mine";
  const editMember = group.members.find((m) => m.id === editing);

  // `picked`: práve vybraný člen z okna „Kto si?" (group.meId sa v tomto rendri ešte nestihlo zmeniť)
  const record = (p: Payment, picked?: string) => {
    if (!group.meId && !picked) {
      setAskAuthor(p);
      return;
    }
    const txId = saveTransaction({
      groupId: group.id,
      type: "transfer",
      category: "settlement",
      title: `${name(p.from)} → ${name(p.to)}`,
      date: today(),
      amount: p.amount,
      payers: [{ memberId: p.from, amount: p.amount }],
      splitMode: "exact",
      shares: [{ memberId: p.to, value: p.amount }],
    });
    setToast({ text: S.groupPage.recorded(`${fmt(p.amount)} ${u}`), undo: () => void deleteTransaction(txId).catch(failed) });
  };

  const filtered = txs.filter(
    (t) =>
      (!typeFilter || t.type === typeFilter) &&
      (!memberFilter || t.payers.some((p) => p.memberId === memberFilter) || t.shares.some((s) => s.memberId === memberFilter && s.value > 0)),
  );
  const filteredSum = filtered.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0);

  return (
    <main className="screen">
      {group.photo ? (
        <GroupCover
          group={group}
          back="/"
          subtitle={`${S.members(group.members.length)} · ${group.currency}`}
          right={<Link href={`/groups/${group.id}/settings`} aria-label={S.groupPage.settings} style={{ display: "grid", placeItems: "center", width: "100%", height: "100%" }}><Icon name="settings" /></Link>}
        />
      ) : (
        <Header
          back="/"
          left={<GroupPhoto group={group} />}
          title={
            <div style={{ minWidth: 0 }}>
              <div className="big ellip" style={{ fontSize: "var(--fs-xl)" }}>{group.name}</div>
              <div className="mu small">{S.members(group.members.length)} · {group.currency}</div>
            </div>
          }
          right={<Link href={`/groups/${group.id}/settings`} className="icon-btn" aria-label={S.groupPage.settings}><Icon name="settings" /></Link>}
        />

      )}

      {group.archived && <div className="banner info" style={{ marginBottom: 10 }}>{S.groupPage.archived}</div>}

      {multi && (
        <>
          {group.meId && <MyBalanceCard group={group} balance={balances.get(group.meId) ?? 0} />}
          <ScopePill />
          {!group.meId && mine && <WhoAmICard group={group} />}
        </>
      )}

      {mine && group.meId && <MyView group={group} txs={txs} payments={payments} archived={group.archived} onRecord={setConfirm} onPay={setPaying} />}
      {mine && group.meId && <CashSection group={group} all={all} />}

      {!mine && (
        <>
        <div className="seg" role="tablist">
          {([["balances", S.groupPage.balances], ["transactions", S.groupPage.entries], ["members", S.groupPage.members]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>

        {tab === "balances" && (
          <>
            <div className="card" style={{ marginTop: 10, padding: "10px 10px 12px" }}>
              <BubbleChart members={group.members} balances={balances} groupName={group.name} groupColor={group.color} />
            </div>

            <div className="sec"><b>{S.groupPage.suggested}</b><span className="mu small">{payments.length ? S.groupPage.payments(payments.length) : ""}</span></div>
            {payments.length ? (
              <div className="card list">
                {payments.map((p) => (
                  <div key={p.from + p.to} className="rowi pay-row">
                    <Avatar name={name(p.from)} small color={memberColor(group, p.from)} />
                    <div className="pay-main">
                      <div className="pay-names"><b>{name(p.from)}</b><span className="mu">→</span><b>{name(p.to)}</b></div>
                      <span className="amt pill pos">{fmt(p.amount)} {u}</span>
                    </div>
                    {group.members.find((m) => m.id === p.to)?.iban && (
                      <button className="btn sm soft" aria-label={S.groupPage.ibanQrFor(name(p.to))} title={S.groupPage.ibanQr} onClick={() => setPaying(p)}><Icon name="bank" size={16} /></button>
                    )}
                    {!group.archived && <button className="btn sm" onClick={() => setConfirm(p)}>{S.groupPage.record}</button>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="card" style={{ padding: 14, display: "flex", alignItems: "center", gap: 12 }}><LogoMark anim="settled-once" tone="green" size={32} /><span className="mu">{S.groupPage.nobodyOwes}</span></div>
            )}

<CashSection group={group} all={all} />

            <CategorySummary txs={txs} currency={group.currency} name={group.name} categories={groupCategories(group)} members={group.members} tools={false} />

            <div className="sec"><b>{S.groupPage.latest}</b>{txs.length > 5 && <button className="mu small" onClick={() => setTab("transactions")}>{S.groupPage.allEntries(txs.length)}</button>}</div>
            {txs.length ? (
              <>
                <div className="card list">{txs.slice(0, 5).map((t) => <TxRow key={t.id} tx={t} members={group.members} currency={group.currency} categories={groupCategories(group)} href={`/groups/${group.id}/tx/${t.id}`} />)}</div>
                {txs.length > 5 && <button className="btn soft block" style={{ marginTop: 10 }} onClick={() => setTab("transactions")}>{S.groupPage.showEntries}</button>}
              </>
            ) : (
              <div className="card empty"><p className="mu">{S.groupPage.empty}</p></div>
            )}

            <div className="sec"><b>{S.groupPage.members}</b>{group.members.length > 3 && <button className="mu small" onClick={() => setTab("members")}>{S.groupPage.allMembers(group.members.length)}</button>}</div>
            <div className="card list">
              {[...group.members]
                .sort((x, y) => Math.abs(balances.get(y.id) ?? 0) - Math.abs(balances.get(x.id) ?? 0))
                .slice(0, 3)
                .map((m) => {
                  const b = balances.get(m.id) ?? 0;
                  return (
                    <button key={m.id} className="rowi" onClick={() => setTab("members")}>
                      <Avatar name={m.name} color={memberColor(group, m.id)} />
                      <div className="grow"><div className="tx-head"><b className="clamp2">{m.name}</b>{group.meId === m.id && <span className="tag">{S.you}</span>}</div></div>
                      <span className={`amt pill ${b > 0 ? "pos" : b < 0 ? "neg" : "mu"}`}>{fmtSigned(b)} {u}</span>
                    </button>
                  );
                })}
            </div>
            {group.members.length > 3 && <button className="btn soft block" style={{ marginTop: 10 }} onClick={() => setTab("members")}>{S.groupPage.showMembers}</button>}
          </>
        )}

        {tab === "transactions" && (
          <>
            <div className="chips" style={{ margin: "10px 0 2px" }}>
              <Select
                ariaLabel={S.groupPage.filterMember}
                value={memberFilter}
                onChange={setMemberFilter}
                options={[{ value: "", label: S.groupPage.everyone }, ...group.members.map((m) => ({ value: m.id, label: m.name }))]}
              />
              <Select
                ariaLabel={S.groupPage.filterType}
                value={typeFilter}
                onChange={(v) => setTypeFilter(v as typeof typeFilter)}
                options={[{ value: "", label: S.groupPage.bothTypes }, { value: "expense", label: S.groupPage.onlyExpenses }, { value: "transfer", label: S.groupPage.onlyTransfers }]}
              />
            </div>
            <div className="sec"><b>{S.entries(filtered.length)}</b><span className="mu small">{S.groupPage.expensesTotal} {fmt(filteredSum)} {u}</span></div>
            {filtered.length ? (
              <div className="card list">{filtered.map((t) => <TxRow key={t.id} tx={t} members={group.members} currency={group.currency} categories={groupCategories(group)} href={`/groups/${group.id}/tx/${t.id}`} />)}</div>
            ) : (
              <div className="card empty"><p className="mu">{S.groupPage.nothing}</p></div>
            )}
          </>
        )}

        {tab === "members" && (
          <>
            <div className="card list" style={{ marginTop: 10 }}>
              {group.members.map((m) => {
                const b = balances.get(m.id) ?? 0;
                const isMe = group.meId === m.id;
                return (
                  <div key={m.id} className="rowi">
                    <Avatar name={m.name} color={memberColor(group, m.id)} />
                    <div className="grow">
                      <div className="tx-head"><b className="clamp2">{m.name}</b>{isMe && <span className="tag">{S.you}</span>}</div>
                      <div className={`small tn ${b > 0 ? "pos" : b < 0 ? "neg" : "mu"}`} style={{ marginTop: 2 }}>{fmtSigned(b)} {u}</div>
                    </div>
                    {/* kým appka nevie, kto si, dá sa to povedať priamo tu; potom už len v okne ceruzky */}
                    {!group.meId && <button className="btn sm soft" onClick={() => setMe(group.id, m.id)}>{S.groupPage.thisIsMe}</button>}
                    {!group.archived && (
                      <button className="icon-btn mu" aria-label={S.groupPage.editMember(m.name)} onClick={() => setEditing(m.id)}><Icon name="edit" size={18} /></button>
                    )}
                  </div>
                );
              })}
            </div>
            {!group.archived && <form
              className="card field"
              style={{ marginTop: 12 }}
              onSubmit={(e) => {
                e.preventDefault();
                const p = group.members.length >= LIMITS.members ? S.limit.maxMembers(LIMITS.members) : memberNameProblem(newMember, group.members.map((m) => m.name));
                setMemberError(p);
                if (p) return;
                setAdding(true);
                void addMember(group.id, newMember)
                  .then(() => setNewMember(""))
                  .catch((err) => setMemberError(err instanceof Error ? err.message : S.who.addFailed))
                  .finally(() => setAdding(false));
              }}
            >
              <label htmlFor="new-m">{S.groupPage.newMember}</label>
              <input id="new-m" value={newMember} maxLength={LIMITS.member} onChange={(e) => { setNewMember(e.target.value); setMemberError(""); }} placeholder={S.groupPage.memberPlaceholder} enterKeyHint="done" aria-invalid={!!memberError} />
              <button className="btn sm" type="submit" disabled={!newMember.trim() || adding}>{adding ? S.adding : S.add}</button>
            </form>}
            {memberError && <div className="banner warn" style={{ marginTop: 8 }} role="alert"><Icon name="alert" size={16} /> {memberError}</div>}
          </>
        )}
        </>
      )}

      {confirm && (
        <ConfirmPayment
          group={group}
          payment={confirm}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const p = confirm;
            setConfirm(null);
            record(p);
          }}
        />
      )}

      {paying && (
        <PaySheet
          group={group}
          payment={paying}
          archived={group.archived}
          onClose={() => setPaying(null)}
          onPaid={() => {
            const p = paying;
            setPaying(null);
            record(p);
          }}
        />
      )}

      {editMember && !group.archived && (
        <MemberEditor
          key={editMember.id}
          group={group}
          member={editMember}
          balance={balances.get(editMember.id) ?? 0}
          txCount={all.filter((t) => t.payers.some((p) => p.memberId === editMember.id) || t.shares.some((s) => s.memberId === editMember.id)).length}
          onClose={() => setEditing(null)}
        />
      )}

      {askAuthor && (
        <AuthorPicker
          group={group}
          onPick={(memberId) => {
            const p = askAuthor;
            setAskAuthor(null);
            record(p, memberId);
          }}
          onCancel={() => setAskAuthor(null)}
        />
      )}

      {toast && (
        <div className={`banner ${toast.bad ? "warn" : "ok"} toast`} role="status" style={{ position: "fixed", left: 16, right: 16, bottom: 100, maxWidth: 448, margin: "0 auto", boxShadow: "var(--sh)", zIndex: 30 }}>
          <Icon name={toast.bad ? "alert" : "check"} size={18} /> <span style={{ flex: 1 }}>{toast.text}</span>
          {toast.undo && <button style={{ fontWeight: 700, color: "var(--ac-dk)" }} onClick={() => { toast.undo?.(); setToast(null); }}>{S.groupPage.undo}</button>}
        </div>
      )}
    </main>
  );
}
