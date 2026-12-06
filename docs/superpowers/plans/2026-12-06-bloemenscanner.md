# Bloemenscanner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gebruiker fotografeert een bloem en krijgt soortnaam, 2–3 weetjes en (bij een bollenbloem) velden waar die nu bloeit.

**Architecture:** Client verkleint de foto en stuurt hem naar `POST /api/flower-scan`. De route controleert gebruiker + daglimiet (Supabase-functie `log_flower_scan`), vraagt Claude Haiku 5.5 (vision, kale `fetch`) om strikt JSON en valideert dat. Bollenbloemen krijgen weetjes uit `messages/*.json`, overige bloemen AI-weetjes. "Nu in bloei" komt rechtstreeks uit `locations`.

**Tech Stack:** Next.js 14 App Router, TypeScript strict, Supabase, Anthropic Messages API, `browser-image-compression`, vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-bloemenscanner-design.md`

## Global Constraints

- Geen nieuwe npm-dependencies; Anthropic via `fetch` naar `https://api.anthropic.com/v1/messages`.
- Model `claude-haiku-5-5`; sleutel `ANTHROPIC_API_KEY`, alleen server-side (nooit `NEXT_PUBLIC_`). Lees de `claude-api`-skill vóór Task 3 voor headers en het vision-berichtformaat.
- Limiet: 10 scans per gebruiker per 24 uur. Foto nooit opslaan of loggen.
- Client: max. 1024 px lange zijde, JPEG; server weigert base64 > 1,5 MB.
- Max. 3 velden in "Nu in bloei"; altijd `.eq("is_active", true)`.
- Design system uit CLAUDE.md: `BottomSheet`, `Button`/`IconButton`, `Skeleton`, `EmptyState`, `toast`, `BloomBadge`, tokens, geen hex, geen emoji, alleen lucide.
- Alle UI-tekst via `useT()`; nieuwe sleutels in alle 6 `messages/*.json`.
- Commits in het Nederlands (conventional), `git add <pad>` per bestand, na elke taak committen en pushen.

## Review Focus

