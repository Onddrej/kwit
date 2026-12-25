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
* Jazyk rozhrania: slovenčina a angličtina, prepína sa v Profile

## Účty a prístup

* Prihlásiť sa musí len správca, teda ten, kto zakladá a spravuje skupiny (odkazom zaslaným na e-mail, bez hesla)
* Prihlásenie je zatiaľ len odkazom zaslaným na e-mail (magic link), bez hesla a bez prihlásenia cez Google alebo iné služby. Dôvod: prihlasovať sa budú hlavne správcovia, ktorým stačí prihlásenie raz, a väčšina ľudí bude skupinu len pozerať a nechce si zakladať účet. Ak sa objavia ďalšie dôvody (časté prihlasovanie z viacerých zariadení, doručovanie e-mailov), možno prejsť na klasické prihlásenie, napríklad cez Google, alebo pridať heslo
* Ostatní sa do skupiny dostanú cez zdieľaný odkaz, bez účtu a bez registrácie
* Kto má odkaz, môže skupinu pozerať aj pridávať a upravovať transakcie; existuje len jeden odkaz (bez samostatného odkazu len na čítanie)
* Skupinu možno pozerať bez zadania mena; meno sa pýta až pri prvej úprave: používateľ vyberie zo zoznamu členov skupiny, ktorý je on (alebo sa pridá ako nový člen), voľba sa zapamätá v prehliadači a dá sa zmeniť
* Každá transakcia si pamätá autora (kto ju pridal a kto ju naposledy upravil), aby ho mala história aktivity; ide o dôveru medzi členmi, bez hesiel
* Správca navyše spravuje členov, kategórie výdavkov, odkaz (môže ho vygenerovať nanovo, čím starý prestane platiť) a archiváciu

## Skupiny a členovia

* Skupina má názov, jednu základnú menu a voliteľnú profilovú fotku, ktorá sa zobrazuje v zozname skupín aj v hlavičke skupiny
* Základná mena sa volí pri založení skupiny (EUR, CZK, USD, GBP, PLN, HUF, CHF) a potom sa už nedá zmeniť; všetky sumy, zostatky a vyrovnanie skupiny sú v nej
* Správca môže pridať člena bez účtu, ktorého možno neskôr prepojiť so skutočným používateľom
* Člena možno upraviť cez ceruzku v záložke Členovia: otvorí sa okno na zmenu mena, prepnutie „to som ja“ a odstránenie; v archivovanej skupine sa ceruzka nezobrazuje
* Meno člena možno zmeniť kedykoľvek; platia rovnaké pravidlá ako pri pridávaní (najviac 40 znakov, bez duplicít). Nové meno sa ukáže aj pri starých transakciách a zmena sa zapíše do histórie aktivity. Výnimkou sú názvy už zaznamenaných vyrovnaní („Peter → Ondrej“), ktoré ostávajú tak, ako boli uložené
* Odstrániť možno len člena bez transakcií a s nulovým zostatkom; inak okno namiesto tlačidla povie dôvod (nevyrovnaný zostatok alebo počet transakcií)
* Kým appka nevie, kto je používateľ, je tlačidlo „To som ja“ priamo v riadku každého člena; po výbere ostane štítok „ty“ a voľba sa mení v okne ceruzky
* Správca môže skupinu archivovať; archivovaná skupina je len na čítanie

## Transakcie

