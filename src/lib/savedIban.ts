/** Môj IBAN zapamätaný v tomto telefóne, aby sa dal jedným ťuknutím ponúknuť v ďalšej skupine. */
const KEY = "kwit:iban";

export function getSavedIban(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveIban(iban: string | null) {
  try {
    if (iban) localStorage.setItem(KEY, iban);
    else localStorage.removeItem(KEY);
  } catch {
    // úložisko nemusí byť dostupné
  }
}
