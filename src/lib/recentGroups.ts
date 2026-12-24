import { appStorage } from "./demo";

const KEY = "kwit:recentGroups";

/** Id skupín, do ktorých sa naposledy pridávalo (najnovšia prvá). Len v tomto zariadení. */
export function getRecentGroups(): string[] {
  try {
    const v: unknown = JSON.parse(appStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function rememberGroup(id: string) {
  try {
    appStorage.setItem(KEY, JSON.stringify([id, ...getRecentGroups().filter((x) => x !== id)].slice(0, 5)));
  } catch {
    /* bez úložiska sa len nezapamätá */
  }
}

/** Hľadanie bez diakritiky a veľkosti písmen. */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
