import type { Member } from "./types";

/** Priehľadný odtieň farby (#rrggbb alebo hsl). */
export function tint(color: string, alpha: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;
}

/** Farby skupiny bez fotky: svetlá, stredná a tmavá. Vyberie sa podľa názvu. */
export const GROUP_TONES: [string, string, string][] = [
  ["#a7d8c4", "#3f9f7e", "#0f6d4f"],
  ["#a9cdee", "#5b93d0", "#2b5fa8"],
  ["#f0cf9b", "#d6954a", "#9a5c14"],
  ["#d9c4ee", "#9a73cf", "#5f3d9a"],
  ["#f2c0cf", "#d4688a", "#9a3158"],
  ["#a8dde6", "#43a9bf", "#1f6f86"],
];

export const GROUP_COLOR_NAMES = ["Zelená", "Modrá", "Oranžová", "Fialová", "Ružová", "Tyrkysová"];

type Tinted = { name: string; color?: number };

/** Index farby skupiny: zvolený, inak odvodený z názvu. */
export function toneIndex(g: Tinted): number {
  if (typeof g.color === "number" && g.color >= 0 && g.color < GROUP_TONES.length) return g.color;
  let h = 0;
  for (const ch of g.name.trim().toLowerCase()) h = (h * 131 + ch.charCodeAt(0)) >>> 0;
  return h % GROUP_TONES.length;
}

const tone = (g: Tinted) => GROUP_TONES[toneIndex(g)];

/** Prechod pre dlaždicu skupiny (svetlejší). */
export const groupTile = (g: Tinted) => `linear-gradient(135deg, ${tone(g)[0]}, ${tone(g)[1]})`;
/** Prechod pre banner a obálku skupiny (tmavší, aby bol biely text čitateľný). */
export const groupBanner = (g: Tinted) => `linear-gradient(135deg, ${tone(g)[1]}, ${tone(g)[2]})`;

/** Posun odtieňa a svetlosť pre členov: odtiene farby skupiny, aby sa dali rozlíšiť. */
const SHIFTS = [-30, -14, 0, 14, 30, -22, 22, 7];
const LIGHT = [34, 50, 42, 58, 38, 46, 54, 40];

function hue(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx === mn) return 0;
  const d = mx - mn;
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
}

/** Farba člena: odtieň farby skupiny podľa poradia člena. Preto sú členovia v jednej skupine všade rovnakí. */
export function memberColor(group: Tinted & { members: Member[] }, id: string): string {
  const i = Math.max(0, group.members.findIndex((m) => m.id === id)) % SHIFTS.length;
  const h = Math.round((hue(tone(group)[1]) + SHIFTS[i] + 360) % 360);
  return `hsl(${h}, 56%, ${LIGHT[i]}%)`;
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Kontrast dvoch farieb #rrggbb podľa WCAG (1 až 21). */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(channels(a)), luminance(channels(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Farba pozadia pod biely text: stmaví ju len toľko, aby mal text kontrast aspoň 4,5. */
export function underWhite(color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  let out = color;
  for (let k = 0.98; contrast(out, "#ffffff") < 4.5; k -= 0.02) {
    out = `#${channels(color).map((v) => Math.round(v * k).toString(16).padStart(2, "0")).join("")}`;
  }
  return out;
}
