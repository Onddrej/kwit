# Kwit

Webová aplikácia na zdieľanie skupinových výdavkov (inšpirovaná Settle Up). Je zadarmo a open source.

- Appka: https://kwit-split.vercel.app ([ukážka bez registrácie](https://kwit-split.vercel.app/demo))
- Produktová stránka: [po slovensky](https://kwit-split.vercel.app/o-kwite), [in English](https://kwit-split.vercel.app/en)

Zadanie je v [specifikacia.md](specifikacia.md), dizajn v [design-final.html](design-final.html).

## Čo appka vie

- skupiny s fotkou a farbou, členovia bez účtu; základná mena sa volí pri založení skupiny a potom sa nemení
- výdavky a prevody s kalkulačkou, viacerými platiteľmi a delením rovnomerne, sumami, percentami alebo váhami; výdavok v inej mene sa prepočíta na menu skupiny
- zostatky v bublinovom grafe a navrhované vyrovnanie, ktoré sa dá zaznamenať ako prevod
- história zmien (Aktivita), prehľad výletov po kategóriách, export do CSV a tabuľka pre Excel
- prihlásenie správcu odkazom na e-mail, zdieľanie skupiny tajným odkazom, archivácia
- inštalovateľná PWA, ktorá funguje aj bez internetu

## Ako sú uložené dáta

- Zdroj pravdy je Supabase. V prehliadači je lokálna kópia (`src/lib/store.ts`), z ktorej appka číta a do ktorej zapisuje ako prvej.
- Bez pripojenia sa dá len pridávať. Nový výdavok alebo prevod ide do fronty a odošle sa na server, len čo je spojenie. Pri výpadku siete alebo dočasnej chybe servera vo fronte čaká. Ak ho server odmietne, presunie sa medzi neuložené zmeny, ktoré používateľ vidí a môže poslať znova. Potichu sa nezahodí nič.
- Úprava a zmazanie transakcie, členovia a nastavenia skupiny idú na server priamo a lokálne sa zapíšu až po jeho potvrdení (funkcia `online` v `store.ts`). Vo fronte tak nikdy neleží stará úprava, ktorá by neskôr prepísala zmeny ostatných.
- Appka sa každých 15 sekúnd jedným malým dopytom opýta na verzie skupín (`get_versions`) a celú skupinu sťahuje len po zmene.
- Service worker (`public/sw.js`) si vopred uloží kostru každej obrazovky a jej súbory, takže offline sa otvorí aj obrazovka, ktorú používateľ ešte nevidel. Novú obrazovku treba pridať do zoznamu `ROUTES` v tomto súbore.

## Produktová stránka

Adresy `/o-kwite` a `/en` sú tá istá stránka v dvoch jazykoch (`src/components/landing/`, texty sú v `Landing.tsx` ako `t("po slovensky", "in English")`). Je statická a nezúčastňuje sa synchronizácie, ukážky ani offline režimu, preto nepatrí do `ROUTES` v `public/sw.js`. Štýly sú v `landing.css` pod triedou `.lp`, aby neovplyvnili appku.

## Spustenie

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # testy logiky delenia, zostatkov, vyrovnania a pravidiel synchronizácie
npm run build
```

Next.js 16 (App Router) + TypeScript.

## Nasadenie a databáza

- Ostrá verzia: https://kwit-split.vercel.app (Vercel, osobný účet `onddrej`; `kwit.vercel.app` je cudzia stránka, nie táto appka). Každý push do `main` sa nasadí automaticky.
- Databáza: Supabase projekt `kwit` (región Európa). SQL je v `supabase/`, súbory `001` až `007` sa spúšťajú postupne v SQL editore. Tabuľky sú zamknuté (RLS bez politík), všetko ide cez funkcie, ktoré overia tajný odkaz skupiny.
- Po pridaní nového súboru do `supabase/` ho treba v SQL editore spustiť ručne. Appka je napísaná tak, aby fungovala pred spustením `007_versions.sql` aj po ňom. Premenovanie člena potrebuje `008_member_rename.sql`; bez nej appka pri pokuse o zmenu mena ukáže upozornenie a nič nepokazí. Vlastné kategórie výdavkov potrebujú `009_categories.sql`; bez nej skupiny používajú predvolených 7 kategórií a pri uložení kategórií appka ukáže upozornenie. Výbery hotovosti v cudzej mene potrebujú `011_cash.sql`; bez nej server výber odmietne a appka ho nechá medzi neuloženými zmenami. IBAN členov na vyrovnanie potrebuje `012_member_iban.sql`; bez nej sa IBAN neukáže a jeho uloženie skončí upozornením. `013_hardening.sql` appku nemení: autora zmien v histórii berie len z členov skupiny, pridáva limity veľkosti fotky a rozdelenia výdavku, berie anonymom právo zakladať skupiny a pridáva indexy. Pred spustením pusti overovacie dopyty z jej hlavičky. Poloha miniatúry fotky skupiny (štvorec v zozname skupín) potrebuje `014_photo_thumb.sql`; bez nej sa fotka uloží normálne a miniatúra je vždy zo stredu. Rovnaké poradie skupín na všetkých zariadeniach jedného účtu potrebuje `015_group_order.sql`; bez nej si poradie pamätá len zariadenie.
- Premenné prostredia: `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (lokálne v `.env.local`, na Vercele v nastaveniach projektu). Sú verejné, bezpečnosť zabezpečujú databázové funkcie.
- Prihlásenie správcu: odkaz na e-mail (Supabase Auth). Adresy sú v Authentication → URL Configuration.

## Licencia

[MIT](LICENSE)
