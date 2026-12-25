"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "./icons";
import "./addflow.css";
import { Popover } from "./Popover";
import { GroupPhoto } from "./ui";
import { sortGroups } from "@/lib/groupOrder";
import { useGroupOrder } from "@/lib/groupOrderStore";
import { S } from "@/lib/i18n";
import { fold, getRecentGroups, rememberGroup } from "@/lib/recentGroups";
import { useData } from "@/lib/store";
import { usesCash } from "@/lib/cash";

/**
 * Tlačidlo plus: menu Nový výdavok, Nový prevod, Nová skupina.
 * V skupine (groupId) sa pridáva do nej, inak sa použije naposledy použitá a dá sa zmeniť výberom s hľadaním.
 */
export function AddMenu({ groupId }: { groupId?: string }) {
  const data = useData();
  const order = useGroupOrder();
  const btn = useRef<HTMLButtonElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [view, setView] = useState<"menu" | "pick">("menu");
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);

  const groups = sortGroups(data?.groups ?? [], order).filter((g) => !g.archived);
  const fixed = groupId ? groups.find((g) => g.id === groupId) : undefined;
  const current = fixed ?? groups.find((g) => g.id === picked) ?? groups.find((g) => g.id === recent[0]) ?? groups[0];
  const canPick = !fixed && groups.length > 1;

  const close = () => {
    setRect(null);
    setView("menu");
    setQ("");
  };
  const go = () => {
    if (current) rememberGroup(current.id);
    close();
  };

  const query = fold(q.trim());
  const match = groups.filter((g) => !query || fold(g.name).includes(query));
  const recentGroups = recent.map((id) => groups.find((g) => g.id === id)).filter((g): g is (typeof groups)[number] => !!g && (!query || fold(g.name).includes(query))).slice(0, 3);
  const item = (g: (typeof groups)[number]) => (
    <button key={g.id} type="button" className="am-item" onClick={() => { setPicked(g.id); setView("menu"); setQ(""); }}>
      <GroupPhoto group={g} size={30} />
      <span className="grow ellip">{g.name}</span>
      {g.id === current?.id && <Icon name="check" size={16} />}
    </button>
  );

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="fab"
        aria-label={S.add}
        aria-haspopup="dialog"
        aria-expanded={rect !== null}
        onClick={() => {
          setRecent(getRecentGroups());
          setRect(btn.current?.getBoundingClientRect() ?? null);
        }}
      >
        <Icon name="plus" />
      </button>
      <Popover rect={rect} onClose={close} align="left" estH={view === "pick" ? 380 : 370} label={S.add}>
        <div className="am">
          {view === "menu" ? (
            <>
              {current && (
                canPick ? (
                  <button type="button" className="am-grp" onClick={() => setView("pick")}>
                    <GroupPhoto group={current} size={30} />
                    <span className="grow ellip"><small>{S.addMenu.toGroup}</small><b>{current.name}</b></span>
                    <span className="am-chg">{S.addMenu.change}</span>
                  </button>
                ) : (
                  <div className="am-grp fixed">
                    <GroupPhoto group={current} size={30} />
                    <span className="grow ellip"><small>{S.group}</small><b>{current.name}</b></span>
                  </div>
                )
              )}
              {current && (
                <>
                  <Link className="am-act" href={`/groups/${current.id}/tx/new`} onClick={go}>
                    <i className="am-ic ex"><Icon name="plus" size={20} /></i>
                    <span><b>{S.addMenu.expense}</b><small>{S.addMenu.expenseText}</small></span>
                  </Link>
                  <Link className="am-act" href={`/groups/${current.id}/tx/new?type=transfer`} onClick={go}>
                    <i className="am-ic tr"><Icon name="swap" size={20} /></i>
                    <span><b>{S.addMenu.transfer}</b><small>{S.addMenu.transferText}</small></span>
                  </Link>
                  {usesCash(current, (data?.transactions ?? []).filter((t) => t.groupId === current.id)) && (
                    <Link className="am-act" href={`/groups/${current.id}/tx/new?type=withdrawal`} onClick={go}>
                      <i className="am-ic tr"><Icon name="cash" size={20} /></i>
                      <span><b>{S.withdrawal}</b><small>{S.addMenu.cashText}</small></span>
                    </Link>
                  )}
                </>
              )}
              <Link className="am-act" href="/groups/new" onClick={close}>
                <i className="am-ic gr"><Icon name="users" size={20} /></i>
                <span><b>{S.addMenu.group}</b><small>{S.addMenu.groupText}</small></span>
              </Link>
            </>
          ) : (
            <>
              <button type="button" className="am-back" onClick={() => { setView("menu"); setQ(""); }}>
                <Icon name="back" size={16} /> {S.back}
              </button>
              {groups.length > 6 && <input className="am-q" placeholder={S.addMenu.search} value={q} onChange={(e) => setQ(e.target.value)} aria-label={S.addMenu.search} autoComplete="off" />}
              <div className="am-list">
                {!query && recentGroups.length > 0 && (
                  <>
                    <div className="am-h">{S.addMenu.recent}</div>
                    {recentGroups.map(item)}
                  </>
                )}
                <div className="am-h">{query ? S.addMenu.found : S.addMenu.all(groups.length)}</div>
                {match.length ? match.map(item) : <div className="am-h" style={{ textTransform: "none", letterSpacing: 0 }}>{S.nothingFound}</div>}
              </div>
            </>
          )}
        </div>
      </Popover>
    </>
  );
}
