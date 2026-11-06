import type { Member } from "./types";

/** Priehľadný odtieň farby (#rrggbb alebo hsl). */
export function tint(color: string, alpha: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;
}

/** Farby skupiny bez fotky: svetlá, stredná a tmavá. Vyberie sa podľa názvu. */
const GROUP_TONES: [string, string, string][] = [
  ["#a7d8c4", "#3f9f7e", "#0f6d4f"],
  ["#a9cdee", "#5b93d0", "#2b5fa8"],
  ["#f0cf9b", "#d6954a", "#9a5c14"],
  ["#d9c4ee", "#9a73cf", "#5f3d9a"],
  ["#f2c0cf", "#d4688a", "#9a3158"],
  ["#a8dde6", "#43a9bf", "#1f6f86"],
];

function tone(name: string) {
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 131 + ch.charCodeAt(0)) >>> 0;
  return GROUP_TONES[h % GROUP_TONES.length];
}

/** Prechod pre dlaždicu skupiny (svetlejší). */
export const groupTile = (name: string) => `linear-gradient(135deg, ${tone(name)[0]}, ${tone(name)[1]})`;
/** Prechod pre banner a obálku skupiny (tmavší, aby bol biely text čitateľný). */
export const groupBanner = (name: string) => `linear-gradient(135deg, ${tone(name)[1]}, ${tone(name)[2]})`;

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
export function memberColor(group: { name: string; members: Member[] }, id: string): string {
  const i = Math.max(0, group.members.findIndex((m) => m.id === id)) % SHIFTS.length;
  const h = Math.round((hue(tone(group.name)[1]) + SHIFTS[i] + 360) % 360);
  return `hsl(${h}, 56%, ${LIGHT[i]}%)`;
}