1. AI-antwoord met ```json-hekken of tekst eromheen → toch correct geparsed (test in Task 1).
2. AI geeft `bulbKey` in hoofdletters of buiten de lijst (`"Tulip"`, `"rose"`) → resp. genormaliseerd / als overige bloem behandeld (Task 1).
3. `flower_type` als `"Tulpen, hyacint"` of `"Daffodils"` → veld wordt gevonden (Task 1).
4. Anthropic traag of onbereikbaar → route geeft binnen 20 s een 502/504, app toont "Opnieuw proberen" (Task 3).
5. Bestand dat geen afbeelding is (pdf, video) gekozen → nette foutmelding, geen aanroep (Task 4).

---

### Task 1: Soorten, sleutels en validatie

**Files:**
- Create: `lib/flowerScan.ts` (alleen pure delen in deze taak)
- Modify: `lib/routeLabels.ts` (`FLOWER_KEY` uitbreiden, `flowerKeysOf` toevoegen)
- Test: `__tests__/flowerScan.test.ts`

**Interfaces:**
- Produces:
  - `export const BULB_KEYS = ["tulip","hyacinth","daffodil","crocus","muscari","iris","fritillaria","allium","lily","dahlia","anemone"] as const`
  - `export type BulbKey = typeof BULB_KEYS[number]`
  - `export type ScanConfidence = "low" | "medium" | "high"`
  - `export type ScanResult = { isFlower: boolean; bulbKey: BulbKey | null; commonName: string; scientificName: string | null; confidence: ScanConfidence; facts: string[] }`
  - `export function parseScanResult(raw: string): ScanResult | null` — `facts` leeg als `bulbKey` gezet is, anders max. 3 niet-lege strings.
  - `export function flowerKeysOf(value: string | null): string[]` in `lib/routeLabels.ts` (sleutels zonder duplicaten).

- [ ] **Step 1: Write the failing tests**
  - `parseScanResult` met geldige JSON → object; met ```` ```json … ``` ```` eromheen → zelfde object; met tekst vóór/na het `{…}`-blok → zelfde object.
  - `bulbKey: "Tulip"` → `"tulip"`; `bulbKey: "rose"` → `null` en `facts` blijven.
  - `bulbKey: "hyacinth"` met `facts: ["x"]` → `facts` is `[]`.
  - ontbrekend `commonName` of `confidence: "sure"` → `null`; geen JSON → `null`.
  - `facts` met 5 items en een lege string → 3 niet-lege.
  - `flowerKeysOf("Tulpen, hyacint")` → `["tulip","hyacinth"]`; `flowerKeysOf("Daffodils")` → `["daffodil"]`; `flowerKeysOf("blauwe druifjes")` → `["muscari"]`; `flowerKeysOf(null)` → `[]`.
- [ ] **Step 2: Run** `npx vitest run __tests__/flowerScan.test.ts` — Expected: FAIL (module niet gevonden).
- [ ] **Step 3: Implement.** Neem het eerste `{` t/m laatste `}` als JSON. `FLOWER_KEY` erbij: `blauw druifje/blauwe druifjes/muscari/grape hyacinth → muscari`, `kievitsbloem/keizerskroon/fritillaria → fritillaria`, `sierui/allium → allium`, `anemoon/anemonen/anemone → anemone`.
- [ ] **Step 4: Run** dezelfde test — Expected: PASS. Ook `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: soortsleutels en validatie voor de bloemenscanner`

### Task 2: Database — daglimiet

**Files:**
- Create: `supabase/migrations/20261206000009_flower_scans.sql`

**Interfaces:**
- Produces: RPC `log_flower_scan()` returns `text` `'ok'`; gooit `raise exception 'too_many_scans'` bij ≥ 10 rijen van `auth.uid()` in de laatste 24 uur, `'not_authenticated'` zonder gebruiker.

- [ ] **Step 1: Schrijf de migratie** in de stijl van `20261124000000` (security definer, `set search_path = public`, kopcommentaar): tabel `flower_scans (id uuid pk default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, created_at timestamptz not null default now())`, index op `(user_id, created_at)`, RLS aan zonder policies, `grant execute on function log_flower_scan() to authenticated`, `cron.schedule('flower-scans-opruimen', '15 3 * * *', $$delete from flower_scans where created_at < now() - interval '2 days'$$)`.
- [ ] **Step 2: Kopieer naar klembord:** `LC_ALL=en_US.UTF-8 pbcopy < supabase/migrations/20261206000009_flower_scans.sql` en vraag de eigenaar hem in de SQL Editor uit te voeren.
- [ ] **Step 3: Controleer** (na akkoord eigenaar) in de SQL Editor: `select log_flower_scan();` als ingelogde gebruiker → `ok`.
- [ ] **Step 4: Commit** `feat: daglimiet voor de bloemenscanner`

### Task 3: API-route `/api/flower-scan`

**Files:**
- Create: `app/api/flower-scan/route.ts`
- Create: `lib/flowerScanPrompt.ts` (`buildScanPrompt(locale: string): string`)
- Test: `__tests__/flowerScanRoute.test.ts`

**Interfaces:**
- Consumes: `parseScanResult`, `BULB_KEYS` (Task 1); RPC `log_flower_scan` (Task 2); `bearerToken`, `getUserFromToken`, `createAdminClient`.
- Produces: `POST` body `{ image: string /* base64 JPEG zonder data:-prefix */, locale: "nl"|"en"|"de"|"fr"|"es"|"zh" }` →
  `200 ScanResult` · `400 { error: "invalid_image" }` · `401 { error: "not_authenticated" }` · `429 { error: "too_many_scans" }` · `502 { error: "scan_failed" }` · `504 { error: "timeout" }`.

- [ ] **Step 1: Write the failing tests** (mock `fetch` en de Supabase-client met `vi.mock`):
  - geen token → 401; `image` > 1,5 MB of leeg → 400 (en geen Anthropic-aanroep).
  - RPC geeft fout `too_many_scans` → 429 (en geen Anthropic-aanroep).
  - Anthropic geeft geldige JSON-tekst → 200 met `ScanResult`; body van het verzoek bevat `model: "claude-haiku-5-5"` en een image-blok `media_type: "image/jpeg"`.
  - Anthropic geeft onzin → 502; `fetch` gooit `AbortError` → 504.
- [ ] **Step 2: Run** `npx vitest run __tests__/flowerScanRoute.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Gebruiker via token; RPC aanroepen met een client die het token van de gebruiker meestuurt (zodat `auth.uid()` klopt). Anthropic-aanroep met `AbortSignal.timeout(20_000)`, `max_tokens` ±600. Prompt: herken de bloem, antwoord alleen JSON met de velden van `ScanResult`, `bulbKey` uitsluitend uit `BULB_KEYS` of `null`, `commonName` + `facts` in de taal `locale`, `facts` kort (≤ 25 woorden), geen gezondheids- of giftigheidsclaims, `isFlower: false` als er geen bloem op staat. Foto en antwoordtekst niet loggen.
- [ ] **Step 4: Run** test — Expected: PASS. Ook `npx tsc --noEmit` en `npm run lint`.
- [ ] **Step 5: Handmatig:** `ANTHROPIC_API_KEY` in `.env.local` (door eigenaar), `npm run dev`, één tulpenfoto via `curl` met een geldig token → 200 met `bulbKey: "tulip"`.
- [ ] **Step 6: Commit** `feat: API-route voor de bloemenscanner`

