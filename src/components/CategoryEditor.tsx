"use client";

import { useState } from "react";
import { CategoryIcon, categoryTileStyle } from "./CategoryIcon";
import { Icon } from "./icons";
import { Sheet } from "./Sheet";
import "./categories.css";
import { addCategory, CATEGORY_PALETTE, categoryLabelProblem, findCategory, groupCategories, isBuiltin, newCategoryId, OTHER } from "@/lib/categories";
import { underWhite } from "@/lib/colors";
import { S } from "@/lib/i18n";
import { ICON_GROUPS, searchIcons, suggestIcons } from "@/lib/iconSearch";
import { cleanText, LIMITS } from "@/lib/limits";
import { saveCategories } from "@/lib/store";
import type { Category, Group } from "@/lib/types";

/**
 * Okno „Nová kategória“ / „Upraviť kategóriu“ (len správca): názov, farba, ikona s vyhľadávaním a pri existujúcej
 * kategórii skrytie alebo zmazanie. `usage` je počet výdavkov s touto kategóriou. Ukladá sa hneď na server.
 */
export function CategoryEditor({ group, category, usage = 0, onClose, onSaved }: { group: Group; category?: Category; usage?: number; onClose: () => void; onSaved?: (id: string) => void }) {
  const cats = groupCategories(group);
  const isNew = !category;
  const firstFree = CATEGORY_PALETTE.find((p) => !cats.some((c) => c.color === p.color))?.color ?? CATEGORY_PALETTE[14].color;
  const [label, setLabel] = useState(category?.label ?? "");
  const [color, setColor] = useState(category?.color ?? firstFree);
  const [icon, setIcon] = useState(category?.icon ?? "star");
  // kým si správca ikonu nevyberie sám, nová kategória dostane prvú navrhnutú podľa názvu
  const [iconPicked, setIconPicked] = useState(!isNew);
  const [query, setQuery] = useState("");
  const [touched, setTouched] = useState(!isNew);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const labelProblem = categoryLabelProblem(label, cats, category?.id);
  const other = findCategory(cats, OTHER);
  const builtin = category ? isBuiltin(category.id) : false;
  const locked = category?.id === OTHER;
  const preview: Category = { id: category?.id ?? "new", label: cleanText(label) || S.title, icon, color };

  const run = async (next: Category[], moved: string[] = [], savedId?: string) => {
    setBusy(true);
    setProblem("");
    try {
      await saveCategories(group.id, next, moved);
      if (savedId) onSaved?.(savedId);
      onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : S.cat.saveFailed);
      setBusy(false);
    }
  };

  const save = () => {
    setTouched(true);
    if (labelProblem) return;
    const clean = { label: cleanText(label), icon, color };
    if (category) {
      if (clean.label === category.label && icon === category.icon && color === category.color) return onClose();
      void run(cats.map((c) => (c.id === category.id ? { ...c, ...clean } : c)));
    } else {
      const id = newCategoryId();
      void run(addCategory(cats, { id, ...clean }), [], id);
    }
  };

  // farba ani ikona novej kategórie sa bez názvu nerátajú, tie sa predvyplnia samy
  const dirty = category ? cleanText(label) !== category.label || icon !== category.icon || color !== category.color : cleanText(label) !== "";

  const changeLabel = (v: string) => {
    setLabel(v);
    setTouched(true);
    if (!iconPicked) setIcon(suggestIcons(v, 1)[0] ?? "star");
  };

  const info = isNew
    ? S.cat.infoNew
    : locked
      ? S.cat.infoOther
      : builtin
        ? S.cat.infoBuiltin
        : usage
          ? S.cat.infoUsed(usage, other.label)
          : S.cat.infoUnused;

  const q = query.trim();
  const results = q ? searchIcons(q) : [];
  const suggested = !q && cleanText(label) ? suggestIcons(label) : [];
  const iconButton = (name: string) => (
    <button
      key={name}
      type="button"
      className="ce-ic"
      aria-pressed={name === icon}
      aria-label={S.cat.iconOf(name)}
      title={name}
      style={name === icon ? { background: underWhite(color), color: "#fff" } : undefined}
      onClick={() => {
        setIcon(name);
        setIconPicked(true);
      }}
    >
      <CategoryIcon name={name} size={20} />
    </button>
  );

  return (
    <Sheet title={isNew ? S.cat.newTitle : S.cat.editTitle} dirty={dirty} busy={busy} onClose={onClose} onSubmit={save}>

      <div className="ce-preview" aria-hidden="true">
        <span className="ce-tile" style={categoryTileStyle({ color })}><CategoryIcon name={icon} size={30} /></span>
        <span className="catchip" aria-pressed="true" style={{ background: underWhite(color) }}><CategoryIcon name={icon} size={16} />{preview.label}</span>
      </div>

      <div className="field me-box">
        <label htmlFor="ce-name">{S.title}</label>
        <input id="ce-name" value={label} maxLength={LIMITS.category} placeholder={S.cat.placeholder} autoComplete="off" data-autofocus={isNew ? "" : undefined} enterKeyHint="done"
          onChange={(e) => changeLabel(e.target.value)} aria-invalid={touched && !!labelProblem} />
      </div>
      {touched && labelProblem && <p className="ce-err" role="alert">{labelProblem}</p>}

      <div className="f-lab ce-lab">{S.cat.color}</div>
      <div className="ce-colors" role="radiogroup" aria-label={S.cat.color}>
        {CATEGORY_PALETTE.map((p, i) => {
          const name = S.palette[i];
          const owner = cats.find((c) => c.id !== category?.id && c.color === p.color);
          return (
            <button key={p.color} type="button" role="radio" aria-checked={p.color === color} className={`ce-sw${owner ? " used" : ""}`}
              style={{ background: p.color, color: p.color }} aria-label={owner ? S.cat.colorUsed(name, owner.label) : name} title={owner ? S.cat.colorUsedTip(name, owner.label) : name}
              onClick={() => setColor(p.color)}>
              {p.color === color && <span style={{ color: "#fff", display: "flex" }}><Icon name="check" size={16} stroke={3} /></span>}
            </button>
          );
        })}
      </div>
      {cats.some((c) => c.id !== category?.id && c.color === color) && <p className="mu small ce-hint">{S.cat.colorHint}</p>}

      <div className="f-lab ce-lab">{S.cat.icon}</div>
      <div className="ce-search">
        <Icon name="search" size={18} />
        <input id="ce-icon-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={S.cat.searchPlaceholder} autoComplete="off" aria-label={S.cat.search} />
        {q && <button type="button" aria-label={S.cat.clearSearch} onClick={() => setQuery("")}><Icon name="close" size={16} /></button>}
      </div>
      {q ? (
        results.length ? (
          <>
            <div className="ce-igroup"><span>{S.cat.results}</span><span>{S.cat.icons(results.length)}</span></div>
            <div className="ce-icons">{results.map(iconButton)}</div>
          </>
        ) : (
          <p className="ce-empty">{S.cat.noIcon(q)}</p>
        )
      ) : (
        <>
          {suggested.length > 0 && (
            <>
              <div className="ce-igroup"><span>{S.cat.byName(cleanText(label))}</span></div>
              <div className="ce-icons">{suggested.map(iconButton)}</div>
            </>
          )}
          {ICON_GROUPS.map((g, i) => (
            <div key={i}>
              <div className="ce-igroup"><span>{S.iconGroups[i]}</span></div>
              <div className="ce-icons">{g.icons.map(([name]) => iconButton(name))}</div>
            </div>
          ))}
        </>
      )}

      <div className="ce-note">{info}</div>

      {confirmDelete && category && (
        <div className="ce-confirm" role="alert">
          <b>{S.cat.deleteTitle(category.label)}</b>
          <div className="mu small">
            {usage ? S.cat.deleteUsed(usage, other.label) : S.cat.deleteUnused}
          </div>
          <div className="ce-acts">
            <button type="button" className="btn soft" onClick={() => setConfirmDelete(false)} disabled={busy}>{S.cat.keep}</button>
            <button type="button" className="btn red" disabled={busy} onClick={() => void run(cats.filter((c) => c.id !== category.id), usage ? [category.id] : [])}>
              {busy ? S.deleting : usage ? S.cat.moveAndDelete : S.delete}
            </button>
          </div>
        </div>
      )}

      {problem && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}

      <div className="ce-acts">
        {category && !locked && (
          <button type="button" className="btn soft" disabled={busy} onClick={() => void run(cats.map((c) => (c.id === category.id ? { ...c, hidden: !category.hidden } : c)))}>
            <Icon name={category.hidden ? "eye" : "eyeoff"} size={17} /> {category.hidden ? S.cat.show : S.cat.hide}
          </button>
        )}
        {category && !builtin && !confirmDelete && (
          <button type="button" className="btn red" disabled={busy} onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" size={17} /> {S.delete}
          </button>
        )}
        <button type="submit" className="btn" disabled={busy || (touched && !!labelProblem)}>{busy && !confirmDelete ? S.saving : isNew ? S.add : S.save}</button>
      </div>
    </Sheet>
  );
}
