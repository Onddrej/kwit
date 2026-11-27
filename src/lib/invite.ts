/**
 * Pozvánky: čo človek vloží do políčka „Odkaz alebo kód“. Bez závislosti na prehliadači (dá sa testovať).
 * Odkaz obsahuje dlhý token skupiny (/join/<token>), kód má 8 znakov z abecedy bez 0/O a 1/I/L
 * a je buď kód skupiny, alebo prenosový kód zariadenia (rozlíši ich až server).
 */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{8}$`);
const TOKEN_RE = /^[0-9a-f]{64}$/;

export type Invite = { kind: "token"; token: string } | { kind: "code"; code: string };

export function parseInvite(input: string): Invite | null {
  const s = input.trim();
  if (!s) return null;
  const link = /\/join\/([0-9a-fA-F]{64})(?![0-9a-zA-Z])/.exec(s);
  if (link) return { kind: "token", token: link[1].toLowerCase() };
  if (TOKEN_RE.test(s.toLowerCase())) return { kind: "token", token: s.toLowerCase() };
  // medzery, pomlčky a malé písmená nevadia
  const code = s.replace(/[\s\-–.·]/g, "").toUpperCase();
  return CODE_RE.test(code) ? { kind: "code", code } : null;
}

/** K7F39QXM → K7F3-9QXM (ľahšie sa číta a prepisuje). */
export const formatCode = (code: string) => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);
