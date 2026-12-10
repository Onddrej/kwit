/** Všetky sumy sú v centoch (celé čísla), aby nevznikali chyby zaokrúhľovania. */
export type Cents = number;

export type SplitMode = "equal" | "exact" | "percent" | "weight";

export interface Member {
  id: string;
  name: string;
  /** IBAN na prijímanie platieb pri vyrovnaní (bez medzier, migrácia 011). */
  iban?: string;
  /** Kedy a kto naposledy zmenil IBAN; okno Zaplatiť 7 dní po zmene upozorní. */
  ibanChangedAt?: string;
  ibanChangedBy?: string;
}

export interface Group {
  id: string;
  /** Tajný odkaz skupiny; chýba len pri lokálnej ukážkovej skupine (tá sa nesynchronizuje). */
  token?: string;
  name: string;
  currency: string;
  /** Voliteľná fotka skupiny ako data URL. */
  photo?: string;
  /** Kde v obálke (16:10) leží štvorcová miniatúra zo zoznamu skupín: 0 vľavo, 50 v strede, 100 vpravo. Bez hodnoty v strede. */
  photoThumb?: number;
  /** Farba skupiny: index 0 až 5 v GROUP_TONES. Bez hodnoty sa odvodí z názvu. */
  color?: number;
  /** Kategórie výdavkov v poradí zobrazenia. Bez hodnoty platí predvolená sada (DEFAULT_CATEGORIES). */
  categories?: Category[];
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
  /**
   * Len pri delení presnými sumami so spoločnou časťou (napr. poplatok za stôl): koľko mal člen sám, v centoch.
   * Kto má `own`, delí sa o spoločnú časť (suma výdavku − súčet `own`); `value` je už konečná suma vrátane podielu.
   * Zostatky počítajú len z `value`, `own` slúži na obnovenie rozpisu pri úprave.
   * Je v mene, v ktorej sa delenie zadávalo: pri výdavku v cudzej mene s `orig` v tej cudzej mene.
   */
  own?: Cents;
  /**
   * Len pri delení presnými sumami vo výdavku v cudzej mene: konečná suma člena v tej mene (v centoch),
   * ako ju človek zadal. `value` je jej prepočet na menu skupiny; slúži na obnovenie formulára pri úprave.
   */
  orig?: Cents;
  /** Spoločné položky (napr. voda pre štyroch), na ktorých sa člen podieľa; `total` je suma celej položky. */
  shared?: { key: string; label: string; total: Cents }[];
  /** Člen je v spoločných položkách, ale o zvyšok po nich sa nedelí. */
  outCommon?: boolean;
}

export interface Payer {
  memberId: string;
  amount: Cents;
  /** Len pri viacerých platiteľoch výdavku v cudzej mene: koľko zaplatil v tej mene (v centoch), ako to zadal. */
  orig?: Cents;
  /** Výdavok v cudzej mene zaplatený z hotovosti tohto člena (z jeho výberov), nie kartou. */
  cash?: boolean;
  /** Len pri výbere hotovosti: poplatok bankomatu v cudzej mene (v centoch). Je už v kurze, slúži na zobrazenie. */
  fee?: Cents;
}

/**
 * Kategória výdavku v skupine. Predvolené majú pevné id (flights, lodging, transport, food, attractions, drinks, other),
 * vlastné "c_" + náhodný reťazec. `icon` je meno ikony z CATEGORY_ICONS, `color` je #rrggbb z CATEGORY_PALETTE.
 */
export interface Category {
  id: string;
  label: string;
  icon: string;
  color: string;
  /** Skrytá sa neponúka pri novom výdavku, ale ostáva pri starých a v súhrne. */
  hidden?: boolean;
}

/** Id kategórie: predvolené alebo vlastné. Neznáme id (napr. zmazanej kategórie) sa zobrazí ako „Iné“. */
export type CategoryId = string;
/** Prevody zaznamenané z navrhovaného vyrovnania majú kategóriu "settlement". */
export type TxCategory = CategoryId;

/**
 * Typ transakcie. `withdrawal` je výber hotovosti v cudzej mene: platiteľ aj podiel je ten istý člen s rovnakou
 * sumou (zostatky sa nemenia), `amount` je suma z účtu v mene skupiny, `originalAmount` hotovosť v ruke.
 */
export type TxType = "expense" | "transfer" | "withdrawal";

export interface Transaction {
  id: string;
  groupId: string;
  type: TxType;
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
  type: TxType;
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
  action: "created" | "updated" | "deleted" | "member_added" | "member_removed" | "member_renamed" | "categories_updated" | "member_iban_changed";
  author?: string;
  before?: Partial<TxSnapshot> & { name?: string; categories?: Category[] | null; iban?: string | null };
  after?: Partial<TxSnapshot> & { name?: string; categories?: Category[] | null; iban?: string | null; moved?: { id: string; label?: string; count: number }[] };
  at: string;
}
