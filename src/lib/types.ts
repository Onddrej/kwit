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

export const CATEGORIES = [
  { id: "flights", label: "Letenky", icon: "✈️" },
  { id: "lodging", label: "Ubytovanie", icon: "🛏️" },
  { id: "transport", label: "Doprava", icon: "🚆" },
  { id: "food", label: "Jedlo", icon: "🍽️" },
  { id: "attractions", label: "Atrakcie", icon: "🎟️" },
  { id: "drinks", label: "Pitie", icon: "🍺" },
  { id: "other", label: "Iné", icon: "📦" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];

export interface Transaction {
  id: string;
  groupId: string;
  type: "expense" | "transfer";
  /** Kategória výdavku; chýba pri prevodoch a pri starších záznamoch (berie sa ako "other"). */
  category?: CategoryId;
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
