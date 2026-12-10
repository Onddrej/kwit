"use client";

import { useRef, useState } from "react";
import { Icon } from "./icons";
import { PhotoCropper } from "./PhotoCropper";

export function PhotoPicker({ value, name, onChange }: { value?: string; name: string; onChange: (photo: string | undefined, thumb?: number) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<File | null>(null);
  return (
    <div className="center" style={{ margin: "6px 0 14px" }}>
      <button
        type="button"
        className="card"
        onClick={() => input.current?.click()}
        style={{ width: 176, height: 110, borderRadius: 22, display: "inline-grid", placeItems: "center", overflow: "hidden", color: "var(--ac)" }}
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
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setPending(f);
          e.target.value = "";
        }}
      />
      {pending && (
        <PhotoCropper
          file={pending}
          name={name}
          onDone={(url, thumb) => {
            onChange(url, thumb);
            setPending(null);
          }}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}
