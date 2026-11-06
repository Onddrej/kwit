"use client";

import { useEffect, useRef, useState } from "react";

const RATIO = 1.6; // 16:10, ako obálka skupiny aj banner výletu
const OUT_W = 800;
const THUMB = 56;

/** Okno na orezanie fotky skupiny: rámček má presný pomer, v akom sa fotka zobrazí v appke. */
export function PhotoCropper({ file, onDone, onCancel }: { file: File; onDone: (dataUrl: string) => void; onCancel: () => void }) {
  const [src, setSrc] = useState("");
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [fw, setFw] = useState(448);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const imgEl = useRef<HTMLImageElement>(null);
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    let cancel = false;
    const r = new FileReader();
    r.onload = () => { if (!cancel) setSrc(String(r.result)); };
    r.readAsDataURL(file);
    return () => { cancel = true; };
  }, [file]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setFw(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fh = fw / RATIO;
  const base = nat ? Math.max(fw / nat.w, fh / nat.h) : 1;
  const scale = base * zoom;
  const iw = nat ? nat.w * scale : fw;
  const ih = nat ? nat.h * scale : fh;
  const clamp = (x: number, y: number) => ({ x: Math.min(0, Math.max(fw - iw, x)), y: Math.min(0, Math.max(fh - ih, y)) });
  // kým používateľ fotku nepohne, je vycentrovaná
  const shown = pos ? clamp(pos.x, pos.y) : { x: (fw - iw) / 2, y: (fh - ih) / 2 };

  const changeZoom = (z: number) => {
    const nz = Math.min(4, Math.max(1, z));
    const cx = (fw / 2 - shown.x) / scale;
    const cy = (fh / 2 - shown.y) / scale;
    const ns = base * nz;
    const nw = nat ? nat.w * ns : fw;
    const nh = nat ? nat.h * ns : fh;
    setZoom(nz);
    setPos({ x: Math.min(0, Math.max(fw - nw, fw / 2 - cx * ns)), y: Math.min(0, Math.max(fh - nh, fh / 2 - cy * ns)) });
  };

  const save = () => {
    const el = imgEl.current;
    if (!el || !nat) return;
    const sw = fw / scale;
    const sh = fh / scale;
    const w = Math.min(OUT_W, Math.round(sw));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = Math.round(w / RATIO);
    canvas.getContext("2d")!.drawImage(el, -shown.x / scale, -shown.y / scale, sw, sh, 0, 0, canvas.width, canvas.height);
    onDone(canvas.toDataURL("image/jpeg", 0.82));
  };

  const k = THUMB / fh;
  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Orezať fotku skupiny">
      <div className="sheet" style={{ maxWidth: 560 }}>
        <h2 className="big" style={{ fontSize: 20 }}>Orezať fotku</h2>
        <p className="mu small" style={{ margin: "4px 0 12px" }}>
          Posúvaj fotku, kým nie je výrez taký, ako ho chceš. Takto sa zobrazí obálka skupiny aj banner výletu. Čiarkovaná kocka je miniatúra v zozname skupín.
        </p>
        <div
          ref={frame}
          className="crop-frame"
          style={{ height: fh }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { px: e.clientX, py: e.clientY, ox: shown.x, oy: shown.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            setPos(clamp(d.ox + e.clientX - d.px, d.oy + e.clientY - d.py));
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
          onWheel={(e) => changeZoom(zoom - e.deltaY * 0.002)}
        >
          {src && (
            // eslint-disable-next-line @next/next/no-img-element -- lokálna data URL
            <img
              ref={imgEl}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              style={{ position: "absolute", left: shown.x, top: shown.y, width: iw, height: ih, maxWidth: "none", userSelect: "none" }}
            />
          )}
          <div className="crop-square" style={{ width: fh, height: fh }}><span>miniatúra</span></div>
        </div>

        <div className="crop-ctrl">
          <label htmlFor="crop-zoom" className="mu small">Priblíženie</label>
          <input id="crop-zoom" type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} />
          <div className="crop-thumb" style={{ width: THUMB, height: THUMB }} aria-label="Náhľad miniatúry">
            {src && nat && (
              // eslint-disable-next-line @next/next/no-img-element -- lokálna data URL
              <img src={src} alt="" style={{ position: "absolute", left: (shown.x - (fw - fh) / 2) * k, top: shown.y * k, width: iw * k, height: ih * k, maxWidth: "none" }} />
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button className="btn soft" style={{ flex: 1 }} onClick={onCancel}>Zrušiť</button>
          <button className="btn" style={{ flex: 2 }} onClick={save} disabled={!nat}>Použiť fotku</button>
        </div>
      </div>
    </div>
  );
}
