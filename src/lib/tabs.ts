export type Tab = { active: "groups" | "activity" | "trips" | "profile"; groupId?: string };

/** Ktorá záložka spodnej lišty je aktívna na danej adrese; null = obrazovka bez lišty (formuláre, detail transakcie, pozvánka). */
export function tabFor(path: string): Tab | null {
  if (path === "/") return { active: "groups" };
  if (path === "/activity") return { active: "activity" };
  if (path === "/trips") return { active: "trips" };
  if (path === "/profile") return { active: "profile" };
  const group = /^\/groups\/([^/]+)$/.exec(path);
  if (group && group[1] !== "new") return { active: "groups", groupId: decodeURIComponent(group[1]) };
  const trip = /^\/trips\/([^/]+)$/.exec(path);
  if (trip) return { active: "trips", groupId: decodeURIComponent(trip[1]) };
  return null;
}
