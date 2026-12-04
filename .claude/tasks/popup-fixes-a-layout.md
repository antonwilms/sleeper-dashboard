# Pop-up fixes A — dialog size, type-size floor, depth-chart layout and player cards

Review depth: light — view-only layout and type sizes; no scoring, no `factors`, no pipeline step, no new state, hook or dependency, no CR-NN site touched or newly read (the OL card renders the same `buildOlSlots` fields as today).

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. Base: `6f53114`. Visual change: run the app from `.claude/launch.json` (done-definition step 6) at desktop (≥1536 px and ~1280 px) and narrow (375 px, 900 px) widths, on the pop-up (Overview, Team tab) and the team page `?view=depth`; stop the server after. Re-check visually after any fix pass that changes rendered output. Slice B (`popup-fixes-b-oline-rank.md`) is independent; A ships first.

## Binding (Anton 2026-12-04, verbatim)

- "The pop-up should generally be bigger and take up most of the screen. That makes seeing everything easier."
- "The font of a bunch of things is very small, e.g. the player position ranking and also the main rankings shown at the very start."
- "On the depth chart there is way too much empty space between the players. A different shape than a circle for the players would look better since we are also showing some stats with them. Also want pictures for the O-liners and some way to know how good they are — some kind of rating, e.g. they are ranked."
- Decided: line quality is shown as a team-level rank (pass protection and run blocking, of 32), not per-lineman grades. No new data source. (Slice B.)
- Proceed now, knowingly overriding the 2026-11-29 strategy memo's "no pop-up polish until the playoffs end". Target: signed off before fantasy week 15 (~2026-12-17); if it can't be, it waits until after week 17.

