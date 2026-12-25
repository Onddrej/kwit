import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CategoryIcon, categoryTileStyle } from "@/components/CategoryIcon";
import { DEFAULT_CATEGORIES, findCategory } from "@/lib/categories";
import { dirham, euro, GITHUB_URL, LANDING, pick, type Lang } from "@/lib/landing";
import { TRIP_CATS, type TripCat } from "@/lib/landingTrip";
import "./landing.css";
import { BillDemo, CatsDemo, ModeDemo, ViewDemo } from "./demos";
import { MotionRoot, MotionToggle } from "./Motion";
import { Avatar, Balance, Brand, Bubbles, Card, Check, Coin, Confetti, Groups, Ico, Label, Phone, Section } from "./parts";

/** Produktová stránka Kwitu. Jeden komponent pre obe jazykové verzie: t("po slovensky", "in English"). */

// Do appky sa ide úplným načítaním (obyčajný <a>), aby sa spustila ako po otvorení z prehliadača alebo z plochy.
/** Odkazy do appky nesú jazyk stránky, aby sa otvorila v tom istom. */
const APP = (lang: Lang) => `/?lang=${lang}`;
const DEMO = (lang: Lang) => `/demo?lang=${lang}`;

const category = (id: TripCat) => findCategory(DEFAULT_CATEGORIES, id);
// Ikony sa vykreslia na serveri, aby si prehliadač nesťahoval celú sadu ikon appky.
const CAT_ICONS = Object.fromEntries(TRIP_CATS.map((id) => [id, <CategoryIcon key={id} name={category(id).icon} />])) as Record<TripCat, ReactNode>;

export function landingMetadata(lang: Lang): Metadata {
  const t = pick(lang);
  const title = t("Kwit, aplikácia na skupinové výdavky", "Kwit, the group expense app");
  const description = t(
    "Tvoja aplikácia na výdavky so všetkými funkciami, ktoré by si si prial. Zadarmo, open source, na webe aj ako appka.",
    "Your expense app with every feature you could wish for. Free, open source, on the web and as an app.",
  );
  return {
    title,
    description,
    alternates: { canonical: LANDING[lang], languages: { ...LANDING, "x-default": LANDING.en } },
    openGraph: { title, description, url: LANDING[lang], siteName: "Kwit", locale: t("sk_SK", "en_US"), type: "website" },
  };
}