* Typy: výdavok a prevod medzi členmi
* Transakcia má názov, sumu, dátum, typ a voliteľnú poznámku
* Poznámka je viditeľná hneď v zozname transakcií po otvorení skupiny
* Výdavok môže mať viacerých platiteľov
* Spôsoby delenia: rovnomerne, presnými sumami, percentami, váhami
* Formulár priebežne ukazuje podiel každého člena a nedovolí uloženie, ak sa delenie nezhoduje s celkovou sumou
* Pri delení, ktoré nevychádza na centy (napr. 10 € na 3), dostane zvyšný cent prvý účastník
* Pri delení presnými sumami možno rozdiel medzi celkovou sumou a súčtom zadaných súm (napríklad poplatok za stôl alebo tringelt) rozdeliť rovnomerne ako spoločnú časť. Predvolene sa delí medzi členov so zadanou sumou a výber sa dá zmeniť. Spoločná časť sa prepočíta pri každej zmene celkovej sumy; kým ju používateľ nerozdelí, formulár hlási chýbajúcu sumu
* Sumu člena pri delení presnými sumami možno zadať aj ako výpočet (napríklad 12,90 + 4,50)
* Každý výdavok má kategóriu. Nová skupina má 7 predvolených (Letenky, Ubytovanie, Doprava, Jedlo, Atrakcie, Pitie, Iné; predvolená je Iné); prevody kategóriu nemajú
* Kategórie si upravuje každá skupina zvlášť a mení ich len správca: predvolené možno premenovať, prefarbiť, zmeniť im ikonu, zoradiť a skryť; vlastné (najviac 16 kategórií v skupine) majú názov, jednu z 18 farieb (rovnakej sýtosti ako predvolené; farba, ktorú už má iná kategória, je označená) a jednu z vybraných ikon appky, v ktorých sa dá hľadať po slovensky (aj bez diakritiky) aj po anglicky a ktoré sa navrhnú podľa názvu kategórie. Vlastnú bez výdavkov možno zmazať; vlastnú s výdavkami možno skryť, alebo zmazať a jej výdavky sa presunú do Iné. Skrytá sa neponúka pri novom výdavku, ale ostáva pri starých a v súhrne. „Iné“ sa skryť ani zmazať nedá
* Úprava kategórií vyžaduje pripojenie a zapíše sa do histórie aktivity
* Neskôr: šablóny kategórií pri zakladaní skupiny (napr. Výlet, Domácnosť, Oslava)
* Transakcie možno upravovať a mazať; každá zmena sa zobrazí v histórii aktivity
* Výdavok možno zadať aj v inej mene, než je základná mena skupiny (napr. marocký dirham): suma sa hneď prepočíta na základnú menu podľa aktuálneho kurzu a v nej sa aj ukladá; spolu s ňou sa uloží pôvodná suma, mena a použitý kurz, ktorý sa dá ručne upraviť; zostatky sa počítajú len zo súm v základnej mene a kurz sa po zadaní už nemení
* Pri výdavku v inej mene je v nej celý formulár: delenie (všetky spôsoby), spoločná časť, sumy viacerých platiteľov aj hlásenia o chýbajúcej sume. Pri uložení sa sumy členov a platiteľov prepočítajú na základnú menu pomerne tak, aby ich súčet presne sedel s prepočítanou sumou výdavku; zadané sumy v pôvodnej mene sa uložia tiež, aby ich úprava výdavku obnovila presne
* Ak transakciu počas úpravy medzitým zmenil niekto iný, formulár na to upozorní a ponúkne načítanie novej verzie; uloženie cudzie zmeny prepíše až po potvrdení

## Zostatky a vyrovnanie

* Zostatky sa počítajú z transakcií
* Bublinový graf: veľkosť bubliny vyjadruje sumu, farba to, či je člen v pluse alebo v mínuse
* Navrhované platby možno jedným kliknutím zaznamenať ako prevod
* Navrhované vyrovnanie má do 16 nevyrovnaných členov najmenší možný počet platieb; pri väčších skupinách ich je najviac o jednu menej než nevyrovnaných členov
* V pohľade Iba moje je pri každej platbe, ktorú má používateľ zaplatiť, odkaz „Prečo práve {meno}?“. Otvorí vysvetlenie, že dlh je voči celej skupine, s výpočtom (podiely spolu, zaplatené, prevody, zostáva doplatiť) a tlačidlom, ktoré presunie na Moje transakcie a zvýrazní ich
* V Mojich transakciách je hlavnou sumou riadku podiel používateľa, celková suma výdavku je uvedená menším písmom pod ním

## Prehľad a export

