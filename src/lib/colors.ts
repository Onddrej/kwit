import type { Member } from "./types";

/** Farby členov: pridelené podľa poradia člena v skupine, preto sú všade rovnaké. */
export const MEMBER_COLORS = ["#1b8f67", "#4a7bd0", "#d98a2b", "#8a63d2", "#2aa7c9", "#c9558a", "#7a9a2e", "#5b7083"];

export const memberColor = (members: Member[], id: string) => MEMBER_COLORS[Math.max(0, members.findIndex((m) => m.id === id)) % MEMBER_COLORS.length];

/** Priehľadný odtieň farby #rrggbb. */
export function tint(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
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