Carried from D2a sign-off (2026-12-04): the depth chart keeps its own window (Market's default), not the header Window select. Unchanged here.

## Out of scope

Line-quality rank (slice B); per-lineman grades or new data capture; fixing the OL id crosswalk; the D2b open questions; compare suggestions; Market review findings; header and tab structure beyond sizing; Market/Portfolio table type sizes (`dp/cells.jsx`).

## Facts checked at planning time (live source at `6f53114`, served data 2026-12-04)

- Dialog: `dp/PlayerDetailTabs.jsx:162-163` — outer `fixed inset-0 z-50 flex items-stretch justify-center p-[26px]`, panel `flex-1 max-w-[1320px] … rounded-[14px] … flex flex-col overflow-hidden`. Height today = viewport − 52 px at every width; width capped at 1320 px, so on wide screens the pop-up is a centred column. Below `md` it keeps the 26 px inset (not full-screen).
- Overview (`dp/PlayerDetailModal.jsx:624-737`): main column of three cards stacked; `overview-rail` `dpwide:w-[300px]` (`--breakpoint-dpwide: 1180px`, `src/index.css:277`). `OverviewPerformance.jsx:65` season chart `<svg viewBox="0 0 640 236" className="w-full min-w-[480px]">` scales with its card: text `fontSize` 11/12 (`:91,102,104,108`) renders at `fontSize × width/640` — 8.25 px at the 480 min, 23 px at a 1 400 px card. Weekly strip `min-w-[540px]` (`:180`); heatmap `min-w-[460px]` (`OverviewEnvironment.jsx:46`); usage minis `grid-cols-[repeat(auto-fill,minmax(150px,1fr))]` (`OverviewUsage.jsx:130`).
- Formation: `index.css:286-290` `.dc-formation` — below 48rem one column of areas; from 48rem `grid-template-columns: 1fr 1fr 3fr 1fr 1fr`, so slots spread across the full card. OL row `OffenceFormation.jsx:161` `flex … justify-between`. Skill starter = round headshot (`:41-46`, `rounded-full`, subject `ring-2 ring-dp-text`, `data-subject`) beside a text column; OL = round 32 px headshot + last name + slot (`OlBlock`, `:115-134`). Line of scrimmage `:144` `md:block absolute … top-6`.
- Existing assertions touched by the layout: `PlayerDetailModal.depth.test.jsx:84-88` (one `[data-subject="true"]`, its class contains `ring-2`, none in `dc-slot-QB`); `DepthChart.test.jsx:73,153` (`dc-ol-unmapped` text, not a button), `:165` (no `[data-subject]` without a subject), test 17 (`dc-ol-mapped` button), test 19 (caption text and OL statuses inside `dc-formation`). No test asserts the dialog's size classes.
- Shared components rendered inside the pop-up and also elsewhere: `DefinitionPopover` (Market, Portfolio, Teams, TeamOffences), `DegradedBlock` (Teams, TeamDetail, many pop-up cards), `TwoYearRank` (Market, Portfolio), `dp/cells.jsx` (`PlayerCell` in the compare dropdown; every table), `teams/DepthChart.jsx`/`OffenceFormation.jsx`/`UsageSplit.jsx` (team page).
- No type-scale tokens exist (`@theme` has colours, fonts and `--breakpoint-dpwide` only). Class-string constants are the local pattern (`OffenceFormation.jsx:11 CODE`, `DepthChart.jsx:20-21 CARD/ROW`, `cells.jsx:45 DEFAULT_BASE`). Tailwind's built-in `2xl:` (1536 px) is already used (`Portfolio.jsx:1316`).

### Why linemen show no picture (OL id resolve rate, served data)

Served `nflverse/oline/2026.json` (latest state 2026-11-28, all 32 teams) joined to the live Sleeper players map through the app's own `selectLatestOlineStates` → `buildOlIdIndex` → `resolveOlSleeperId` (run under vite-node): **52 of 160 rank-1 starters resolve (32.5 %); 114 of 455 listed linemen (25.1 %)**. Every miss (341) is `noHit`: the lineman's gsis/espn id is not on any Sleeper player — Sleeper carries `gsis_id` on 89 and `espn_id` on 125 of 476 rostered OL (e.g. Paris Johnson Jr. `10890`, Penei Sewell `7643`: both ids null). No conflict and no surname-guard rejections. All 52 resolved starters have a CDN headshot (HTTP 200), and so do sampled unresolved ones (10890, 7643, 11718) — the gap is the id join, not the image URL or size. The nflverse crosswalk (`nflverse/playerids.json`, CR-31) resolves 0 of 160 starters (DynastyProcess rows carry no OL). So two-thirds of starters render the neutral `headshot-fallback` disc, which reads as "no picture".

Starters resolved per team (of 5): ARI 2, ATL 4, BAL 2, BUF 2, CAR 2, CHI 3, CIN 3, CLE 2, DAL 1, DEN 3, DET 0, GB 2, HOU 2, IND 0, JAX 1, KC 0, LA 1, LAC 0, LV 1, MIA 2, MIN 2, NE 3, NO 3, NYG 3, NYJ 0, PHI 1, PIT 0, SEA 1, SF 2, TB 2, TEN 1, WAS 1.

Decision (brief item 5): the id-only join stays (D1, no name matching). Unmapped linemen get the neutral placeholder card (DD6) and the gap is recorded under *Open items*; no crosswalk fix here.

## Design decisions (fixed)

- **DD1 Dialog size.** `PlayerDetailTabs.jsx`: outer wrapper → `fixed inset-0 z-50 flex items-stretch md:items-center justify-center pointer-events-none` (no padding). Panel → `pointer-events-auto flex flex-col overflow-hidden bg-dp-chrome w-full h-full md:w-[96vw] md:h-[96vh] md:max-w-[1920px] md:border md:border-dp-border-raised md:rounded-[14px] md:shadow-[0_30px_90px_rgba(0,0,0,0.65)]`, plus `data-testid="popup-panel"`. Below `md`: full-screen, no border/radius. From `md`: 96 % × 96 % of the viewport, centred, capped at 1920 px wide. **Deviation from the brief's ~92 %:** today's height is viewport − 52 px, so 92vh would make the pop-up *shorter* than now on any screen taller than 650 px; 96vh is never shorter than today above ~1 300 px tall and only ~10 px shorter on a 900 px-tall laptop, while the width gain is large (1320 → 1843 px on a 1920 screen). Scrolling stays inside the panel (structure unchanged). Scrim unchanged.
- **DD2 Overview width use** (`PlayerDetailModal.jsx` overview panel, `OverviewPerformance.jsx`). Breakpoints: below `dpwide` (1180 px) as today (cards stacked, rail under them). `dpwide`–`2xl` (1180–1535 px): as today, but the season chart's wrapper gets `max-w-[960px]` so the SVG stops growing past today's size (≈ at the old 1320 cap) — dead space ≤ ~180 px to its right in that band, accepted. From `2xl` (1536 px): (a) rail `2xl:w-[360px]` (was 300 at `dpwide`); (b) `OverviewPerformance` places its two blocks — the season chart (heading + `perf-chart` wrapper) and the by-week strip block — side by side, `2xl:grid 2xl:grid-cols-[3fr_2fr] 2xl:gap-6 2xl:items-start`; the strip's row loses its floor there (`min-w-[540px] 2xl:min-w-0`); (c) the Usage and Environment card wrappers sit in one `2xl:grid 2xl:grid-cols-2` row; when Usage is not rendered (no `USAGE_GRID_ROWS[position]`), Environment is alone in that row and spans it (`2xl:col-span-2`). Other tabs (Game log, Usage, Team, Model) keep their single column and simply widen. Arithmetic at 1536 px: panel 1475, rail 360 → main ≈ 1115; chart column ≈ 600 px; each lower column ≈ 460 px ≥ the heatmap's 460 floor.
- **DD3 Type scale** (one place: new `src/components/dp/typeScale.js`, class-string constants, no tokens):
  ```js
  // Pop-up type scale (popup-fixes-a). Reader-facing text is never under 12px (Tailwind `text-xs`).
  // Position ranks, rank-rail values and the fact-strip ranks are 13–14px. Only the two constants below
  // carry a smaller size: decorative mono labels whose meaning the adjacent value or heading carries.
  export const MICRO_LABEL = 'font-dp-mono text-[11px] tracking-[0.08em] uppercase'
  export const MICRO_CHIP = 'font-dp-mono text-[11px]'
  export const RANK_TEXT = 'text-[13px]'
  ```
  Steps: 11 px = `MICRO_LABEL`/`MICRO_CHIP` only; 12 px = `text-xs` (floor for every reader-facing line); 13 px = `RANK_TEXT`; 14 px = `text-sm`; larger sizes unchanged. A site's other classes (colour, tracking) stay; only the size class changes (a site moving to `MICRO_LABEL` drops its own `font-dp-mono`/`tracking-*`/`uppercase` duplicates; `tracking-[0.1em]` sites become `0.08em`, accepted).
- **DD4 Inventory and mapping.** Current sub-12 px literal sites (98 in the pop-up tree, excluding `cells.jsx`), `file:line` at `6f53114`, then size:
  - `dp/AvailabilityRoleSection.jsx` 31, 38, 61 (11) · 54 (10)
  - `dp/DefinitionPopover.jsx` 89 (11) · 93, 98, 110, 115 (10) · 101 (9)
  - `dp/DegradedBlock.jsx` 29 (9.5)
  - `dp/DistributionSection.jsx` 91 (10) · 104, 109 (11)
  - `dp/EnvironmentSection.jsx` 74 (10) · 77, 85, 104, 107, 116 (11)
  - `dp/FactStrip.jsx` 12, 42 (11)
  - `dp/GameLogSection.jsx` 88, 126 (11)
  - `dp/OverviewEnvironment.jsx` 29 (10.5) · 51 (11)
  - `dp/OverviewPerformance.jsx` 126, 133, 139 (10) · 146 (9) · 170 (11); SVG `fontSize` 91, 102, 108 (11) · 104 (12)
  - `dp/OverviewUsage.jsx` 79, 93 (11) · 97, 98 (10.5) · 101 (10)
  - `dp/PlayerDetailModal.jsx` 96, 689, 831, 972, 1034 (10) · 697 (9) · 153, 160, 671, 680, 712, 713, 755, 825, 889, 904, 910, 927, 960, 962, 979, 1018, 1019 (11)
  - `dp/PlayerDetailTabs.jsx` 43, 219, 229 (10) · 201 (11)
  - `dp/TwoYearRank.jsx` 11, 22 (11) · 38 (10)
  - `dp/UsageEfficiencySection.jsx` 66, 70, 193 (10.5) · 171 (10) · 222 (9.5) · 79, 174, 223 (11)
  - `teams/DepthChart.jsx` 52, 66, 262, 267, 280 (10) · 56 (10.5) · 191 (11) · 28, 39, 44, 247, 281 (11.5)
  - `teams/OffenceFormation.jsx` 11, 56 (10) · 24, 63 (10.5) · 60 (11) · 98, 123, 125, 129 (11.5)
  - `teams/UsageSplit.jsx` 33, 39, 60 (11)

  Mapping — every site above → `text-xs` (12 px), except:
  - **`RANK_TEXT` (13 px):** `PlayerDetailModal` 680 (so-far rank line), 712 (`rail-rank-tot`), 713 (`rail-rank-ppg`), and the rail's name and `rail-ppg` spans (today `text-xs`, ~714-719); `OverviewUsage` 93 (mini's rank); `OffenceFormation` 60 (`dc-rank-*`). `FactStrip.jsx:22` rank `text-xs` → `text-sm` (14 px). `OverviewPerformance` SVG: every `fontSize` → `13` (tier labels, season labels, FP/G, `/g` rank) and the chart's `min-w-[480px]` → `min-w-[600px]`, so rendered SVG text is ≥ 12.2 px at the floor (13 × 600/640); if a 13 px tier label clips at the right edge, widen the viewBox's right label margin only. Model tile: `TwoYearRankCell` and `AgeCautionMarker` gain an optional `textClass` prop (defaults keep today's `text-[11px]` / `text-[10px]` so Market and Portfolio are unchanged); `PlayerDetailModal` passes `RANK_TEXT` to `TwoYearRankCell` and `text-xs` to `AgeCautionMarker`. In-grid ranks stay at the cell's 12 px (`UsageEfficiencySection` 66, `OverviewEnvironment` 29, `EnvironmentSection` 107) — a 13 px rank under a 12 px value in an 84 px cell would overflow.
  - **`MICRO_LABEL` (11 px, decorative):** uppercase section/column heads and state labels whose meaning the next value or heading carries — `PlayerDetailModal` 689 (`RANK · …`), 697 (`TOT`/`/G`/`PPG` head), 972 (`SIGNALS`), 1034 (`POSITION IN PORTFOLIO`); `PlayerDetailTabs` 219 (`COMPARE`), 229 (Model divider); `EnvironmentSection` 74 and `UsageEfficiencySection` 171 (outlined tag chips); `UsageEfficiencySection` 222 (`NOT MEASURED THEN`); `DegradedBlock` 29 (state label); `DefinitionPopover` 101 (mono label); `OffenceFormation` 11 (`CODE`, slot codes) and `DepthChart` 66, 280 (card labels).
  - **`MICRO_CHIP` (11 px):** position chips that repeat what the row already says — `PlayerDetailModal` 96 (headshot corner badge), `PlayerDetailTabs` 43 (tab chip), `DepthChart` 262 (off-chart position).
  - Injury codes (`OffenceFormation` 56, `DepthChart` 52, 267) are reader-facing → `text-xs`.
- **DD5 Shared components.** `DefinitionPopover` and `DegradedBlock` change in place, so Market, Portfolio and Teams popovers and degraded blocks get the same floor — accepted (overlay/block text, not table density; popover stays `w-64` and wraps). `TwoYearRank`: prop only (DD4). `dp/cells.jsx` is **not** changed: `PlayerCell` is the one shared player cell of every table (ui.md *Shared player cell*); in the pop-up it appears only in the compare dropdown, whose 11 px sub-line and 10 px position chip stay. Named exception; see Open items.
- **DD6 Player cards** (`OffenceFormation.jsx`; DepthChart's other cards unchanged in shape). Skill starter → a card: `<div data-testid={`dc-card-${entry.id}`} data-subject={subject ? 'true' : undefined} className="w-full rounded-[10px] border bg-dp-card px-2.5 py-2 text-left ${subject ? 'ring-2 ring-dp-text border-dp-border-raised' : 'border-dp-border'}">` holding a top row (`PlayerHeadshot` `sizeClass="w-9 h-9"` `shapeClass="rounded-[8px]"`, then the name `NameButton` 13 px semibold and the injury code, the name allowed to wrap to two lines) and under it, full card width, the rank line (`RANK_TEXT` mono, `dc-rank-*`), the meta line (`text-xs`, `dc-meta-*`, may wrap) and the owner line (`text-xs`, `dc-owner-*`). Same testids, same text, same click targets (`NameButton` per player) as today; the card itself is not a button. Backups render under the card (`mt-1 pl-1`, `text-xs`, numbered as today). The empty-slot state stays the slot code + `—`. Subject highlight: `ring-2 ring-dp-text` on the subject's card only (moves from the round headshot wrapper; the `data-subject` attribute moves with it). OL → small card `<div data-testid={`dc-slot-${slot}`} className="w-[72px] flex flex-col items-center gap-1 rounded-[8px] border border-dp-border bg-dp-card px-1 pt-1.5 pb-1 text-center">`: `PlayerHeadshot playerId={entry?.sleeperId ?? null}` `sizeClass="w-8 h-8"` `shapeClass="rounded-[6px]"`, the last name (`text-xs`, `truncate max-w-full`, `title` = full name; mapped = `NameButton` `dc-ol-<sid>`, unmapped = `<span data-testid="dc-ol-unmapped">`), slot code `MICRO_LABEL`. An unmapped lineman's card carries `title="No Sleeper photo: this lineman's id has no Sleeper match"` on its headshot wrapper; the placeholder is `PlayerHeadshot`'s own `headshot-fallback` (no new fallback). No name-based photo lookup.
- **DD7 Compact formation** (`index.css` `.dc-formation`, `OffenceFormation.jsx`). The field layout now starts at **1180 px** (`@media (width >= 1180px)` — literal, with a comment naming `--breakpoint-dpwide`; media queries cannot read the var) instead of 48rem: below it the stacked list by position (cards full-width rows, slot code beside), which is also today's phone layout. **Deviation from today's `md` switch:** five slot columns of stat cards plus five OL cards need ≥ ~890 px; at `md` the pop-up Team tab is ~650 px wide. Field grid: `grid-template-columns: repeat(2, minmax(120px, 160px)) max-content repeat(2, minmax(120px, 160px)); justify-content: center; column-gap: 10px; row-gap: 14px;` same three-row `grid-template-areas`. OL row: `flex flex-wrap justify-center gap-1.5` (no `justify-between`, no `md:flex-nowrap` stretch) — `dpwide:flex-nowrap`. Every `md:` field-layout class in `OffenceFormation.jsx` (slot block `md:flex-col md:items-center md:gap-1 md:text-center`, `md:hidden` code, `hidden md:block` code, OL `md:mt-2`, line `hidden md:block`) becomes `dpwide:`. Slot blocks are top-aligned (`items-start`). Overflow guard: the `dc-formation` wrapper gets `dpwide:overflow-x-auto`, so on the team page (NavRail and page padding narrow the container) a field wider than its container scrolls inside the card instead of squeezing or spilling; Session 2 checks the team page at 1180, 1240 and 1300 px and reports whether it scrolls. Line of scrimmage: `top-[22px]` (OL card `pt-1.5` + half the 32 px headshot), behind the cards (`z-10` stays on blocks). The outer card `p-4` stays.

## Files

New: `src/components/dp/typeScale.js` (DD3); `src/__tests__/popupTypeFloor.test.js` (test 1). Edited: `dp/PlayerDetailTabs.jsx` (DD1, DD4), `dp/PlayerDetailModal.jsx` (DD2, DD4), `dp/OverviewPerformance.jsx` (DD2, DD4), `dp/OverviewUsage.jsx`, `dp/OverviewEnvironment.jsx`, `dp/FactStrip.jsx`, `dp/AvailabilityRoleSection.jsx`, `dp/DistributionSection.jsx`, `dp/EnvironmentSection.jsx`, `dp/GameLogSection.jsx`, `dp/UsageEfficiencySection.jsx`, `dp/DefinitionPopover.jsx`, `dp/DegradedBlock.jsx`, `dp/TwoYearRank.jsx` (prop), `teams/OffenceFormation.jsx` (DD4, DD6, DD7), `teams/DepthChart.jsx`, `teams/UsageSplit.jsx` (DD4), `src/index.css` (DD7); tests below; docs. Header comments: `OffenceFormation.jsx:5-7` (cards; field from 1180 px), `PlayerDetailTabs.jsx` (full-screen below md, 96 % from md).

## Provisional tags

None added or removed (no value is fabricated; the unmapped placeholder is a real "no match" state). Paste `grep -rn "PROVISIONAL(" src/ | wc -l` before/after in the hand-back; the count must not change.

## Copied definitions

None. `typeScale.js` is a new single definition; sites import it.

## Tests

1. **`src/__tests__/popupTypeFloor.test.js` (new) — no sub-12 px reader-facing text in the pop-up.** Reads this fixed list: every `src/components/dp/*.jsx` named in DD4's inventory except `TwoYearRank.jsx`, plus `teams/DepthChart.jsx`, `teams/OffenceFormation.jsx`, `teams/UsageSplit.jsx`. Asserts each file contains no match for `/text-\[(?:9|9\.5|10|10\.5|11|11\.5)px\]/` and no SVG `fontSize="N"` / `fontSize={N}` with N < 13; asserts `typeScale.js` is the only file under `src/components/` (scan the directory) defining `text-[11px]` together with `uppercase` in a string constant named `MICRO_LABEL`. Asserts X: every literal size in the pop-up tree is ≥ 12 px, sub-12 only through `typeScale.js`. Fails if: any inventory site is left at its old size, or a new sub-12 px literal is added to these files. Red: revert `FactStrip.jsx:12` to `text-[11px]` → fails; restore.
2. **`teams/OffenceFormation.test.jsx` (new) — OL card photo only through the id join.** Renders `<OffenceFormation chart={{ slots: {} }} ol={{ slots: { LT: [{ name: 'Al Left Jr.', rank: 1, slot: 'LT', sleeperId: null }], LG: [], C: [], RG: [], RT: [{ name: 'Ray Right', rank: 1, slot: 'RT', sleeperId: '9001' }] }, other: [] }} olStatus={null} facts={new Map()} owners={new Map()} ownersKnown={false} />`. Asserts: within `dc-slot-LT` a `headshot-fallback` and no `img[data-testid="headshot"]`, `dc-ol-unmapped` text `Left`; within `dc-slot-RT` an `img[data-testid="headshot"]` whose `src` ends `/9001.jpg` and a `dc-ol-9001` button. Fails if an unmapped lineman shows a photo from anything but the id join, or a mapped one loses his photo. Red: (a) in the OL card pass `entry?.sleeperId ?? '1'` → LT assertion fails; (b) pass `null` always → RT fails; restore each.
3. **`dp/PlayerDetailModal.depth.test.jsx:84-88` (changed) — the subject highlight is on the subject's card only.** Keeps "exactly one `[data-subject="true"]` with `ring-2`, none in `dc-slot-QB`" and adds: that element is `dc-card-<subjectId>` and contains `dc-player-<subjectId>`; no other `[data-testid^="dc-card-"]` element's class contains `ring-2`. Fails if the highlight lands on every starter's card or stays on a headshot wrapper. Red: apply the subject classes to every card (`subject || true`) → fails; restore.
4. **`DepthChart.test.jsx` (unchanged, must stay green)**, including 17 (`dc-ol-unmapped` is not a button), 19 (caption and OL statuses inside `dc-formation`) and the no-subject check at `:165`. If a selector there breaks only because the round wrapper became a card, update the selector, not the assertion, and list it as a deviation.

No size-class snapshot test for DD1/DD2/DD7 — layout is judged visually.

## Docs (same change)

- `docs/ui.md` → *Player detail pop-up* Shell: full-screen below `md`, 96 % × 96 % centred from `md` (max 1920 px). Overview bullet: rail 300 px from `dpwide`, 360 px from `2xl`; from `2xl` the Performance card puts the season chart beside the by-week strip and Usage/Environment sit side by side; the season chart stops growing at 960 px below `2xl`. *Tabs and the Depth chart view*: "round headshot" → the starter card (headshot, name, injury code, rank · points, Age · snap% · Dyn, owner; subject ringed); the field layout starts at 1180 px (stacked list below); OL small cards with photo when the id resolves, else a neutral placeholder; OL row centred, not spread. *Depth chart card*: "headshot … carries a ring" → "card carries a ring". A short *Pop-up type scale* paragraph under *Systems*: the four steps, `typeScale.js`, the micro-label rule and the `cells.jsx` exception; `popupTypeFloor.test.js` guards it.
- `docs/nav/components.md`: add `dp/typeScale.js`; update the `teams/OffenceFormation.jsx` and `dp/PlayerDetailTabs.jsx` rows; `dp/TwoYearRank.jsx` row (`textClass`).

## Done-definition notes

`npm test`, `npm run lint` (0), `npm run build` clean (the pre-existing > 500 kB chunk warning is accepted). Smoke at 1920, 1536, 1280, 900 and 375 px: pop-up fills the screen (full-screen at 375); Overview at 1536+ shows chart beside strip and Usage beside Environment, no horizontal page scroll, SVG text not oversized at 1280; fact-strip and rail ranks visibly larger; Team tab and team page (team page also at 1180, 1240, 1300 px — DD7 overflow guard): formation compact and centred at ≥1180 px, stacked list below, line of scrimmage through the OL photos, subject card ringed, a team with resolved linemen (ATL) shows OL photos and one with none (DET) shows placeholders; no console errors. Report what you saw; Anton judges the look.

## Open items (for Anton, not blocking)

1. OL photos: 108 of 160 starting linemen have no Sleeper id match, so they show a placeholder. A real fix needs a lineman id source (a crosswalk carrying Sleeper ids for OL); none in the served data covers them. Separate slice if wanted.
2. The compare dropdown's player cells (`dp/cells.jsx`) stay at 11 px because they are the shared table cell; raising them changes every table in the app.
3. `DefinitionPopover` and `DegradedBlock` text rises to the floor app-wide (Market, Portfolio, Teams too).

## Plan review (2026-12-04, light, sonnet)

Log `.claude/reviews/popup-fixes-a-layout.plan-reviewer.md`. Flags and triage:
- [slice-size] not measured by the reviewer (cwd issue). Session 1 measured from the repo root: 22,883 bytes before these edits, under 40,000 → no action.
- [mechanical] dialog anchor `PlayerDetailTabs.jsx:167-168` → `162-163` → fixed.
- [edge-case] field layout at 1180 px may overflow on the team page (NavRail) → accepted: DD7 adds `dpwide:overflow-x-auto` on the formation wrapper and the smoke covers the team page at 1180/1240/1300 px. A container-query breakpoint was not chosen (no precedent in the codebase).
Depth confirmed light; no fix adds a full trigger.

Approved by Anton 2026-12-04 (plan as reviewed).

## Fix pass 1 (Session 1, from implementation-reviewer on `6d94ef2..1b6ea36`)

Review log `.claude/reviews/popup-fixes-a-layout.implementation-reviewer.md`. Three [fidelity] flags; all seven declared deviations judged justified (accepted). Change exactly this, nothing else:

1. `src/components/dp/OverviewPerformance.jsx:191` — `2xl:grid-cols-[3fr_2fr]` → `2xl:grid-cols-[2fr_1fr]`. Reason: at 1536 px the chart column is 585 px against the SVG's 600 px floor (sideways scrollbar); two-thirds gives ≈ 650 px, SVG text ≈ 13.2 px. Leave the SVG's `min-w-[600px]`, `viewBox`, font sizes and the strip's `2xl:min-w-0` alone.
2. `src/components/dp/OverviewPerformance.jsx:64` — `dpwide:max-w-[960px]` → `dpwide:max-w-[760px]`. Reason: 960 lets 13 px SVG text render at up to 19.5 px between 1180 and 1535 px; 760 caps it at ≈ 15.4 px. `docs/ui.md`: the Overview sentence that names 960 px → 760 px (same wording otherwise).
3. `src/components/dp/DefinitionPopover.jsx:102` — `MICRO_LABEL` → `` `${MICRO_CHIP} tracking-[0.06em]` `` (import `MICRO_CHIP`; drop the `MICRO_LABEL` import if unused). Reason: `MICRO_LABEL` uppercases the reader-facing `10th → 90th` range text in every popover app-wide. Size stays 11 px, case as data.

Tests: no new test (layout and case; `popupTypeFloor.test.js` still covers the size, and must stay green). Run the done-definition (test, lint, build). Smoke from `.claude/launch.json`: pop-up Overview at 1536 px (no scrollbar under the season chart) and 1280 px (chart text not oversized); one definition popover with a percentile range (e.g. a fact-strip label) shows `10th → 90th` in normal case. Commit on `main`, stage by path, do not push.

## Verification

- Implementation: `1b6ea36` (Session 2, sonnet). Fix pass 1: `dc5eb05` (fix-applier, sonnet).
- implementation-reviewer, light (sonnet) on `6d94ef2..1b6ea36`: 3 flags, all [fidelity] — season chart 585 px vs its 600 px floor at 1536 px (scrollbar) → fixed (FP1: `2xl:grid-cols-[2fr_1fr]`); SVG text up to 19.5 px between 1180–1535 px → fixed (FP1: chart cap 760 px); `MICRO_LABEL` uppercased the popover percentile caption → fixed (FP1: `MICRO_CHIP`). Scope: all 24 paths in the task file. Seven declared deviations judged justified and accepted (field `safe center`; 2 px padding/negative margin and scrimmage line `top-[24px]`; 160 px skill-slot cap; 384 px OL cap; 960→760 cap from `dpwide`; padded two-column Usage/Environment row; depth test 16 renamed). Log `.claude/reviews/popup-fixes-a-layout.implementation-reviewer.md`.
- Fix-pass re-review, light (sonnet) on `1b6ea36..dc5eb05`: no flags. Log `.claude/reviews/popup-fixes-a-layout.fixpass1.implementation-reviewer.md`.
- Checks: at `1b6ea36` (Session 1) npm test 219 files / 3966 pass · lint 0 · build clean apart from the pre-existing > 500 kB chunk warning; at `dc5eb05` (fix-applier) the same. `PROVISIONAL(` count 69 before and after.
- Tests new/changed, each seen red by Session 2: `popupTypeFloor.test.js` (red: `FactStrip` label back to 11 px; chart `fontSize` 11; substitute red for the single-definition assertion — a second `MICRO_LABEL` in `cells.jsx`, which is the defect it names); `OffenceFormation.test.jsx` (red: fallback id `'1'`; always `null`); depth test 16 subject card only (red: `subject || true`).
- Smoke, Session 2 at `1b6ea36`: pop-up 1843×1037 at 1920, 1475×829 at 1536, 1229×768 at 1280, 864×864 at 900, full-screen at 375, no page side-scroll; from 1536 chart beside strip and Usage beside Environment; formation compact and centred from 1180, stacked at 900/375; ATL 4 OL photos + 1 placeholder, DET 5 placeholders; team page field scrolls inside its card at 1180 (61 px) and 1240 (1 px), not at 1300. Session 1 re-smoke after FP1 at `dc5eb05` (Jaxon Smith-Njigba): 1536 px chart 650 px, no scroll; 1280 px chart 760 px, label text ≈ 15.4 px; no console errors captured. The percentile caption FP1 changed renders nowhere today (no caller passes `percentiles`); verified in source.
- For Anton's visual judgement (not flags): team-page cards at 120–135 px wrap the rank line and "Zaccheaus" slightly overflows its name box; Team tab at 375 px Environment rows scroll sideways 34 px (fixed widths untouched here, likely pre-existing).

Signed off by Anton 2026-12-04
