# Bloemenverzameling, bloei melden en deelkaart — implementatieplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scans vullen een verzameling in het account, kunnen bij een veld de bloei melden en leveren een deelbaar plaatje op.

**Architecture:** Nieuwe tabel `flower_finds` (RLS, eigen rijen) met client-lib `lib/flowerFinds.ts`; miniaturen in `localStorage`. Het scanresultaat in `FlowerScanSheet` krijgt drie blokken (verzamelregel, melden, delen). Nieuwe pagina `/[locale]/collection`, bereikbaar vanaf Profiel.

**Tech Stack:** Next.js 14, Supabase, Canvas 2D, Web Share API, vitest + RTL.

**Spec:** `docs/superpowers/specs/2026-12-07-bloemenverzameling-design.md`

## Global Constraints
- Geen nieuwe npm-dependencies; geen hex in componenten (uitzondering: canvas-tekening in `lib/shareCard.ts`).
- Alle tekst via `useT`/`t()`, nieuwe sleutels in nl, en, de, fr, es, zh; geen emoji.
- Foto's nooit naar de server; op de server alleen soort, naam, datum, veld-id.
- `.eq("is_active", true)` bij `locations`-queries.
- Meldafstand 200 m; mijlpalen 1, 5 en 11 soorten; miniatuur 240 px; deelkaart 1080 × 1350.
- Migratie: `supabase/migrations/20261207000000_flower_finds.sql`, kopiëren met `LC_ALL=en_US.UTF-8 pbcopy`.
- Commits in het Nederlands (conventional), `git add` per bestand, push na elke taak.

## Review Focus
1. Uitgelogd/anoniem account: vondst opslaan mag de scan nooit laten mislukken (fout = stil negeren).
2. `localStorage` vol of geblokkeerd: miniatuur opslaan faalt stil, verzameling toont dan een icoon.
3. Buiten het seizoen of zonder bollenbloem: geen meldblok, ook niet de knop "Sta je bij een veld?".
4. Browser zonder `canShare({files})` (desktop, mogelijk iOS-app): downloaden in plaats van een fout.
5. Herhaalde scans van dezelfde soort: telt één keer mee, geen mijlpaal-toast opnieuw.

---

### Task 1: Tabel en verzamel-lib

**Files:**
- Create: `supabase/migrations/20261207000000_flower_finds.sql`, `lib/flowerFinds.ts`, `__tests__/flowerFinds.test.ts`

**Interfaces:**
- Produces:
  - `type FlowerFind = { bulbKey: BulbKey | null; commonName: string; locationId: string | null; foundAt: string }`
  - `type Collection = { bulbs: Partial<Record<BulbKey, FlowerFind>>; others: FlowerFind[]; count: number }`
  - `summarize(finds: FlowerFind[]): Collection` — eerste vondst per bulb; others uniek op lowercase naam, nieuwste eerst.
  - `milestoneReached(before: number, after: number): 1 | 5 | 11 | null`
  - `recordFind(result: ScanResult, locationId: string | null): Promise<boolean>` — `ensureUser`, insert; fout → false, gooit nooit.
  - `fetchFinds(): Promise<FlowerFind[]>` — eigen rijen, `found_at` oplopend; fout → `[]`.
  - `saveFindPhoto(key: BulbKey, file: Blob): Promise<void>` (alleen als er nog geen is; 240 px JPEG via canvas; fout stil) en `findPhotos(): Partial<Record<BulbKey, string>>` onder `tulipday_find_photos`.

