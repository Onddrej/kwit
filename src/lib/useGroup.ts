"use client";

import { computeBalances, suggestPayments } from "./balances";
import { isWithdrawal } from "./cash";
import { useData } from "./store";

/**
 * Dáta jednej skupiny so zostatkami a navrhovanými platbami. `txs` sú výdavky a prevody (bez výberov hotovosti,
 * tie sa nezobrazujú v zoznamoch ani súčtoch), `all` sú všetky transakcie vrátane výberov.
 */
export function useGroup(groupId: string) {
  const data = useData();
  if (!data) return { loading: true as const };
  const group = data.groups.find((g) => g.id === groupId);
  if (!group) return { loading: false as const, group: undefined };
  const all = data.transactions
    .filter((t) => t.groupId === groupId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const txs = all.filter((t) => !isWithdrawal(t));
  const balances = computeBalances(group.members, all);
  const payments = suggestPayments(balances);
  return { loading: false as const, group, txs, all, balances, payments };
}
