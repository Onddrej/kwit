# Výbery hotovosti v cudzej mene

## Prečo
Na výlete do Maroka jeden člen vyberal dirhamy z bankomatu a ostatní si z hotovosti brali. Appka prepočítavala
MAD výdavky trhovým kurzom, no skutočný kurz výberu bol horší a bankomat si zobral poplatok. Rozdiel (~30 €)
niesol ten, kto vyberal, a zostatok hotovosti sa musel rátať ručne.

## Cieľ
- Zapísať výber hotovosti: kto, kedy, mena, koľko dostal v hotovosti, voliteľný poplatok bankomatu, koľko odišlo z účtu.
- Kurz výberu = suma z účtu ÷ hotovosť v ruke (poplatok je v ňom, nezapisuje sa ako výdavok).
- Pri výdavku v cudzej mene vybrať „Platené z“: hotovosť člena alebo „Karta alebo iný kurz“.
- Zobraziť, koľko hotovosti každému zostáva. Zvyšok na konci sa len zobrazí.
- Všetko sa ukazuje, až keď skupina použije inú menu, než je jej základná.

## Mimo rozsahu
- Prepočet starých výdavkov po úprave výberu (kurz sa uloží s výdavkom a ostáva).
- Vrátenie zvyšku hotovosti, spätná výmena.
- Spätné doplnenie výberov pre výlet do Maroka.

## Prístupy
- **A) Výber ako nový typ transakcie `withdrawal` (zvolené).** Platiteľ aj podiel je ten istý člen s rovnakou sumou,
  takže zostatky ostávajú nulové bez zmeny výpočtu. Zadarmo sa prevezme synchronizácia, offline fronta, história,
  verzie a export. Cena: miesta, ktoré zobrazujú alebo sčítavajú transakcie, musia výbery vynechať.
- B) Samostatná tabuľka `cash_withdrawals`: čistejšie oddelené, ale synchronizáciu, offline a históriu by bolo treba
  postaviť druhýkrát.

## Návrh
- `Transaction.type` = `"withdrawal"`: `amount` = suma z účtu v mene skupiny, `originalAmount` = hotovosť v ruke,
  `originalCurrency`, `exchangeRate` = amount ÷ originalAmount, `payers = [{ memberId, amount, fee? }]`,
  `splitMode = "exact"`, `shares = [{ memberId, value: amount }]`. `fee` je poplatok v cudzej mene (len na zobrazenie).
- Výdavok z hotovosti: jediný platiteľ s príznakom `cash: true` v `payers`. Nová databázová štruktúra netreba,
  len migrácia `011_cash.sql` povolí typ `withdrawal`.
- Zostatok hotovosti člena v mene = súčet hotovosti z výberov − súčet výdavkov v tej mene s `cash: true` u neho.
- Kurz pre výdavok z hotovosti: míňa sa od najstaršieho výberu; ak výdavok presiahne jeden výber, kurz sa zmieša
  (vážený priemer). Nad rámec všetkých výberov sa použije kurz posledného výberu a zostatok ide do mínusu (upozornenie).
- UI: položka „Výber hotovosti“ v menu plus, sekcia „Hotovosť“ na stránke skupiny, voľba „Platené z“ vo formulári
  výdavku. Výbery sa nezobrazujú v zozname transakcií ani v súčtoch.

## Rozhodnutia builderu
- Pri novom výdavku v cudzej mene sa predvolí hotovosť platiteľa, ak ju má.
- Pri hotovosti je kurz len na čítanie; na ručný kurz slúži „Karta alebo iný kurz“.
