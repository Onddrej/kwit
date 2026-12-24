import { appStorage } from "./demo";

/** Môj IBAN zapamätaný v tomto telefóne, aby sa dal jedným ťuknutím ponúknuť v ďalšej skupine. */
const KEY = "kwit:iban";

export function getSavedIban(): string | null {
  try {
    return appStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveIban(iban: string | null) {
  try {
    if (iban) appStorage.setItem(KEY, iban);
    else appStorage.removeItem(KEY);
  } catch {
    // úložisko nemusí byť dostupné
  }
}
