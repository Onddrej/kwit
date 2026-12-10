"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Icon, type IconName } from "./icons";

const RATIO = 1.6; // 16:10, ako obálka skupiny aj banner výletu
const OUT_W = 800;
const MAX_ZOOM = 4;
const NUDGE = 28; // posun šípkou v px rámčeka
const KEY_STEP = 0.05; // posun miniatúry šípkou na klávesnici (5 %)
const LIST = 44; // miniatúra v náhľade zoznamu skupín
// obálka v detaile skupiny má na mobile 170 px na výšku pri šírke okolo 358 px: zo 16:10 orezá kúsok hore aj dole
const COVER_RATIO = 358 / 170;

type Pt = { x: number; y: number };
type Gesture =
  | { kind: "photo"; px: number; py: number; ox: number; oy: number }
  | { kind: "square"; px: number; ot: number }
  | { kind: "pinch"; d0: number; z0: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const pct = (v: number) => `${v * 100}%`;

/**
 * Okno na orezanie fotky skupiny. Celý rámček (16:10) je obálka, čiarkovaná kocka v ňom je miniatúra v zozname
 * skupín. Fotka sa dá priblížiť (posuvník, koliesko, dva prsty) a posúvať, kocka sa posúva do strán zvlášť.
 * Uloží sa jedna fotka v tvare obálky a poloha kocky v percentách (0 vľavo, 100 vpravo).
 */
export function PhotoCropper({ file, name, onDone, onCancel }: { file: File; name: string; onDone: (dataUrl: string, thumb: number) => void; onCancel: () => void }) {
  const [src, setSrc] = useState("");
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [fw, setFw] = useState(448);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<Pt | null>(null);
  const [thumb, setThumb] = useState(0.5);
  const frame = useRef<HTMLDivElement>(null);
  const imgEl = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<Gesture | null>(null);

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
  const room = fw - fh; // o koľko sa dá kocka posunúť do strán
  const sqx = thumb * room;
  const base = nat ? Math.max(fw / nat.w, fh / nat.h) : 1;
  const scale = base * zoom;
  const iw = nat ? nat.w * scale : fw;
  const ih = nat ? nat.h * scale : fh;
  const clamp = (x: number, y: number) => ({ x: Math.min(0, Math.max(fw - iw, x)), y: Math.min(0, Math.max(fh - ih, y)) });
  // kým používateľ fotku nepohne, je vycentrovaná
  const shown = pos ? clamp(pos.x, pos.y) : { x: (fw - iw) / 2, y: (fh - ih) / 2 };
  const canX = iw - fw > 1;
  const canY = ih - fh > 1;

  const changeZoom = (z: number) => {
    const nz = Math.min(MAX_ZOOM, Math.max(1, z));
    const cx = (fw / 2 - shown.x) / scale;
    const cy = (fh / 2 - shown.y) / scale;
    const ns = base * nz;
    const nw = nat ? nat.w * ns : fw;
    const nh = nat ? nat.h * ns : fh;
    setZoom(nz);
    setPos({ x: Math.min(0, Math.max(fw - nw, fw / 2 - cx * ns)), y: Math.min(0, Math.max(fh - nh, fh / 2 - cy * ns)) });
  };

  const photoGesture = (p: Pt): Gesture => ({ kind: "photo", px: p.x, py: p.y, ox: shown.x, oy: shown.y });

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    const onSquare = !!t.closest("[data-square]");
    if (!onSquare && t.closest("button")) return; // šípky sa len klikajú
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: zoom };
    } else {
      gesture.current = onSquare ? { kind: "square", px: p.x, ot: thumb } : photoGesture(p);
    }
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (b) changeZoom((g.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / g.d0);
    } else if (g.kind === "square") {
      if (room > 0) setThumb(clamp01(g.ot + (e.clientX - g.px) / room));
    } else {
      setPos(clamp(g.ox + e.clientX - g.px, g.oy + e.clientY - g.py));
    }
  };

  const up = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    const rest = [...pointers.current.values()][0];
    // po priblížení dvoma prstami ďalej posúva fotku prst, ktorý ostal na displeji, bez skoku
    gesture.current = rest ? photoGesture(rest) : null;
  };

  const nudge = (dx: number, dy: number) => setPos(clamp(shown.x + dx, shown.y + dy));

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
    onDone(canvas.toDataURL("image/jpeg", 0.82), Math.round(thumb * 100));
  };

  const hint = !nat
    ? ""
    : canX && canY
      ? "Ťahaj fotku do ľubovoľnej strany."
      : canY
        ? "Ťahaj hore a dole. Do strán pôjde po priblížení."
        : canX
          ? "Ťahaj do strán. Hore a dole pôjde po priblížení."
          : "Priblíž fotku, potom ju môžeš posúvať.";

  // náhľady v percentách, aby sedeli pri akejkoľvek šírke
  const listImg: CSSProperties = { left: pct((shown.x - sqx) / fh), top: pct(shown.y / fh), width: pct(iw / fh), height: pct(ih / fh) };
  const coverImg: CSSProperties = {
    left: pct(shown.x / fw),
    top: pct((shown.y * COVER_RATIO) / fw + (1 - (fh * COVER_RATIO) / fw) / 2),
    width: pct(iw / fw),
    height: pct((ih * COVER_RATIO) / fw),
  };

  const arrow = (icon: IconName, label: string, cls: string, enabled: boolean, dx: number, dy: number) => (
    <button type="button" className={`crop-nudge ${cls}`} aria-label={label} disabled={!enabled} onClick={() => nudge(dx, dy)}>
      <span><Icon name={icon} size={14} stroke={3} /></span>
    </button>
  );

  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Orezať fotku skupiny">
      <div className="sheet" style={{ maxWidth: 560 }}>
        <h2 className="big" style={{ fontSize: 20 }}>Orezať fotku</h2>
        <p className="mu small" style={{ margin: "4px 0 12px" }}>
          Celý rámček je obálka skupiny, čiarkovaná kocka je miniatúra v zozname skupín. Fotku priblíž a posúvaj, kocku potiahni do strán za štítok.
        </p>
        <div
          ref={frame}
          className="crop-frame"
          style={{ height: fh }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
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
          <div className="crop-square" style={{ width: fh, height: fh, left: sqx }}>
            <span
              className="crop-grip"
              data-square
              role="slider"
              tabIndex={0}
              aria-label="Poloha miniatúry"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(thumb * 100)}
              aria-valuetext={thumb < 0.34 ? "vľavo" : thumb > 0.66 ? "vpravo" : "v strede"}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowDown") setThumb((v) => clamp01(v - KEY_STEP));
                else if (e.key === "ArrowRight" || e.key === "ArrowUp") setThumb((v) => clamp01(v + KEY_STEP));
                else if (e.key === "Home") setThumb(0);
                else if (e.key === "End") setThumb(1);
                else return;
                e.preventDefault();
              }}
            >
              <span>⇆ posuň kocku</span>
            </span>
            <span className="crop-label">miniatúra</span>
          </div>
          {nat && canY && (
            <>
              {arrow("chevu", "Ukázať viac z hornej časti fotky", "tr", shown.y < -0.5, 0, NUDGE)}
              {arrow("chevd", "Ukázať viac zo spodnej časti fotky", "br", shown.y > fh - ih + 0.5, 0, -NUDGE)}
            </>
          )}
          {nat && canX && (
            <>
              {arrow("chevl", "Ukázať viac z ľavej časti fotky", "ml", shown.x < -0.5, NUDGE, 0)}
              {arrow("chev", "Ukázať viac z pravej časti fotky", "mr", shown.x > fw - iw + 0.5, -NUDGE, 0)}
            </>
          )}
        </div>
        <p className="mu small crop-hint" aria-live="polite">{hint}</p>

        <div className="crop-ctrl">
          <label htmlFor="crop-zoom" className="mu small">Priblíženie</label>
          <input id="crop-zoom" type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} />
          <span className="small crop-zoom">{zoom.toFixed(1).replace(".", ",")}×</span>
        </div>

        <div className="crop-prev">
          <div className="crop-prev-h">Takto to uvidia ostatní</div>
          <div className="crop-prev-grid">
            <div className="crop-prev-box">
              <span className="mu small">Zoznam skupín</span>
              <div className="crop-prev-row">
                <div className="crop-mini" style={{ width: LIST, height: LIST }}>
                  {src && nat && (
                    // eslint-disable-next-line @next/next/no-img-element -- lokálna data URL
                    <img src={src} alt="" style={listImg} />
                  )}
                </div>
                <b className="ellip">{name.trim() || "Skupina"}</b>
              </div>
            </div>
            <div className="crop-prev-box">
              <span className="mu small">Detail skupiny</span>
              <div className="crop-cover" style={{ aspectRatio: `${COVER_RATIO}` }}>
                {src && nat && (
                  // eslint-disable-next-line @next/next/no-img-element -- lokálna data URL
                  <img src={src} alt="" style={coverImg} />
                )}
                <b className="ellip">{name.trim() || "Skupina"}</b>
              </div>
            </div>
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
