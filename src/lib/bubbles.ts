export interface BubbleIn {
  id: string;
  value: number;
}
export interface BubbleOut {
  id: string;
  x: number;
  y: number;
  r: number;
}

/**
 * Rozloží bubliny tak, aby sa neprekrývali, a zmestili do width × height.
 * Polomer je úmerný odmocnine sumy (plocha ~ suma). Najmenšie bubliny majú minimálnu veľkosť, aby sa do nich zmestilo meno.
 */
export function layoutBubbles(items: BubbleIn[], width: number, height: number, minR = 34, gap = 8): BubbleOut[] {
  if (!items.length) return [];
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  const sorted = [...items].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  // relatívne polomery: najväčší = 1
  const rel = sorted.map((i) => Math.max(Math.sqrt(Math.abs(i.value) / max), 0.001));

  const placed: { x: number; y: number; r: number }[] = [];
  const aspect = width / height;
  for (const r of rel) {
    if (!placed.length) {
      placed.push({ x: 0, y: 0, r });
      continue;
    }
    // hľadáme po špirále prvé voľné miesto, sploštenej podľa pomeru strán
    let best: { x: number; y: number } | null = null;
    for (let t = 0; t < 4000 && !best; t++) {
      const a = t * 0.35;
      const d = 0.02 * t;
      const x = Math.cos(a) * d * Math.sqrt(aspect);
      const y = Math.sin(a) * d / Math.sqrt(aspect);
      if (placed.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + r + 0.06)) best = { x, y };
    }
    placed.push({ ...(best ?? { x: 0, y: 0 }), r });
  }

  // prepočet do pixelov: najprv zväčšíme malé bubliny na minimum, potom zmestíme do plochy
  const fit = (scale: number) => {
    const circles = placed.map((p) => ({ x: p.x * scale, y: p.y * scale, r: Math.max(p.r * scale, minR) }));
    // rozsunutie, ak minimálna veľkosť spôsobila prekryv
    for (let iter = 0; iter < 200; iter++) {
      let moved = false;
      for (let i = 0; i < circles.length; i++)
        for (let j = i + 1; j < circles.length; j++) {
          const a = circles[i], b = circles[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const need = a.r + b.r + gap;
          if (dist < need) {
            const push = (need - dist) / 2;
            const ux = dx / dist, uy = dy / dist;
            a.x -= ux * push; a.y -= uy * push;
            b.x += ux * push; b.y += uy * push;
            moved = true;
          }
        }
      if (!moved) break;
    }
    const minX = Math.min(...circles.map((c) => c.x - c.r)), maxX = Math.max(...circles.map((c) => c.x + c.r));
    const minY = Math.min(...circles.map((c) => c.y - c.r)), maxY = Math.max(...circles.map((c) => c.y + c.r));
    return { circles, w: maxX - minX, h: maxY - minY, minX, minY };
  };

  // binárne hľadanie najväčšej mierky, ktorá sa zmestí
  let lo = 1, hi = Math.min(width, height);
  let res = fit(lo);
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2;
    const f = fit(mid);
    if (f.w <= width && f.h <= height) { lo = mid; res = f; } else hi = mid;
  }
  // ak sa ani pri najmenšej mierke nezmestí, zmenšíme minimálny polomer
  if ((res.w > width + 0.5 || res.h > height + 0.5) && minR > 20) return layoutBubbles(items, width, height, minR - 4, gap);
  const ox = (width - res.w) / 2 - res.minX;
  const oy = (height - res.h) / 2 - res.minY;
  return sorted.map((s, i) => ({ id: s.id, x: res.circles[i].x + ox, y: res.circles[i].y + oy, r: res.circles[i].r }));
}