export function Landing({ lang }: { lang: Lang }) {
  const t = pick(lang);
  const openKwit = t("Otvoriť Kwit", "Open Kwit");
  /** Pokračovanie textu, ktoré sa na mobile vynechá, aby sa ukážka zmestila na jednu obrazovku. */
  const more = (sk: string, en: string) => <span className="lp-sm-hide"> {t(sk, en)}</span>;
  const head = (title: string, lead?: ReactNode) => (
    <>
      <h2 className="lp-h2 lp-in">{title}</h2>
      {lead && <p className="lp-lead lp-in d1">{lead}</p>}
    </>
  );
  const checks = (items: string[], className: string) => <ul className={`lp-checks lp-stag ${className}`}>{items.map((x) => <Check key={x}>{x}</Check>)}</ul>;
  const feature = (demo: ReactNode, title: string, text: string, delay = "") => (
    <Card className={delay}>
      {demo}
      <h3 className="lp-h3 under">{title}</h3>
      <p>{text}</p>
    </Card>
  );
  const change = (cat: TripCat, action: "pencil" | "trash", name: string, who: string, sum: number, before?: number) => {
    const Sum = action === "trash" ? "s" : "b";
    return (
      <div className={action}>
        <span className="lp-tile" style={categoryTileStyle(category(cat))}>{CAT_ICONS[cat]}<span className="lp-badge d6"><CategoryIcon name={action} size={11} /></span></span>
        <span className="lp-grow"><Sum>{name}</Sum><small>{who}</small></span>
        <span className="lp-sum">{before && <small><s>{euro(before, lang)}</s></small>}<Sum>{euro(sum, lang)}</Sum></span>
      </div>
    );
  };

  return (
    <MotionRoot lang={lang}>
      <header className="lp-head">
        <a className="lp-hov" href={APP(lang)} aria-label={openKwit}><Brand coin={38} text={24} anim="join" /></a>
        <nav aria-label={t("Sekcie stránky", "Page sections")}>
          <a href="#vyhody">{t("Prečo Kwit", "Why Kwit")}</a>
          <a href="#specialne">{t("Bločky a hotovosť", "Bills and cash")}</a>
          <a href="#funkcie">{t("Všetky funkcie", "All features")}</a>
          <a href="#opensource">Open source</a>
        </nav>
        <div role="group" aria-label={t("Jazyk", "Language")} className="lp-langs">
          <a href={LANDING.sk} lang="sk" hrefLang="sk" aria-label="Slovensky" aria-current={lang === "sk" ? "page" : undefined}>SK</a>
          <a href={LANDING.en} lang="en" hrefLang="en" aria-label="English" aria-current={lang === "en" ? "page" : undefined}>EN</a>
        </div>
        <a className="lp-btn small light" href={DEMO(lang)}>Demo</a>
        <a className="lp-btn small lp-sm-hide" href={APP(lang)}>{openKwit}</a>
      </header>

      <main>
        <section className="lp-hero">
          <div>
            <h1 className="lp-in">
              {t("Tvoja aplikácia na výdavky so všetkými funkciami, ktoré by si si prial.", "Your expense app with every feature you could wish for.")}{" "}
              <span className="lp-free"><span className="lp-hop d5">{t("Zadarmo.", "Free.")}<Confetti delay="d8" loop={6000} /></span></span>
            </h1>
            <p className="lp-in d2">
              {t("Kwit spája na jednom mieste to, čo by si inak hľadal vo viacerých appkách na delenie výdavkov.", "Kwit puts in one place what you would otherwise look for across several bill-splitting apps.")}
              {more("Od rýchleho „kto komu koľko“ až po bloček z reštaurácie a hotovosť v cudzej mene.", "From a quick “who owes whom” to restaurant bills and foreign cash.")}
            </p>
            <div className="lp-actions lp-stag d3">
              <a className="lp-btn" href={APP(lang)}>{openKwit}</a>
              <a className="lp-btn light" href={DEMO(lang)}>{t("Vyskúšať ukážku", "Try the demo")}</a>
            </div>
            {checks(["Open source", t("Web aj appka", "Web and app"), t("Členovia bez prihlásenia", "No login for members")], "inline d5")}
          </div>
          <div data-rv className="lp-hero-art">
            <div className="lp-bub lp-disc" aria-hidden="true" />
            <Phone className="home lp-in" role="img" aria-label={t("Domovská obrazovka Kwitu so zostatkom a zoznamom skupín", "Kwit home screen with your balance and list of groups")}>
              <div className="lp-fill" data-loop="8000">
                <div className="lp-screen lp-stag d14">
                  <Brand coin={28} text={19} />
                  <Balance lang={lang} />
                  <Label right="3">{t("Skupiny", "Groups")}</Label>
                  <Groups lang={lang} />
                </div>
                <div className="lp-tabs"><span className="on">{t("Skupiny", "Groups")}</span><span>{t("Aktivita", "Activity")}</span><span className="plus">+</span><span>{t("Výlety", "Trips")}</span><span>{t("Profil", "Profile")}</span></div>
                <div className="lp-splash"><Coin size={132} tile={false} anim="join" delay="d2" /><b className="lp-in d6">kwit</b></div>
              </div>
            </Phone>
            <div className="lp-toast d24 lp-sm-hide" data-loop="8000" aria-hidden="true">
              <span><Ico name="check" size={16} width={3} color="var(--ac-dk)" className="lp-draw d24" /></span>
              <span><b>{t("Mia zaplatila Jane", "Mia paid Jana")}</b><small>{euro(4210, lang)} · {t("cez QR kód", "by QR code")}</small></span>
            </div>
          </div>
        </section>

        <Section id="vyhody">
          <div className="lp-two">
            <article data-rv className="lp-perk green lp-in">
              <div className="lp-perk-mark lp-pop d2" data-loop="7000">{t("0\u00a0€", "€0")}</div>
              <h2>{t("Zadarmo", "Free")}</h2>
              <p>{t("Žiadne predplatné, žiadna platená verzia, žiadne reklamy. Každá funkcia je dostupná každému.", "No subscription, no paid tier, no ads. Every feature is available to everyone.")}</p>
            </article>
            <article data-rv className="lp-perk dark lp-in d1">
              <div className="lp-perk-mark" data-loop="8000"><Ico name="github" size={56} width={1.5} color="#9fe0c4" className="lp-draw slow d4" /></div>
              <h2>Open source</h2>
              <p>{t("Celý kód je na GitHube. Pozri si, čo appka robí s tvojimi údajmi, spusti si ju u seba alebo pridaj, čo ti chýba.", "All the code is on GitHub. See what the app does with your data, run your own copy or add what you need.")}</p>
            </article>
          </div>
        </Section>

        <Section id="web">
          <div className="lp-duo">
            <div data-rv style={{ flexBasis: 380 }}>
              {head(
                t("Funguje ako web aj ako aplikácia", "Works as a website and as an app"),
                <>
                  {t("Otvoríš ho v prehliadači na počítači aj v mobile a nič nesťahuješ.", "Open it in a browser on your computer or phone, with nothing to download.")}
                  {more("Ak ho používaš častejšie, pridáš si ho na plochu a otvára sa ako bežná appka.", "If you use it often, add it to your home screen and it opens like any other app.")}
                </>,
              )}
              {checks([t("Počítač, Android aj iPhone", "Computer, Android and iPhone"), t("Inštalácia bez obchodu s aplikáciami", "Installs without an app store"), t("Výdavok pridáš aj bez signálu, odošle sa po pripojení", "Add expenses without signal, they sync once you are online")], "d3")}
            </div>
            <div data-rv className="lp-devices" role="img" aria-label={t("Kwit v prehliadači na počítači a ako appka v telefóne", "Kwit in a desktop browser and as an app on a phone")}>
              <div className="lp-browser lp-in">
                <div className="lp-url"><i /><i /><i /><span>kwit-split.vercel.app</span></div>
                <div className="lp-page"><Brand coin={28} text={19} /><div className="lp-stag" data-loop="9000"><Balance lang={lang} /><Groups lang={lang} /></div></div>
              </div>
              <div className="lp-pocket lp-sheet d4">
                <Brand coin={26} text={17} />
                <div className="lp-install"><b>{t("Kwit ako aplikácia", "Kwit as an app")}</b><span>{t("Rýchlejší štart z plochy", "Opens from your home screen")}</span><span className="lp-press d14">{t("Nainštalovať", "Install")}</span></div>
                <div className="lp-sync">
                  <div className="off"><b><Ico name="clock" size={15} />{t("2 zmeny čakajú", "2 changes waiting")}</b>{t("Odošlú sa po pripojení", "They will sync when online")}</div>
                  <div className="on"><b><Ico name="check" size={15} width={3} />{t("Všetko uložené", "All saved")}</b>{t("Ostatní to už vidia", "Everyone can see it")}</div>
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section id="bez-prihlasenia">
          <div className="lp-duo reverse">
            <div data-rv data-loop="8500" data-kids className="lp-invite" style={{ flexBasis: 420 }}>
              <div className="lp-msg lp-pop d2">{t("Výdavky z Maroka píšte sem:", "Add your Morocco expenses here:")} <span>kwit-split.vercel.app/join/8f3c…</span></div>
              <div className="lp-who lp-sheet d6">
                <b>{t("Kto si?", "Who are you?")}</b>
                <p>{t("Vyber svoje meno v skupine Maroko 2026", "Pick your name in Morocco 2026")}</p>
                <div><Avatar who="J" />Jana</div>
                <div><Avatar who="P" />Peter</div>
                <div className="lp-picked d16"><Avatar who="M" /><span className="lp-grow">Mia</span><Ico name="check" width={3} color="var(--ac-dk)" className="lp-draw d16" /></div>
              </div>
            </div>
            <div data-rv style={{ flexBasis: 400 }}>
              {head(
                t("Členovia sa nemusia prihlasovať", "Members never have to log in"),
                <>
                  {t("Účet má len ten, kto skupinu založí. Ostatní dostanú odkaz, vyberú si svoje meno a môžu pridávať výdavky.", "Only the person who creates the group has an account. Everyone else gets a link, picks their name and starts adding expenses.")}
                  {more("Bez registrácie, hesla aj overovacích e-mailov.", "No sign-up, password or confirmation email.")}
                </>,
              )}
              <ol className="lp-steps lp-stag d3">
                {[
                  [t("Založ skupinu", "Create a group"), t("Názov, mena a mená ľudí.", "A name, a currency and who is in.")],
                  [t("Pošli odkaz", "Send the link"), t("Napríklad do skupinového chatu.", "To your group chat, for example.")],
                  [t("Pridávajte výdavky", "Add expenses"), t("Kwit priebežne počíta, kto komu dlží.", "Kwit keeps track of who owes whom.")],
                ].map(([a, b], i) => <li key={a}><span className="lp-num" aria-hidden="true">{i + 1}</span><span><b>{a}</b><span className="lp-sm-hide">{b}</span></span></li>)}
              </ol>
            </div>
          </div>
        </Section>

        <Section id="pohlad">
          <ViewDemo lang={lang}>
            {head(
              t("Vidíš len svoje, alebo celú skupinu", "See just your part, or the whole group"),
              <>
                <span className="lp-sm-hide">{t("Nie každý chce čítať všetky účty.", "Not everyone wants to read every bill.")} </span>
                {t("Člen si prepne, čo ho zaujíma, a Kwit si to zapamätá.", "Each member picks what they care about and Kwit remembers it.")}
              </>,
            )}
          </ViewDemo>
        </Section>

        <Section id="kategorie">
          <CatsDemo lang={lang} icons={CAT_ICONS}>
            {head(
              t("Jednoduché kategórie, pekný prehľad", "Simple categories, a clear overview"),
              <>
                {t("Pri zapisovaní výdavku ťukneš na kategóriu. Kwit ju hneď započíta do grafu", "Tap a category when you add an expense. Kwit counts it into the chart")}
                {more("a ty vidíš, koľko si minul na jedlo, dopravu alebo ubytovanie", "straight away and you see how much went on food, transport or your stay")}.
              </>,
            )}
          </CatsDemo>
        </Section>

        <Section id="specialne">
          <div data-rv>
            {head(
              t("Keď sa účet nedá len tak vydeliť", "When a bill won’t just divide evenly"),
              t("Reštaurácia a bankomat v zahraničí. Dve situácie, pri ktorých sa bežne vyťahuje kalkulačka.", "A restaurant table and an ATM abroad: two moments when people usually reach for a calculator."),
            )}
          </div>
          <div className="lp-cards">
            <Card style={{ flex: "1.25 1 480px" }}>
              <h3 className="lp-h3">{t("Bloček z reštaurácie", "The restaurant bill")}</h3>
              <p>
                {t("Každý má svoje jedlo, vodu pili len niektorí a tringelt ide na všetkých.", "Everyone has their own meal, only some shared the water and the tip is on all of you.")}
                {more("Zapíšeš to raz a Kwit dopočíta podiely.", "Enter it once and Kwit works out the shares.")}{" "}
                {t("Ťukni na mená a vyskúšaj si to.", "Tap the names to try it.")}
              </p>
              <BillDemo lang={lang} />
            </Card>
            <Card className="d1 lp-col" style={{ flexBasis: 380 }}>
              <h3 className="lp-h3">{t("Hotovosť z bankomatu", "Cash from the ATM")}</h3>
              <p>{t("Zapíšeš, koľko si vybral a koľko ti odišlo z účtu. Kurz aj s poplatkom potom Kwit použije pri každom výdavku z tejto hotovosti a ukáže, koľko ti zostáva.", "Enter how much you withdrew and what left your account. Kwit uses that rate, fee included, for every expense you pay from this cash and shows how much is left.")}</p>
              <div className="lp-inset lp-cash">
                <div className="lp-cash-top"><span className="lp-tile warm lp-pop d3"><Ico name="cash" size={24} width={2} color="#7a5200" /></span><span><b>{t("Výber hotovosti", "Cash withdrawal")}</b><span>{t("Jana, Marrákeš", "Jana, Marrakesh")}</span></span></div>
                <div className="lp-lines lp-stag d4">
                  <div><span>{t("Dostala v hotovosti", "Cash in hand")}</span><b>{dirham(2000, lang)}</b></div>
                  <div><span>{t("Z účtu odišlo aj s poplatkom", "Left the account, fee included")}</span><b>{euro(19200, lang)}</b></div>
                  <div><span>{t("Skutočný kurz", "Actual rate")}</span><b>{dirham(100, lang)} = {euro(960, lang)}</b></div>
                </div>
                <div data-loop="8000" data-kids>
                  <b className="lp-cash-paid">{t("Platené z hotovosti", "Paid from this cash")}</b>
                  <div className="lp-lines strong">
                    <div className="lp-in"><span>{t("Taxi z letiska", "Airport taxi")} · {dirham(350, lang)}</span><b>{euro(3360, lang)}</b></div>
                    <div className="lp-in d2"><span>{t("Ovocie na trhu", "Market fruit")} · {dirham(250, lang)}</span><b>{euro(2400, lang)}</b></div>
                  </div>
                  <div className="lp-between lp-left"><span>{t("Zostáva v peňaženke", "Left in the wallet")}</span><b data-cnt="1000" data-from="2000">{dirham(1400, lang)}</b></div>
                  <div className="lp-bar thick"><div className="lp-drain d10" /></div>
                </div>
              </div>
            </Card>
          </div>
        </Section>

        <Section id="dalsie">
          <div data-rv>{head(t("A všetko ostatné, čo čakáš", "And everything else you would expect"))}</div>
          <div className="lp-cards">
            <Card className="lp-wide" style={{ flex: "2 1 600px" }}>
              <div>
                <h3 className="lp-h3">{t("Štyri spôsoby delenia", "Four ways to split")}</h3>
                <p>{t("Rovnako, sumami, percentami alebo váhami. Výdavok môže zaplatiť aj viac ľudí naraz a súčet vždy sedí na cent.", "Equally, by amount, by percentage or by weight. Several people can pay for one expense and the total always adds up to the cent.")}</p>
              </div>
              <ModeDemo lang={lang} />
            </Card>
            {feature(
              <div className="lp-bubbles" data-loop="7500" data-kids role="img" aria-label={t("Bublinový graf zostatkov: Jana je v pluse, Mia a Peter dlžia", "Bubble chart of balances: Jana is owed money, Mia and Peter owe")}><Bubbles lang={lang} /></div>,
              t("Zostatky v bublinách", "Balances as bubbles"),
              t("Hneď vidíš, kto je v pluse a kto dlží. Väčšia bublina znamená väčšiu sumu.", "See at a glance who is owed and who owes. A bigger bubble means a bigger amount."),
              "d1",
            )}
            {feature(
              <div className="lp-settle lp-stag d2" data-loop="8000">
                {([["Mia", 4210], ["Peter", 1850]] as const).map(([who, sum]) => (
                  <div key={who}><span className="lp-grow"><b>{who}</b> {t("pošle", "pays")} <b>{t("Jane", "Jana")}</b></span><b>{euro(sum, lang)}</b><span className="lp-badge d4"><Ico name="qr" size={19} width={2} /></span></div>
                ))}
              </div>,
              t("Vyrovnanie cez QR kód", "Settle up with a QR code"),
              t("Kwit navrhne, kto má komu poslať peniaze. Kód PAY by square načítaš v bankovej appke, IBAN aj suma sú už vyplnené.", "Kwit suggests who should pay whom. Scan the PAY by square code in a Slovak banking app and the IBAN and amount are already filled in."),
            )}
            {feature(
              <div className="lp-changes lp-stag d2" data-loop="7500">
                {change("food", "pencil", t("Večera na námestí", "Dinner on the square"), t("Upravila Mia", "Edited by Mia"), 6390, 5890)}
                {change("transport", "trash", t("Autobus na letisko", "Airport bus"), t("Zmazal Peter", "Deleted by Peter"), 960)}
              </div>,
              t("História zmien", "History of changes"),
              t("Vidíš, kto čo pridal, upravil alebo zmazal a aká suma tam bola predtým. Nikto tak nezmení účty potichu.", "See who added, edited or deleted what, and what the amount was before. Nobody can quietly change the bill."),
              "d1",
            )}
            {feature(
              <div className="lp-fx">
                <span>{t("Hotel kartou", "Hotel by card")}<b>{dirham(1200, lang)}</b></span>
                <Ico name="arrow" size={22} width={2.4} color="var(--ac-dk)" className="lp-nudge" />
                <span>{t("v skupine", "in the group")}<b className="lp-pop" data-loop="6500" data-cnt="300">{euro(11160, lang)}</b></span>
              </div>,
              t("Cudzie meny", "Foreign currencies"),
              t("Zadáš sumu v mene, v ktorej si platil. Aktuálny kurz sa načíta sám, prípadne ho prepíšeš.", "Enter the amount in the currency you paid. The current rate loads by itself and you can change it."),
              "d2",
            )}
          </div>
        </Section>

        <Section id="funkcie">
          <div className="lp-all">
            <div data-rv>{head(t("Všetko v jednej appke", "Everything in one app"))}</div>
            <div className="lp-all-grid">
              {[
                { name: t("Výdavky", "Expenses"), items: [t("Delenie rovnako, sumami, percentami a váhami", "Split equally, by amount, percentage or weight"), t("Spoločné položky a tringelt", "Shared items and tips"), t("Viac platiteľov naraz", "Several payers at once"), t("Kalkulačka priamo pri sume", "Calculator in the amount field"), t("Vlastné kategórie", "Custom categories")] },
                { name: t("Peniaze", "Money"), items: [t("Výdavky v cudzích menách", "Expenses in foreign currencies"), t("Výbery hotovosti aj s poplatkom", "Cash withdrawals, fees included"), t("Návrh vyrovnania", "Suggested settle-up"), t("IBAN a platba cez QR", "IBAN and QR payments"), t("Prevody medzi členmi", "Transfers between members")] },
                { name: t("Skupina", "Group"), items: [t("Pripojenie odkazom bez účtu", "Join by link, no account"), t("Pohľad Iba moje alebo Celá skupina", "Just mine or whole group view"), t("História všetkých zmien", "History of every change"), t("Fotka a farba skupiny", "Group photo and color"), t("Archív starých skupín", "Archive for old groups")] },
                { name: t("Aplikácia", "App"), items: [t("V prehliadači aj na ploche", "In the browser or on your home screen"), t("Pridávanie bez internetu", "Add expenses offline"), t("Prenos do iného zariadenia kódom", "Move to another device with a code"), t("Prehľad výletov", "Trip overviews"), t("Export do CSV a Excelu", "Export to CSV and Excel")] },
              ].map((c, i) => <div key={c.name} data-rv><h3 className="lp-in">{c.name}</h3>{checks(c.items, i ? `d${i}` : "")}</div>)}
            </div>
          </div>
        </Section>

        <Section id="opensource">
          <div className="lp-duo code">
            <div data-rv style={{ flexBasis: 420 }}>
              {head(
                t("Open source, aby si nemusel veriť na slovo", "Open source, so you can check for yourself"),
                t("Kwit beží na Next.js, TypeScripte a Supabase. Tabuľky v databáze sú zamknuté a k údajom skupiny sa dostane len ten, kto má jej tajný odkaz.", "Kwit runs on Next.js, TypeScript and Supabase. The database tables are locked and only someone with a group’s secret link can reach its data."),
              )}
              <a className="lp-btn dark" href={GITHUB_URL}><Ico name="github" width={2} />{t("Pozrieť kód na GitHube", "View the code on GitHub")}</a>
            </div>
            <div data-rv className="lp-term lp-in" style={{ flexBasis: 420 }}>
              <div data-loop="9000">
                {([[`git clone ${GITHUB_URL}`, "d4"], ["cd kwit", "d12"], ["npm install", "d16"]] as const).map(([c, d]) => <div key={c} className={`lp-type ${d}`}><i>$</i> {c}</div>)}
                <div><span className="lp-type d24"><i>$</i> npm run dev</span><span className="lp-caret" aria-hidden="true" /></div>
              </div>
            </div>
          </div>
        </Section>

        <Section>
          <div data-rv className="lp-end">
            <span className="lp-pop" data-loop="6000"><Coin size={96} anim="done" delay="d3" /><Confetti delay="d10" /></span>
            <h2 className="lp-in d4">{t("Ďalší výlet už s Kwitom", "Take Kwit on your next trip")}</h2>
            <p className="lp-in d5">{t("Zadarmo, bez inštalácie, v prehliadači.", "Free, in your browser, nothing to install.")}</p>
            <a className="lp-btn" href={APP(lang)}>{openKwit}</a>
            {lang === "en" && <p className="lp-fine">The app itself is currently in Slovak.</p>}
          </div>
        </Section>
      </main>

      <footer className="lp-foot">
        <div>
          <b>kwit</b>
          <a href={APP(lang)}>{t("Aplikácia", "App")}</a>
          <a href={DEMO(lang)}>{t("Ukážka", "Demo")}</a>
          <a href={GITHUB_URL}>GitHub</a>
          <a href={`${GITHUB_URL}/blob/main/LICENSE`}>{t("Licencia MIT", "MIT license")}</a>
          <MotionToggle lang={lang} />
        </div>
      </footer>
    </MotionRoot>
  );
}
