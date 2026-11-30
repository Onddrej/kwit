# IBAN člena na vyrovnanie

## Prečo
Pri vyrovnaní sa dnes IBAN pýta v chate a prepisuje ručne. Kto má dostať peniaze, zadá IBAN raz a tí, čo mu
majú poslať, ho skopírujú (alebo naskenujú QR) priamo pri platbe.

## Cieľ
- Člen skupiny môže mať IBAN na prijímanie platieb.
- Pri platbe vo vyrovnaní sa ukáže okno „Zaplatiť“: IBAN s bankou, suma a správa, každé s Kopírovať,
  QR kód PAY by square a tlačidlo „Zaplatené“ (zaznamená prevod ako dnes).
- Zadanie: výzva „Pridaj svoj IBAN“ v „Iba moje“, keď mi ostatní dlhujú a IBAN nemám; trvalo v okne Upraviť člena.
- Voliteľne zapamätať IBAN v telefóne a ponúknuť ho v ďalších skupinách.

## Mimo rozsahu
revolut.me a podobné odkazy, české QR Platba a EPC QR, overenie vlastníka účtu.

## Rozhodnutia
- IBAN smie meniť ktokoľvek s odkazom skupiny (ako meno). Každá zmena ide do histórie aktivity
  (`member_iban_changed`) a okno Zaplatiť 7 dní po zmene upozorní, kto a kedy IBAN zmenil.
- QR len PAY by square (platí sa hlavne zo slovenských účtov).

## Prístupy
- **Stĺpce na členovi + serverová funkcia (zvolené).** `members.iban`, `members.iban_changed_at`,
  `members.iban_changed_by`; funkcia `set_member_iban(p_token, p_id, p_iban, p_author)` overí formát a kontrolný
  súčet, uloží a zapíše udalosť. Rovnaký vzor ako premenovanie člena (len s pripojením).
- Spoločný jsonb zoznam na skupine: prepisoval by súbežné zmeny.
- Len v telefóne: ostatní by IBAN nevideli.

## Návrh
- Migrácia `012_member_iban.sql`: stĺpce, funkcia, rozšírenie `get_group` o iban členov, nová akcia udalosti.
- `Member.iban?`, `ibanChangedAt?`, `ibanChangedBy?`; `setMemberIban` v store (online, ako `renameMember`).
- `lib/iban.ts`: normalizácia, overenie (dĺžka podľa krajiny, mod 97), formát po 4, názov banky pre SK.
- `PayPayment` (okno Zaplatiť) z riadkov vyrovnania v MyView aj v Celá skupina.
- QR: knižnica `bysquare` (zakódovanie PAY by square) a generátor QR ako SVG.
- Appka funguje aj pred spustením migrácie: bez stĺpca IBAN sa nič neukáže a uloženie skončí upozornením.