- [ ] **Step 1: Migratie** — tabel zoals in de spec (CHECK `bulb_key in (…11 keys…)`, `char_length(common_name) <= 80`), index `(user_id, found_at)`, RLS met policies `flower_finds_select_own/insert_own/delete_own` (`auth.uid() = user_id`), en `create or replace function merge_anonymous_user` = huidige versie uit `20261006000001` plus `update flower_finds set user_id = p_to where user_id = p_from;` (grants opnieuw).
- [ ] **Step 2: Failing tests** voor `summarize` (dubbele bulb → eerste blijft; others uniek, case-ongevoelig; `count` = aantal bulbs), `milestoneReached(0,1)=1`, `(4,5)=5`, `(10,11)=11`, `(5,5)=null`, `(2,3)=null`; `recordFind` met gemockte supabase: insert-payload (`bulb_key`, `common_name` ingekort tot 80, `location_id`) en `false` bij error; `findPhotos` met kapotte JSON → `{}`.
- [ ] **Step 3:** `npx vitest run __tests__/flowerFinds.test.ts` → FAIL (module ontbreekt).
- [ ] **Step 4:** Implementeer `lib/flowerFinds.ts`.
- [ ] **Step 5:** zelfde commando → PASS; `npx tsc --noEmit` schoon.
- [ ] **Step 6:** Commit `feat: verzameling van gevonden bloemen (tabel en lib)`; migratie naar klembord, eigenaar seinen.

### Task 2: Dichtstbijzijnd veld

**Files:** Modify `lib/flowerScan.ts`; Test `__tests__/flowerScanClient.test.ts`

**Interfaces:**
- Produces: `NEAR_FIELD_M = 200`; `nearestField(pos: { lat: number; lng: number }): Promise<{ id: string; title: string; distanceM: number } | null>` — actieve `flower_field`s, `distanceM` uit `lib/geo.ts`, alleen ≤ 200 m, dichtstbijzijnde.

- [ ] **Step 1:** Failing tests: van velden op 150 m en 190 m wint het veld op 150 m, veld op 250 m → `null`, query-fout → `null`, query bevat `is_active` en `category=flower_field`.
- [ ] **Step 2:** FAIL → implementeer → PASS.
- [ ] **Step 3:** Commit `feat: zoek het bloemenveld waar je staat`.

### Task 3: Deelkaart

**Files:** Create `lib/shareCard.ts`, `__tests__/shareCard.test.ts`

**Interfaces:**
- Produces:
  - `type ShareCardText = { name: string; latin: string | null; place: string | null; date: string; brand: string }`
  - `drawShareCard(photo: Blob, text: ShareCardText): Promise<Blob>` — canvas 1080×1350, foto als cover, verloop onderaan, tekst, `/logo.png` linksboven; JPEG 0.9.
  - `shareOrDownload(blob: Blob, fileName: string, title: string): Promise<"shared" | "downloaded" | "cancelled">` — `navigator.canShare?.({ files })` → `navigator.share`; `AbortError` → `"cancelled"`; anders `<a download>`.

- [ ] **Step 1:** Failing tests voor `shareOrDownload`: deelt als `canShare` true; downloadt als `canShare` ontbreekt of false; `AbortError` → `"cancelled"`; andere fout bij share → downloaden. (`drawShareCard` niet unit-getest: jsdom heeft geen canvas; handmatig gecontroleerd in Task 4.)
- [ ] **Step 2:** FAIL → implementeer → PASS.
- [ ] **Step 3:** Commit `feat: deelkaart voor een gevonden bloem`.

### Task 4: Scanresultaat uitbreiden

**Files:** Modify `components/scan/FlowerScanSheet.tsx`; Test `__tests__/flowerScanSheet.test.tsx`

**Interfaces:**
- Consumes: alles uit Task 1–3, `reportBloom`, `isBloomSeason`, `BLOOM_STATUSES`, `BloomBadge`, `toast`, `haptics.success`.

Gedrag na een geslaagde scan (`isFlower`):
1. Positie (`knownPosition`) → `nearestField`; dan `recordFind(result, field?.id ?? null)`, bij bulb `saveFindPhoto`. Daarna `fetchFinds` → `summarize`; regel `scan.collection_added` met `{count}`/11, of `scan.collection_new` bij een nieuwe soort; `milestoneReached` → `toast.success(t("scan.milestone_<n>"))` + `hapticSuccess`. Een fout in deze stap laat het resultaat ongemoeid.
2. Meldblok alleen bij `isBloomSeason()` en `bulbKey`: met veld → titel `scan.report_title` + veldnaam + 4 statusknoppen (`BloomBadge`-labels) → `reportBloom` → toast per uitkomst (`scan.report_ok/too_often/off_season/error`), daarna blok weg; zonder positie → knop `scan.report_near` die positie vraagt (`navigator.geolocation.getCurrentPosition`) en opnieuw `nearestField` zoekt; positie wel bekend maar geen veld → geen blok.
3. Knop `scan.share` (Share2-icoon) → `drawShareCard(lastFile, …)` → `shareOrDownload`; fout → `toast.error(t("scan.share_error"))`.

