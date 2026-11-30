# IBAN člena na vyrovnanie – plán implementácie

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Člen skupiny môže mať IBAN; kto mu má platiť, vidí pri vyrovnaní okno Zaplatiť s kopírovaním a QR PAY by square.

**Architecture:** IBAN je stĺpec na členovi, mení sa serverovou funkciou `set_member_iban` (len online, ako premenovanie) so záznamom v histórii. Čisté funkcie na overenie IBAN a QR sú v `src/lib`, UI je okno `PaySheet` a pole v `MemberEditor` plus výzva v `MyView`.

**Tech Stack:** Next 16, React 19, Supabase RPC, vitest; nové `bysquare@4.1.1`, `uqr@0.1.3` (obe staršie ako 2 týždne).

**Spec:** `docs/superpowers/specs/2026-11-30-member-iban-design.md`

## Global Constraints
- IBAN smie meniť ktokoľvek s odkazom; každá zmena = udalosť `member_iban_changed` v histórii.
- Okno Zaplatiť upozorní na zmenu IBAN 7 dní po nej („IBAN zmenil Dano 30. 11.“).
- QR len PAY by square. Žiadne revolut.me, QR Platba ani EPC.
- Appka musí fungovať pred spustením `011_member_iban.sql` (bez IBAN sa nič neukáže, uloženie skončí upozornením).
- Kwit je len svetlý; texty po slovensky.

## Review Focus
- IBAN s medzerami a malými písmenami (`sk31 1200 …`) sa musí prijať a uložiť normalizovaný.
- Prázdny IBAN = zmazanie (nie chyba), aj to ide do histórie.
- Server bez migrácie 011 (`could not find the function`) → zrozumiteľná hláška, okno ostane otvorené.
- Suma s centami (120,50 €) musí v QR byť presne 120.5 a mena skupiny (nie vždy EUR); pri inej mene ako EUR sa QR neukáže.
- Člen bez IBAN: riadok vyrovnania bez tlačidla Zaplatiť, len „X zatiaľ nezadal IBAN“.

---

### Task 1: Overenie a formát IBAN

**Files:** Create `src/lib/iban.ts`, Test `src/lib/iban.test.ts`

**Interfaces:**
- Produces: `normalizeIban(s: string): string`, `checkIban(s: string): { ok: true; iban: string; bank?: string } | { ok: false; reason: "empty" | "short" | "format" | "length" | "checksum" }`, `formatIban(s: string): string` (po 4 znakoch), `shortIban(s: string): string` (`SK31 1200 … 7541`).

- [ ] Test: `checkIban("sk31 1200 0000 1987 4263 7541")` → ok, iban `SK3112000000198742637541`, bank `Tatra banka`; preklep v číslici → `checksum`; `"SK31 12"` → `short`; `""` → `empty`; `formatIban` a `shortIban` na tom istom IBAN.
- [ ] Implementácia: dĺžky SK/CZ 24, AT 20, DE 22, HU 28, PL 28 (iné krajiny len mod 97); banky SK podľa kódu: 0200 VÚB banka, 0900 Slovenská sporiteľňa, 1100 Tatra banka, 5600 Prima banka, 6500 Poštová banka, 7500 ČSOB, 8330 Fio banka, 8360 mBank, 3100 365.bank.
- [ ] `npx vitest run src/lib/iban.test.ts` → PASS, commit.

### Task 2: Databáza, typy a ukladanie

**Files:** Create `supabase/011_member_iban.sql`; Modify `src/lib/types.ts`, `src/lib/store.ts` (fromServer, nové `setMemberIban`), `src/lib/sync.ts` (+test), `src/components/History.tsx`, `README.md`.

**Interfaces:**
- Produces: `Member.iban?: string; Member.ibanChangedAt?: string; Member.ibanChangedBy?: string`; `setMemberIban(groupId: string, memberId: string, iban: string): Promise<void>` (prázdny = zmazanie); udalosť `action: "member_iban_changed"` s `before/after: { name, memberId, iban }`.

