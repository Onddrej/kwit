/** Všetky sumy sú v centoch (celé čísla), aby nevznikali chyby zaokrúhľovania. */
export type Cents = number;

export type SplitMode = "equal" | "exact" | "percent" | "weight";

export interface Member {
  id: string;
  name: string;
}

export interface Group {
  id: string;
  name: string;
  currency: string;
  /** Voliteľná fotka skupiny ako data URL (v prototype uložená lokálne). */
  photo?: string;
  members: Member[];
  /** Ktorý člen som ja (pre celkový zostatok na prehľade). */
  meId?: string;
  createdAt: string;
}

export interface Share {
  memberId: string;
  /**
   * Význam podľa módu delenia:
   * equal: 1 = účastní sa, 0 = nie; exact: centy; percent: stotiny percenta (10000 = 100 %); weight: váha.
   */
  value: number;
}

export interface Payer {
  memberId: string;
  amount: Cents;
}

export interface Transaction {
  id: string;
  groupId: string;
  type: "expense" | "transfer";
  title: string;
  note?: string;
  /** Dátum vo formáte YYYY-MM-DD. */
  date: string;
  amount: Cents;
  payers: Payer[];
  splitMode: SplitMode;
  shares: Share[];
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  from: string;
  to: string;
  amount: Cents;
}
