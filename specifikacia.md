# Kwit – expense splitting app

Webová aplikácia na zdieľanie skupinových výdavkov, inšpirovaná Settle Up. Stavať ju bude jeden človek.

## Čo si určil ty

* Inšpirácia: Settle Up. Web a namiesto mobilnej appky inštalovateľná Chrome appka (PWA)
* Zakladanie skupín, správa členov a pridávanie výdavkov
* Výdavky majú rôzne typy: výdavok (expense), prevod (transfer) a ďalšie
* Pri zadávaní výdavku je implicitne zabudovaná kalkulačka
* Pri každej skupine je vizuálne spracované, kto koľko dlží alebo je v pluse, napr. pomocou veľkosti bublín
* Každá skupina navrhuje, ako najjednoduchšie vyrovnať dlhy
* Skupinu si možno pozrieť hneď po dostaní odkazu, bez účtu a bez registrácie
* Hosting zatiaľ na Verceli

## Technológie

* Next.js (App Router) + TypeScript, hosting na Verceli
* Supabase: Postgres databáza, prihlásenie a úložisko fotiek skupín
* Jazyk rozhrania: slovenčina, texty pripravené na neskorší preklad

## Účty a prístup

* Prihlásiť sa musí len správca, teda ten, kto zakladá a spravuje skupiny (Google alebo e-mail a heslo)
* Ostatní sa do skupiny dostanú cez zdieľaný odkaz, bez účtu a bez registrácie
* Kto má odkaz, môže skupinu pozerať aj pridávať a upravovať transakcie
* Správca navyše spravuje členov, odkaz (môže ho vygenerovať nanovo, čím starý prestane platiť) a archiváciu

## Skupiny a členovia

* Skupina má názov, jednu menu a voliteľnú profilovú fotku, ktorá sa zobrazuje v zozname skupín aj v hlavičke skupiny
* Správca môže pridať člena bez účtu, ktorého možno neskôr prepojiť so skutočným používateľom
* Člena s nenulovým zostatkom nemožno odstrániť
* Správca môže skupinu archivovať; archivovaná skupina je len na čítanie

## Transakcie

* Typy: výdavok a prevod medzi členmi
* Transakcia má názov, sumu, dátum, typ a voliteľnú poznámku
* Poznámka je viditeľná hneď v zozname transakcií po otvorení skupiny
* Výdavok môže mať viacerých platiteľov
* Spôsoby delenia: rovnomerne, presnými sumami, percentami, váhami
* Formulár priebežne ukazuje podiel každého člena a nedovolí uloženie, ak sa delenie nezhoduje s celkovou sumou
* Pri delení, ktoré nevychádza na centy (napr. 10 € na 3), dostane zvyšný cent prvý účastník
* Každý výdavok má jednu z 7 kategórií: Letenky, Ubytovanie, Doprava, Jedlo, Atrakcie, Pitie, Iné (predvolená je Iné); prevody kategóriu nemajú
* Transakcie možno upravovať a mazať; každá zmena sa zobrazí v histórii aktivity

## Zostatky a vyrovnanie

* Zostatky sa počítajú z transakcií
* Bublinový graf: veľkosť bubliny vyjadruje sumu, farba to, či je člen v pluse alebo v mínuse
* Navrhované platby možno jedným kliknutím zaznamenať ako prevod

## Prehľad a export

* Hlavná stránka zobrazuje skupiny používateľa a jeho celkový zostatok
* Transakcie možno filtrovať podľa člena a typu
* Transakcie skupiny možno exportovať do CSV
* Skupina ukazuje súčet výdavkov po kategóriách (záznam z výletu, ktorý si používateľ doteraz robil v Exceli)
* Súhrn po kategóriách možno skopírovať do schránky ako tabuľku, ktorá sa po vložení do Excelu alebo Google Sheets rozloží do stĺpcov; súčty sú vzorce, nie hotové čísla

## Dizajn a navigácia

* Vizuálny štýl Mint Fresh, referenčné obrazovky sú v `design-final.html`
* Navigácia: biela spodná lišta (Skupiny, Aktivita, Profil) so stredovým tlačidlom plus
* Pridanie výdavku alebo prevodu je jedna obrazovka: typ, názov, poznámka, suma s kalkulačkou, platiteľ, dátum, spôsob delenia, podiel každého člena a kontrola súčtu

## PWA

* Aplikáciu možno nainštalovať z prehliadača
* Offline úpravy nie sú súčasťou rozsahu; aplikácia zrozumiteľne zobrazí, že je offline

## Prvý prototyp

* Obsahuje: skupiny, členovia, výdavky so sprievodcom, zostatky s bublinami a navrhované vyrovnanie
* Neskôr: prihlásenie správcu, zdieľaný odkaz, export CSV, archivácia a PWA

## Nerozhodnuté

* Ako sa pri úprave cez odkaz (bez účtu) určí, kto zmenu urobil, aby mala história aktivity autora
* Či popri odkaze na úpravy existuje aj odkaz len na čítanie
* Viac mien v skupine, fotky bločkov, opakované výdavky (zadanie "mimo rozsahu" ti nesedelo)
