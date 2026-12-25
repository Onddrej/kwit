"use client";

import { useRef, useState } from "react";
import { Icon } from "./icons";
import { Popover } from "./Popover";
import { S } from "@/lib/i18n";

export interface SelectOption {
  value: string;
  label: string;
}

const VARIANTS = {
  chip: "chip",
  "chip-on": "chip on",
  field: "dd-field",
  inline: "dd-inline",
} as const;

/** Výber z možností v štýle appky (náhrada za natívny select). Na mobile sa otvorí ako spodný panel. */
export function Select({ value, options, onChange, ariaLabel, id, variant = "chip", align }: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  id?: string;
  variant?: keyof typeof VARIANTS;
  align?: "left" | "right";
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cur = options.find((o) => o.value === value) ?? options[0];
  const close = () => setRect(null);
  const choose = (v: string) => {
    onChange(v);
    close();
    btn.current?.focus();
  };
  const selectedIdx = Math.max(0, options.findIndex((o) => o.value === value));

  return (
    <>
      <button
        ref={btn}
        id={id}
        type="button"
        className={`dd-trigger ${VARIANTS[variant]}`}
        aria-haspopup="listbox"
        aria-expanded={rect !== null}
        aria-label={ariaLabel}
        onClick={() => setRect(btn.current?.getBoundingClientRect() ?? null)}
      >
        <span className="dd-val">{cur?.label}</span>
        <Icon name="chevd" size={14} />
      </button>
      <Popover rect={rect} onClose={close} align={align ?? (variant === "field" ? "right" : "left")} estH={Math.min(320, options.length * 46 + 16)} label={ariaLabel ?? S.select}>
        <div
          role="listbox"
          aria-label={ariaLabel}
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=option]"));
            const i = items.indexOf(document.activeElement as HTMLButtonElement);
            items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
          }}
        >
          {options.map((o, i) => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === value} className="dd-opt" autoFocus={i === selectedIdx} onClick={() => choose(o.value)}>
              <span>{o.label}</span>
              {o.value === value && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}
