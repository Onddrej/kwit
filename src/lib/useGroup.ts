"use client";

import { computeBalances, suggestPayments } from "./balances";
import { useData } from "./store";

/** Dáta jednej skupiny so zostatkami a navrhovanými platbami. */
export function useGroup(groupId: string) {
  const data = useData();
  if (!data) return { loading: true as const };
  const group = data.groups.find((g) => g.id === groupId);
  if (!group) return { loading: false as const, group: undefined };
  const txs = data.transactions
    .filter((t) => t.groupId === groupId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const balances = computeBalances(group.members, txs);
  const payments = suggestPayments(balances);
  return { loading: false as const, group, txs, balances, payments };
}
