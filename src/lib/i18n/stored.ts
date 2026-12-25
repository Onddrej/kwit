import { S } from "./index";
import { sk } from "./sk";
import type { Transaction } from "../types";

/** Texty, ktoré appka sama zapisuje do dát skupiny. V dátach sú vždy slovenské, aby boli pre všetkých členov rovnaké. */
export const STORED = { withdrawal: sk.withdrawal, item: sk.split.item };

/** Názov transakcie; výber hotovosti má názov od appky, preto sa ukáže v jazyku appky. */
export const txTitle = (tx: Pick<Transaction, "type" | "title">) => (tx.type === "withdrawal" && tx.title === STORED.withdrawal ? S.withdrawal : tx.title);

/** Názov spoločnej položky; položka bez vlastného názvu sa ukáže v jazyku appky. */
export const itemLabel = (label: string) => (label === STORED.item ? S.split.item : label);