### Task 4: Client-functies

**Files:**
- Modify: `lib/flowerScan.ts`
- Modify: `lib/analytics.ts` (`EventName` + `"flower_scan"`)
- Test: `__tests__/flowerScan.test.ts`

**Interfaces:**
- Consumes: route-contract (Task 3), `apiUrl`, `ensureUser`, `supabase`, `flowerKeysOf`, `BLOOM_RANK`, `distanceKm`.
- Produces:
  - `export type ScanOutcome = { ok: true; result: ScanResult } | { ok: false; reason: "invalid_image" | "too_many_scans" | "offline" | "error" }`
  - `export async function scanFlower(file: File, locale: string): Promise<ScanOutcome>`
  - `export type BloomingField = { id: string; slug: string; title: string; bloom_status: BloomStatus; latitude: number; longitude: number }`
  - `export async function fetchBloomingFields(key: BulbKey, from?: { lat: number; lng: number }): Promise<BloomingField[]>` — max. 3.

- [ ] **Step 1: Write the failing tests:**
  - `scanFlower` met `File` type `application/pdf` → `{ ok:false, reason:"invalid_image" }` en `fetch` niet aangeroepen.
  - gemockte responses 200/429/400/500 → resp. `ok:true` / `too_many_scans` / `invalid_image` / `error`; `fetch` gooit `TypeError` → `offline`.
  - `fetchBloomingFields` (gemockte Supabase-rijen met `flower_type` `"Tulpen, hyacint"`, `"Narcis"`, `bloom_status` null) → alleen passende rijen met status; met `from` gesorteerd op afstand, zonder op `BLOOM_RANK`; max. 3.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Comprimeren met `browser-image-compression` (`maxWidthOrHeight: 1024`, `fileType: "image/jpeg"`). Token via `ensureUser()` + `supabase.auth.getSession()`. Velden: query op `category = 'flower_field'`, `is_active`, `bloom_status not null`, filter in JS met `flowerKeysOf`.
- [ ] **Step 4: Run** — Expected: PASS; `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: client voor de bloemenscanner`

### Task 5: Vertalingen en weetjes

**Files:**
- Modify: `messages/{nl,en,de,fr,es,zh}.json`
- Test: `__tests__/flowerScan.test.ts`

**Interfaces:**
- Produces sleutels: `flower.{muscari,fritillaria,allium,anemone}`; `scan.bulb.<BulbKey>.{latin,facts}` (`facts` = array van 3); UI: `scan.open`, `scan.title`, `scan.pick_camera`, `scan.pick_gallery`, `scan.did_you_know`, `scan.looks_like` (`{name}`), `scan.confidence.{low,medium,high}`, `scan.ai_facts`, `scan.blooming_now`, `scan.again`, `scan.none`, `scan.limit`, `scan.error`, `scan.invalid_image`.

