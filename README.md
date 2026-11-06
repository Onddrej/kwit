# Kwit

Webová aplikácia na zdieľanie skupinových výdavkov (inšpirovaná Settle Up). Zadanie je v [specifikacia.md](specifikacia.md), dizajn v [design-final.html](design-final.html).

## Prvá verzia (prototyp)

- skupiny s fotkou, členovia (aj bez účtu)
- výdavky a prevody s kalkulačkou, viacerými platiteľmi a delením rovnomerne, sumami, percentami alebo váhami
- zostatky v bublinovom grafe a navrhované vyrovnanie, ktoré sa dá jedným klikom zaznamenať ako prevod
- dáta sa zatiaľ ukladajú len v prehliadači (`src/lib/store.ts`), Supabase a prihlásenie prídu neskôr

## Spustenie

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # testy logiky delenia, zostatkov a vyrovnania
npm run build
```

Next.js 16 (App Router) + TypeScript.

## Nasadenie a databáza

- Ostrá verzia: https://kwit-split.vercel.app (Vercel, osobný účet `onddrej`; `kwit.vercel.app` je cudzia stránka, nie táto appka). Každý push do `main` sa nasadí automaticky.
- Databáza: Supabase projekt `kwit` (región Európa). SQL je v `supabase/` (`001_schema.sql`, `002_currency.sql`, `003_auth_history.sql`), spúšťa sa postupne v SQL editore.
- Premenné prostredia: `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (lokálne v `.env.local`, na Vercele v nastaveniach projektu). Sú verejné, bezpečnosť zabezpečujú databázové funkcie.
- Prihlásenie správcu: odkaz na e-mail (Supabase Auth). Adresy sú v Authentication → URL Configuration.
