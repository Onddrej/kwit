import { describe, expect, it } from "vitest";
import { layoutBubbles } from "./bubbles";

const overlaps = (c: { x: number; y: number; r: number }[]) => {
  const out: string[] = [];
  for (let i = 0; i < c.length; i++)
    for (let j = i + 1; j < c.length; j++) {
      const d = Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y);
      if (d < c[i].r + c[j].r - 0.5) out.push(`${i}-${j}:${(c[i].r + c[j].r - d).toFixed(1)}`);
    }
  return out;
};

describe("layoutBubbles", () => {
  const cases: [string, number[]][] = [
    ["5 členov", [40270, -21716, -18555, -6500, -2000]],
    ["Tomáš pri Ondrejovi", [8570, 2410, -4820, -3750, -2410]],
    ["jeden veľký a veľa malých", [50000, -9000, -8000, -7000, -6000, -5000, -4000, -3000]],
    ["rovnaké", [100, -100, 100, -100, 100, -100]],
  ];
  for (const [name, vals] of cases) {
    for (const w of [280, 320, 360, 480, 700]) {
      it(`${name} pri šírke ${w} sa neprekrýva a zmestí sa`, () => {
        const items = vals.map((value, i) => ({ id: String(i), value }));
        const out = layoutBubbles(items, w, 220);
        expect(overlaps(out)).toEqual([]);
        for (const c of out) {
          expect(c.x - c.r).toBeGreaterThanOrEqual(-1);
          expect(c.x + c.r).toBeLessThanOrEqual(w + 1);
          expect(c.y - c.r).toBeGreaterThanOrEqual(-1);
          expect(c.y + c.r).toBeLessThanOrEqual(221);
        }
      });
    }
  }
});
