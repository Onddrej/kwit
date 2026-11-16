/** Všetky sumy sú v centoch (celé čísla), aby nevznikali chyby zaokrúhľovania. */
export type Cents = number;

export type SplitMode = "equal" | "exact" | "percent" | "weight";

export interface Member {
  id: string;
  name: string;
}

export interface Group {
  id: string;
  /** Tajný odkaz skupiny; chýba len pri lokálnej ukážkovej skupine (tá sa nesynchronizuje). */
  token?: string;
  name: string;
  currency: string;
  /** Voliteľná fotka skupiny ako data URL. */
  photo?: string;
  /** Farba skupiny: index 0 až 5 v GROUP_TONES. Bez hodnoty sa odvodí z názvu. */
  color?: number;
  members: Member[];
  /** Ktorý člen som ja v tomto zariadení (ukladá sa len lokálne). */
  meId?: string;
  archived?: boolean;
  /** Som správca skupiny (prihlásený vlastník). */
  isOwner?: boolean;
  createdAt: string;
  /** Verzia skupiny na serveri pri poslednom načítaní; podľa nej sa zisťuje, či treba skupinu stiahnuť znova. */
  version?: number;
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
  { id: "flights", label: "Letenky", icon: "plane" },
  { id: "lodging", label: "Ubytovanie", icon: "bed" },
  { id: "transport", label: "Doprava", icon: "train" },
  { id: "food", label: "Jedlo", icon: "food" },
  { id: "attractions", label: "Atrakcie", icon: "ticket" },
  { id: "drinks", label: "Pitie", icon: "beer" },
  { id: "other", label: "Iné", icon: "box" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];
/** Prevody zaznamenané z navrhovaného vyrovnania majú kategóriu "settlement". */
export type TxCategory = CategoryId | "settlement";

export interface Transaction {
  id: string;
  groupId: string;
  type: "expense" | "transfer";
  /** Kategória výdavku; chýba pri prevodoch a pri starších záznamoch (berie sa ako "other"). */
  category?: TxCategory;
  title: string;
  note?: string;
  /** Dátum vo formáte YYYY-MM-DD. */
  date: string;
  /** Suma v základnej mene skupiny. */
  amount: Cents;
  /** Pri výdavku zadanom v inej mene: pôvodná suma, mena a kurz (suma v mene skupiny = pôvodná × kurz). */
  originalAmount?: Cents;
  originalCurrency?: string;
  exchangeRate?: number;
  payers: Payer[];
  splitMode: SplitMode;
  shares: Share[];
  /** Člen, ktorý transakciu pridal a naposledy upravil. */
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
  /** Pridané v tomto zariadení a ešte neodoslané na server (len lokálny príznak). */
  pending?: boolean;
}

export interface Payment {
  from: string;
  to: string;
  amount: Cents;
}

/** Zjednodušený obraz transakcie v histórii zmien. */
export interface TxSnapshot {
  title: string;
  type: "expense" | "transfer";
  category?: TxCategory | null;
  date: string;
  amount: Cents;
  note?: string | null;
  originalAmount?: Cents | null;
  originalCurrency?: string | null;
}

export interface HistoryEvent {
  id: string;
  groupId: string;
  txId?: string;
  action: "created" | "updated" | "deleted" | "member_added" | "member_removed" | "member_renamed";
  author?: string;
  before?: Partial<TxSnapshot> & { name?: string };
  after?: Partial<TxSnapshot> & { name?: string };
  at: string;
}