- [ ] **Step 1:** Failing tests (gemockte libs): verzamelregel toont "6/11"; mijlpaal-toast bij 4→5, niet bij 5→5; `recordFind` die `false` geeft → resultaat blijft staan; meldblok zichtbaar in april + bulb + veld, afwezig in juli, afwezig bij `bulbKey: null`; klik "Volop in bloei" roept `reportBloom(id, "peak")`; deelknop roept `shareOrDownload`.
- [ ] **Step 2:** FAIL → implementeer → PASS; volledige suite groen.
- [ ] **Step 3:** Commit `feat: verzameling, bloei melden en delen in het scanresultaat`.

### Task 5: Pagina Mijn bloemen

**Files:** Create `app/[locale]/collection/page.tsx`, `components/scan/CollectionGrid.tsx`; Modify `app/[locale]/settings/page.tsx`, `components/BottomNavigation.tsx` (`collection: "profile"`); Test `__tests__/collectionGrid.test.tsx`

- `CollectionGrid({ collection, photos, blooming, onScan })` — 11 kaarten in `BULB_KEYS`-volgorde (gevonden: foto of `Flower`-icoon, `flower.<key>`, datum; anders gedimd + `scan.collection_blooming_at` met veldnaam), teller `scan.collection_count`, sectie "Andere vondsten"; lege verzameling → `EmptyState` met knop `scan.open`.
- Pagina: kop met `pt-safe`, laadt `fetchFinds` + `findPhotos` + per ontbrekende soort `fetchBloomingFields(key)` (eerste veld), skeletons tijdens laden, scanner-sheet via `onScan`, `pb-safe-nav`.
- Profiel: `SettingsRow` "Mijn bloemen" (`Flower`-icoon) onder Saved.

- [ ] **Step 1:** Failing tests: 11 kaarten; gevonden tulp toont naam en datum; ontbrekende soort toont veldnaam; others uniek; lege staat met knop.
- [ ] **Step 2:** FAIL → implementeer → PASS; tsc + lint schoon.
- [ ] **Step 3:** Commit `feat: pagina Mijn bloemen`.

### Task 6: Teksten en privacy

**Files:** `messages/{nl,en,de,fr,es,zh}.json`, `app/privacy/page.tsx`, `ios/App/App/PrivacyInfo.xcprivacy`; Test `__tests__/flowerScanMessages.test.ts`

- Sleutels: `scan.collection_added`, `scan.collection_new`, `scan.collection_title`, `scan.collection_count`, `scan.collection_others`, `scan.collection_blooming_at`, `scan.collection_empty`, `scan.milestone_1/5/11`, `scan.report_title`, `scan.report_near`, `scan.report_ok/too_often/off_season/error`, `scan.share`, `scan.share_error`, `scan.share_brand`; `settings.privacy_*` aanvullen met de verzameling.
- Privacy-pagina NL + EN: welke vondstgegevens, gekoppeld aan account, verwijderd met het account; foto's blijven op het toestel.
- `PrivacyInfo.xcprivacy`: `NSPrivacyCollectedDataTypeOtherUserContent`, linked, geen tracking, App Functionality (als nog niet aanwezig).

- [ ] **Step 1:** Breid de berichtentest uit: alle nieuwe sleutels bestaan in alle 6 talen, zonder emoji → FAIL.
- [ ] **Step 2:** Vul de teksten → PASS; volledige suite, tsc, lint.
- [ ] **Step 3:** Commit `docs: teksten en privacy voor Mijn bloemen`.

### Afronding
Eindreview van de hele reeks (fresh reviewer), daarna handmatige controle op ~390 px licht en donker: scan → verzamelregel → melden → deelkaart → Mijn bloemen.
