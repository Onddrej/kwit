"use client";

import { useRef } from "react";
import { Icon } from "./icons";
import { fileToPhoto } from "@/lib/photo";

export function PhotoPicker({ value, name, onChange }: { value?: string; name: string; onChange: (v: string | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="center" style={{ margin: "6px 0 14px" }}>
      <button
        type="button"
        className="card"
        onClick={() => input.current?.click()}
        style={{ width: 96, height: 96, borderRadius: "30%", display: "inline-grid", placeItems: "center", overflow: "hidden", color: "var(--ac)" }}
        aria-label="Vybrať fotku skupiny"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- lokálna data URL
          <img src={value} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Icon name="camera" size={30} />
        )}
      </button>
      <div className="mu small" style={{ marginTop: 8 }}>
        {value ? (
          <button type="button" className="mu small" onClick={() => onChange(undefined)}>Odstrániť fotku</button>
        ) : (
          `Fotka skupiny ${name ? `„${name}“` : ""} (voliteľná)`
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) onChange(await fileToPhoto(f));
          e.target.value = "";
        }}
      />
    </div>
  );
}