- [ ] **Step 1: Write the failing test:** voor elke taal en elke `BULB_KEYS`-sleutel bestaan `flower.<key>`, `scan.bulb.<key>.latin` en precies 3 niet-lege `facts`; alle `scan.*`-UI-sleutels bestaan in alle 6 talen.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Schrijf** de NL-weetjes (feitelijk, controleerbaar, ≤ 25 woorden, geen emoji; o.a. tulpenmanie, herkomst Centraal-Azië, hyacintengeur, kievitsbloem als beschermde soort), daarna vertalen. Copy: `scan.limit` = "Je hebt vandaag al 10 bloemen gescand. Morgen weer!", `scan.none` = "Geen bloem gevonden. Probeer het dichterbij.", `scan.ai_facts` = "Weetjes automatisch geschreven".
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: teksten en weetjes voor de bloemenscanner`

### Task 6: Scanner-sheet en ingangen

**Files:**
- Create: `components/scan/FlowerScanSheet.tsx`
- Modify: `app/[locale]/home/page.tsx` (knop in de kop)
- Modify: `app/[locale]/map/page.tsx` (knop rechtsboven)

**Interfaces:**
- Consumes: `scanFlower`, `fetchBloomingFields`, `ScanResult`, `BULB_KEYS` (Task 1/4); sleutels uit Task 5.
- Produces: `export function FlowerScanSheet({ open, onClose }: { open: boolean; onClose: () => void })`.

- [ ] **Step 1: Bouw de sheet** met stappen `pick → scanning → result | failed`. Kiesknoppen zoals `PickButton` in `PhotoUploadSheet` (camera met `capture="environment"`, galerij). Tijdens scannen: foto + `Skeleton`. Resultaat zoals de schets in de spec: naam (bij `low` `scan.looks_like`), Latijnse naam, betrouwbaarheid, weetjes (bollenbloem uit `scan.bulb.<key>.facts`, anders `result.facts` + `scan.ai_facts`), "Nu in bloei" met `BloomBadge` en `Button` naar `/navigate?dest=lat,lng&name=` (alleen als er velden zijn; locatie alleen gebruiken als `navigator.permissions` al `granted` meldt). `isFlower:false` → `EmptyState` met `scan.none`; `too_many_scans` → `toast.info(scan.limit)`; `offline`/`error` → `EmptyState` met "Opnieuw proberen". Haptiek `success` bij resultaat; `track("flower_scan", { result, key, confidence })`.
- [ ] **Step 2: Ingangen:** `IconButton` met lucide `ScanSearch`, `aria-label={t("scan.open")}`, op home en kaart; sheet via `dynamic(..., { ssr:false })` is niet nodig (geen MapLibre).
- [ ] **Step 3: Controleer** `npx tsc --noEmit`, `npm run lint`, `npx vitest run`.
- [ ] **Step 4: Handmatig** in de browser op 390 px, licht en donker: tulpenfoto → tulp + 3 eigen weetjes + velden; rozenfoto → AI-weetjes + label; foto van een stoep → "Geen bloem gevonden"; 11e scan → limietmelding.
- [ ] **Step 5: Commit** `feat: bloemenscanner in de app`

### Task 7: Privacy

**Files:**
- Modify: `app/privacy/page.tsx`
- Modify: `messages/{nl,en,de,fr,es,zh}.json` (`settings.privacy_*`)
- Modify: `ios/App/App/PrivacyInfo.xcprivacy`
- Check: `ios/App/App/Info.plist` (`NSCameraUsageDescription`)

- [ ] **Step 1:** Privacypagina: scannerfoto's gaan naar Anthropic (VS) voor herkenning, worden niet opgeslagen; telling van scans 2 dagen bewaard voor de daglimiet. Zelfde strekking in `settings.privacy_*` (6 talen).
- [ ] **Step 2:** `PrivacyInfo.xcprivacy`: `NSPrivacyCollectedDataTypePhotosorVideos`, niet gekoppeld, geen tracking, doel `NSPrivacyCollectedDataTypePurposeAppFunctionality`. Cameratekst noemt ook het herkennen van bloemen.
- [ ] **Step 3:** `npx tsc --noEmit`, `npm run lint`, `npx vitest run` — alles groen.
- [ ] **Step 4: Commit** `docs: privacy bijgewerkt voor de bloemenscanner`
- [ ] **Step 5:** Meld de eigenaar: privacylabel App Store Connect + Play Data Safety bijwerken, `ANTHROPIC_API_KEY` in Vercel (Production + Preview).
