import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATEGORY_PALETTE } from "./categories";
import { contrast, underWhite } from "./colors";

const dir = "src/components/";
const globals = readFileSync("src/app/globals.css", "utf8");
const all = [globals, ...readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(dir + f, "utf8"))].join("\n");
const token = (name: string) => globals.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1] ?? "";

describe("farby textu", () => {
  it.each([
    ["mu", "su"], ["mu", "bg"], ["mu", "su2"],
    ["ph", "su"], ["ph", "bg"],
    ["ac", "su"], ["ac", "bg"], ["ac", "su2"],
    ["ac-dk", "ac-bg"], ["ac-dk", "su2"],
    ["neg", "su"], ["neg", "bg"], ["neg", "neg-bg"],
    ["warn-tx", "warn-bg"],
  ])("--%s na --%s má kontrast aspoň 4,5", (text, bg) => {
    expect(contrast(token(text), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("biely text je čitateľný na každej vybranej kategórii", () => {
    for (const { color } of CATEGORY_PALETTE) expect(contrast("#ffffff", underWhite(color))).toBeGreaterThanOrEqual(4.5);
    expect(underWhite("#3b62b8")).toBe("#3b62b8");
  });
});

describe("spoločné veľkosti", () => {
  it("písmo používa len premenné --fs-*", () => {
    expect(all.match(/font-size: (?!var\(--fs-)[^;}]+/g)).toBeNull();
  });

  it("zaoblenia nad 3 px používajú len premenné --r*", () => {
    const raw = [...all.matchAll(/border-radius: ([^;}]+)/g)].flatMap((m) => m[1].match(/[\d.]+px/g) ?? []).filter((v) => parseFloat(v) > 3);
    expect(raw).toEqual([]);
  });
});