- [ ] SQL: stĺpce `iban text`, `iban_changed_at timestamptz`, `iban_changed_by uuid references members on delete set null`; check `iban is null or iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$'`; `events_action_check` rozšírený o `member_iban_changed`; funkcia `set_member_iban(p_token text, p_id uuid, p_iban text, p_author uuid)` (normalizuje, prázdne = null, rovnaké = nič, inak update + udalosť s autorom); `get_group` z 009 rovnaký, len členovia vracajú aj `iban`, `ibanChangedAt`, `ibanChangedBy`; grant pre anon, authenticated.
- [ ] `failureReason`: `/iban/i` v check constraint → „IBAN nie je platný.“; existujúce „could not find the function“ ostáva. Test v `sync.test.ts`.
- [ ] `History.tsx`: `eventText` → „{autor} zmenil(a) IBAN člena {meno}“ / „… odstránil(a) IBAN …“; `ActivityRow` ikona `bank` (pridať do icons), riadok zmeny `shortIban(before) → shortIban(after)`.
- [ ] `npx tsc --noEmit`, `npx vitest run` → PASS, commit.

### Task 3: QR PAY by square

**Files:** Create `src/lib/payqr.ts`, Test `src/lib/payqr.test.ts`; `package.json` (`bysquare@4.1.1`, `uqr@0.1.3`, presné verzie).

**Interfaces:**
- Produces: `payBySquare(p: { iban: string; amount: Cents; currency: string; message: string; name: string }): string` (reťazec PAY by square), `qrSvg(text: string): string` (SVG s `viewBox`, bez pevných rozmerov).

- [ ] Test: `decode(payBySquare({ iban, amount: 12050, currency: "EUR", message: "Kwit · Maroko", name: "Ondrej" }))` z `bysquare` vráti IBAN, sumu 120.5 a menu EUR; `qrSvg("x")` začína `<svg`.
- [ ] Implementácia podľa typov nainštalovanej verzie (`node_modules/bysquare/**/*.d.ts`); správa orezaná na 140 znakov.
- [ ] PASS, commit.

### Task 4: Okno Zaplatiť, zadanie IBAN a zapamätanie

**Files:** Create `src/components/PaySheet.tsx`, `src/components/iban.css`, `src/lib/savedIban.ts`; Modify `src/components/MemberEditor.tsx`, `src/components/MyView.tsx`, `src/app/groups/[id]/page.tsx`.

**Interfaces:**
- Consumes: Task 1–3.
- Produces: `<PaySheet group payment onClose onPaid />`; `getSavedIban(): string | null`, `saveIban(iban: string | null): void` (localStorage `kwit:iban`, try/catch).

- [ ] `PaySheet`: avatary od → komu a suma; riadky Kopírovať pre IBAN (s bankou), sumu (`120,50`) a správu (`Kwit · {názov skupiny}`); QR len pri mene EUR; upozornenie, ak `ibanChangedAt` je mladšie ako 7 dní (meno z `ibanChangedBy`); tlačidlá Zavrieť a „Zaplatené“ (volá `onPaid`, ten otvorí existujúce zaznamenanie prevodu). Kopírovanie cez `navigator.clipboard.writeText` s fallbackom na označenie textu.
- [ ] `MyView`: pri platbe, kde platím ja a príjemca má IBAN, skrátený IBAN pod sumou a tlačidlo „Zaplatiť“ (otvorí PaySheet) namiesto „Zaplatené“; bez IBAN poznámka „{meno} zatiaľ nezadal IBAN“. Výzva „Pridaj svoj IBAN“, keď mi dlhujú (zostatok > 0) a nemám IBAN: pole s živou kontrolou, ponuka uloženého IBAN z telefónu, zaškrtávatko „Použiť aj v ďalších skupinách v tomto telefóne“ (predvolene zapnuté).
- [ ] `MemberEditor`: pole „IBAN na prijímanie platieb“ s živou kontrolou; uloženie mena aj IBAN jedným tlačidlom (IBAN cez `setMemberIban` len ak sa zmenil).
- [ ] Skupina, Navrhované vyrovnanie: ikona banky pri platbe, kde príjemca má IBAN → PaySheet.
- [ ] `tsc`, `eslint`, `vitest` čisté; overenie v prehliadači na ukážkovej skupine (bez servera sa IBAN uloží lokálne ako ostatné zmeny ukážky). Commit.