* Hlavná stránka zobrazuje skupiny používateľa a jeho celkový zostatok; sumy v rôznych menách sa nesčítavajú, každá mena má vlastný zostatok
* Transakcie možno filtrovať podľa člena a typu
* Transakcie skupiny možno exportovať do CSV
* Skupina ukazuje súčet výdavkov po kategóriách (záznam z výletu, ktorý si používateľ doteraz robil v Exceli)
* Súhrn po kategóriách možno skopírovať do schránky ako tabuľku, ktorá sa po vložení do Excelu alebo Google Sheets rozloží do stĺpcov; súčty sú vzorce, nie hotové čísla. Každá kategória skupiny, aj vlastná, má v tabuľke samostatný riadok v poradí a s názvom zo skupiny; skrytá kategória len vtedy, ak má výdavky. Riadok Iné má v stĺpci poznámka názvy všetkých svojich výdavkov oddelené čiarkou a medzerou, aby bolo jasné, čo v ňom je

* Záložka Výlety: zoznam skupín s výdavkami (suma, cena na deň, skladaný pruh kategórií) a detail výletu s koláčom kategórií a kopírovaním tabuľky; prehľad minutých peňazí spolu sa nezobrazuje

## Dizajn a navigácia

* Vizuálny štýl Mint Fresh, referenčné obrazovky sú v `design-final.html`
* Navigácia: biela spodná lišta (Skupiny, Aktivita, Výlety, Profil) so stredovým tlačidlom plus
* Pridanie výdavku alebo prevodu je jedna obrazovka: typ, názov, poznámka, suma s kalkulačkou, platiteľ, dátum, spôsob delenia, podiel každého člena a kontrola súčtu

## PWA

* Aplikáciu možno nainštalovať z prehliadača
* Appka sa dá otvoriť a prezerať aj bez internetu: otvorí sa každá obrazovka, aj taká, ktorú používateľ ešte nikdy neotvoril
* Bez internetu sa dá len pridávať: nový výdavok alebo prevod (vrátane zaznamenania navrhovanej platby). Uloží sa do zariadenia, v zozname má značku „čaká na odoslanie" a odošle sa, keď používateľ appku otvorí s internetom. Pri ukladaní appka výslovne povie, že výdavok je zatiaľ len v tomto telefóne
* Všetko, čo mení alebo maže existujúce veci, ide len s pripojením: úprava a zmazanie transakcie, pridanie, premenovanie a odstránenie člena, názov, fotka a farba skupiny. Dôvod: webová appka na pozadí nič neodošle, takže stará úprava by mohla doraziť o týždeň a prepísať, čo medzitým urobili ostatní. Bez pripojenia appka takúto zmenu neuloží a povie prečo
* Výnimka: vlastný výdavok, ktorý ešte čaká na odoslanie, sa dá upraviť aj zmazať offline, lebo ho nikto iný nemá
* Pripojenie novej skupiny odkazom, založenie skupiny a prihlásenie vyžadujú internet

## Synchronizácia a bezpečnosť dát

* Nový výdavok alebo prevod sa zapíše hneď v zariadení a odošle sa na server, len čo je spojenie; uložený výdavok sa nikdy nestratí potichu
* Pri výpadku siete alebo dočasnej chybe servera nový výdavok čaká vo fronte a skúša sa znova
* Úprava, zmazanie a zmeny členov či skupiny sa v zariadení zapíšu až po potvrdení servera; pri neúspechu ostane formulár otvorený s vyplnenými údajmi
* Ak server zmenu odmietne (napr. odkaz medzičasom prestal platiť), zmena ostane uložená medzi neuloženými; používateľ ju vidí v červenom pruhu a môže ju poslať znova alebo zahodiť
* Ak je úložisko zariadenia plné, appka na to výrazne upozorní
* Appka sa servera pýta len na to, či sa skupina zmenila, a celú ju sťahuje iba po zmene

## Prvý prototyp

* Obsahuje: skupiny, členovia, výdavky so sprievodcom, zostatky s bublinami a navrhované vyrovnanie
* Neskôr: prihlásenie správcu, zdieľaný odkaz, export CSV, archivácia a PWA

## Čo robiť nebudeme

* QR platba (PAY by square) pri vyrovnaní, teda uložený IBAN člena a kód na naskenovanie v bankovej appke

## Nerozhodnuté

* Viac mien v skupine, fotky bločkov, opakované výdavky (zadanie "mimo rozsahu" ti nesedelo)
