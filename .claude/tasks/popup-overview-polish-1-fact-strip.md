# Pop-up Overview polish, slice 1: fact strip tier colours and RB target share

Review depth: light. View-only presentation change in the pop-up header. It does not touch `projectedPPG`, the dynasty score, `factors`, scoring, a `CR-NN` site, domain state, a hook, a dependency, the `playerRows` pipeline, a cache TTL or `projectionSnapshot.js`. The new `tierScale.js` holds class-name constants only and owns no state.

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. Base: `af382fc`. This is a visual change: run the app from `.claude/launch.json` (done-definition step 6) and stop the server afterwards.

## Binding (Anton 2026-12-05, handoff brief "Player pop-up Overview polish", slice 1)

Each fact-strip bar fills by percentile of the whole position pool, so an RB30 fills about 75% in the same blue as an RB3, and the colour says nothing about tier. The fix:
1. RB strip: `looksPerG` → `tgtShare`. QB, WR and TE stay as they are.
2. The track fill and the rank text take a tier band from the item's rank: `top12` (≤ 12), `top24` (13–24), `rest` (25+). Colours come from a new shared tier scale module, which this slice creates. The ticks at 12/24 stay.
3. Remove the grey note line under each tile, the FP/G median/games note included. The label's `DefinitionPopover` already carries the definition.
4. Tests as listed below.

All changes are view-only, in the app repo only. No metric definition changes.

## Out of scope

- The Performance chart (`SeasonChart`, `BAND_FILL`), the y-axis, total-points bars, rank labels, chart tier bands, hover and `perf-strip-caption`. All of that is slice 2.
- Market's own median column (`market/Market.jsx` `windowMedians`) and `marketWeekly.js`. Only the pop-up's copy of the median goes.
- `marketMetrics.js` and `metricGlossary.js`. `tgtShare` already lists RB, and its glossary entry is position-neutral.
- The light theme. See DC2.

## Facts checked at planning time (live source at `af382fc`)

- **`src/utils/factStrip.js`**
  - `:8-13` `FACT_STRIP_IDS`: RB is `['fpPerG', 'fp', 'snapPct', 'carryShare', 'looksPerG']`.
  - `:22-35` `noteFor(id, ws, fpPerGMedian)` already has a `tgtShare` case.
  - `:39-58` `buildFactStrip({ position, ws, rank, fpPerGMedian })` returns items `{ id, label, term, gloss, value, rank, fill, ticks, note }`. `rank` is `{ rank, of }` or `null`.
  - The module imports only `./marketMetrics` and `./metricGlossary`.
- **`src/utils/marketMetrics.js:103`**: `rate('tgtShare', ['RB', 'WR', 'TE'], …)`, so an RB `ws` yields a value and `rankWindow` ranks it.
- **`src/utils/overviewPerformance.js:49-52`**: `export function finishBand(finish)` returns `'top12'` (≤ 12), `'top24'` (≤ 24) or `'rest'`. Its imports (`weeklyRanks`, `liveSeasonLog`, `weeklySeasonGrid`, `outlookConsistency`, `seasonPhase`) never import `factStrip.js`, so there is no cycle.
- **`src/components/dp/FactStrip.jsx`**
  - The rank span (`:21-27`) is `className="font-dp-mono text-sm font-semibold text-dp-up-text"` with `title` "#r of N POSs".
  - The track (`:31-41`) is `bg-dp-border-row`, with the fill `<div className="bg-dp-up h-1 rounded-full" style={{ width }}>` and ticks `bg-dp-muted-2`.
  - The note line is at `:43` and carries the `PROVISIONAL(heuristic)` FP/G-median tag on `:42`.
  - The shares tag on `:18` stays.
- **`src/components/dp/PlayerDetailModal.jsx`**
  - `:37` imports `buildWindowWeeks, weeklyMedians` from `marketWeekly`. The `stripMedian` memo (`:466-471`) is their only use.
  - The memo carries the `PROVISIONAL(heuristic)` FP/G-median tag on `:466`.
  - `factItems` (`:472-480`) passes `fpPerGMedian: stripMedian` and lists `stripMedian` in its deps.
  - `MARKET_METRICS` (`:36`) stays in use at `:463`.
- **`src/components/dp/OverviewPerformance.jsx:11-12`**
  - `STRIP_BAR = { top12: 'bg-dp-up', top24: 'bg-dp-up/45', rest: 'bg-dp-slate-2' }`
  - `LEGEND = [['bg-dp-up', 'top 12'], ['bg-dp-up/45', '13–24'], ['bg-dp-slate-2', '25+']]`
  - These are used at `:126` (week bar) and `:177` (legend).
- **Theme**: `src/index.css:3,294`: `.dark` is unconditional on `<html>` since dp-v2 Slice 0. Dark is the only live theme.
- **Tests that assert today's behaviour**
  - `src/utils/factStrip.test.js`:
    - test 3 (`:26-32`) asserts `[value, rank, fill, note]` equals `['—', null, null, null]`;
    - test 4 (`:34-38`) asserts the FP/G note text;
    - `build` passes `fpPerGMedian`.
  - `src/components/dp/PlayerDetailModal.factStrip.test.jsx` test 10 (`:183-…`): `renderModal('r1')` asserts `expect(ids()).not.toContain('tgtShare')`.
  - `PlayerDetailModal.overview.test.jsx:259-267` and `PlayerDetailModal.tabs.test.jsx:148-149` read only `fact-fpPerG-value`, so they are unaffected.
  - No test asserts `perf-strip-caption`'s legend classes.
- **Type floor**: `src/__tests__/popupTypeFloor.test.js` scans `dp/FactStrip.jsx` and `dp/OverviewPerformance.jsx`, so no sub-12px classes may be added. `tierScale.js` is not `.jsx` and is not in its list.
- **Provisional count**: `grep -rn "PROVISIONAL(" src/ | wc -l` = 71.

## Design decisions (fixed)

- **DC1 New module `src/components/dp/tierScale.js`**. It is pure, has no React and no imports:
  ```js
  // The shared top-12 / 13–24 / 25+ position-tier colour scale (pop-up Overview polish). Keys are
  // utils/overviewPerformance.js finishBand's bands. Used by dp/FactStrip.jsx (track fill, rank text)
  // and dp/OverviewPerformance.jsx (by-week bars, legend). Class names are literal so Tailwind sees them.
  export const TIER_BANDS = ['top12', 'top24', 'rest']
  export const TIER_LABEL = { top12: 'top 12', top24: '13–24', rest: '25+' }
  export const TIER_BAR = { top12: 'bg-dp-up', top24: 'bg-dp-up/45', rest: 'bg-dp-slate-2' }
  export const TIER_TEXT = { top12: 'text-dp-up-text', top24: 'text-dp-up-text/65', rest: 'text-dp-muted' }
  ```
  - `TIER_BAR` is exactly today's `STRIP_BAR` values, so the by-week strip renders unchanged.
  - The chart-band classes are **not** added here. Slice 2 adds them when it decides the band treatment (brief step 4 may reduce it to one band). Adding them now would ship an export nobody uses. This is a deliberate deviation from the brief's "Slice 1 creates … chart-band use".
- **DC2 Colours: three ordered steps, dark theme only.**
  - Bright sky, then dimmed sky, then slate/grey for the bar.
  - Sky text, then 65% sky, then muted grey for the rank text.
  - The brief asks for light and dark. The app has rendered dark-only since dp-v2 Slice 0, so only dark can be judged. Anton judges the colours in the app, and the sign-off request says so.
- **DC3 `buildFactStrip` carries `band`**. In `factStrip.js`:
  - add `import { finishBand } from './overviewPerformance'`;
  - each item gets `band: r ? finishBand(r.rank) : null`.
  - No other band logic lives anywhere else.
- **DC4 RB ids**: `RB: ['fpPerG', 'fp', 'snapPct', 'carryShare', 'tgtShare']`. Nothing else in `FACT_STRIP_IDS` changes.
- **DC5 Notes removed end to end.**
  - In `factStrip.js`:
    - delete `noteFor`;
    - delete the `note` item field;
    - delete the `fpPerGMedian` parameter, so the signature becomes `buildFactStrip({ position, ws, rank })`;
    - update the header comment to say "value, rank, band, track and ticks".
  - In `FactStrip.jsx`, delete the note `<div>` and its `PROVISIONAL` tag (`:42-43`).
  - In `PlayerDetailModal.jsx`:
    - delete the `stripMedian` memo and its `PROVISIONAL` tag (`:465-471`);
    - delete the `marketWeekly` import line (`:37`);
    - delete the `fpPerGMedian` argument and drop `stripMedian` from the `factItems` deps.
  - Two tags go, so the provisional count is 71 before and **69** after.
- **DC6 `FactStrip.jsx` uses the tier scale.**
  - Import `TIER_BAR`, `TIER_TEXT` from `./tierScale`.
  - Rank span: replace `text-dp-up-text` with `${TIER_TEXT[item.band]}`. Everything else stays: `font-dp-mono text-sm font-semibold`, the `title` and the `<POS><rank>` text.
  - Track wrapper: add `data-band={item.band}`.
  - Fill `<div>`: add `data-testid={`fact-${item.id}-fill`}` and change its class to `` `${TIER_BAR[item.band]} h-1 rounded-full` ``.
  - The ticks, the track background and the `data-fill` attribute stay unchanged.
  - The rank and track already render only when `item.rank` is set, so `band` is never null where it is read.
- **DC7 `OverviewPerformance.jsx` reads the tier scale.**
  - Delete the `STRIP_BAR` and `LEGEND` constants.
  - Import `TIER_BANDS, TIER_BAR, TIER_LABEL` from `./tierScale`.
  - The week bar uses `TIER_BAR[band]`.
  - The legend maps `TIER_BANDS` to `[TIER_BAR[b], TIER_LABEL[b]]`, with the same markup and key (`text`).
  - The rendered output is byte-identical to today. This step exists so the slice ships no copied definition: without it, `STRIP_BAR` and `TIER_BAR` would be two copies of one scale. Nothing else in the file changes. `BAND_FILL` and `perf-strip-caption` stay for slice 2.

## Files

- **New**:
  - `src/components/dp/tierScale.js` (DC1)
  - `src/components/dp/FactStrip.test.jsx` (tests 3–4)
- **Edited**:
  - `src/utils/factStrip.js` (DC3–DC5)
  - `src/components/dp/FactStrip.jsx` (DC5, DC6)
  - `src/components/dp/PlayerDetailModal.jsx` (DC5)
  - `src/components/dp/OverviewPerformance.jsx` (DC7)
  - `src/utils/factStrip.test.js` (tests 1–2, updates)
  - `src/components/dp/PlayerDetailModal.factStrip.test.jsx` (test 5)
  - the docs below

## Provisional tags

DC5 removes two tags, both the FP/G-median heuristic (`FactStrip.jsx:42`, `PlayerDetailModal.jsx:466`), because the value they mark no longer exists. None are added. The hand-back pastes `grep -rn "PROVISIONAL(" src/ | wc -l` before and after: 71, then 69.

## Copied definitions

None created. DC7 removes the one copy this slice would otherwise have made (`STRIP_BAR` vs `TIER_BAR`).

## Tests

1. **`factStrip.test.js` "RB strip ends in target share"**
   - Asserts `FACT_STRIP_IDS.RB` equals `['fpPerG', 'fp', 'snapPct', 'carryShare', 'tgtShare']`.
   - With `ws = { position: 'RB', gp: 10, fp: 150, fpPerG: 15, leagueScored: true, usage: { snapPct: 0.6, carryShare: 0.5, tgtShare: 0.12, looksPerG: 18 } }`, it asserts `buildFactStrip({ position: 'RB', ws, rank: null })[4]` has `id: 'tgtShare'` and `value` equal to `METRIC_BY_ID.tgtShare.format(0.12)`, not `'—'`.
   - Catches: the RB list still holding `looksPerG`.
   - Red: put `'looksPerG'` back as RB's 5th id.
2. **`factStrip.test.js` "band follows the rank"**
   - For `rank: { fpPerG: { rank: r, of: 60 } }`, asserts `fpPerG.band` is:
     - `top12` for r = 5 and 12;
     - `top24` for 13 and 24;
     - `rest` for 25 and 30.
   - Asserts an unranked item (`rank: null`) has `band: null`.
   - Catches: a constant band, or boundaries off by one.
   - Red: replace `finishBand(r.rank)` with `'top12'`.
3. **`FactStrip.test.jsx` (jsdom) "fill and rank take the tier colour"**
   - Renders `<FactStrip position="RB">` with three hand-built items. Each item has a ranked `rank: { rank, of: 60 }`, a `fill`, `ticks: []`, and `band` `top12` (rank 5), `top24` (rank 18) or `rest` (rank 30).
   - For each band it asserts:
     - `fact-<id>-fill`'s `classList.contains(TIER_BAR[band])`;
     - `fact-<id>-rank`'s `classList.contains(TIER_TEXT[band])`;
     - `fact-<id>-track` has `data-band` = band.
   - It also asserts the rank-5 and rank-30 fills' `className`s differ.
   - The test imports `TIER_BAR`/`TIER_TEXT` from `./tierScale`, so it tracks the scale rather than literal colours.
   - Catches: every fill or rank in one colour.
   - Red: hard-code the fill class back to `bg-dp-up`. The rank-30 `contains(TIER_BAR.rest)` assertion goes red.
4. **`FactStrip.test.jsx` "no note line"**
   - Renders one item that still carries `note: 'of team offensive snaps'`.
   - Asserts `queryByText('of team offensive snaps')` is null.
   - Asserts the tile (`fact-<id>`) has exactly 3 element children (label, value row, track).
   - Catches: the note line coming back.
   - Red: restore the `{item.note != null && …}` line.
5. **`PlayerDetailModal.factStrip.test.jsx` test 10 (update)**
   - The `r1` block asserts `ids()` equals `['fpPerG', 'fp', 'snapPct', 'carryShare', 'tgtShare']`, replacing `not.toContain('tgtShare')`.
   - Catches: the RB strip not reaching the modal.
   - Red: same as test 1.
- **Updates with no red step** (removing assertions on deleted behaviour):
  - In `factStrip.test.js`, drop `fpPerGMedian` from `build` and from test 3's call.
  - Test 3 asserts `[i.value, i.rank, i.fill, i.band]` equals `['—', null, null, null]` and `'note' in i` is `false`.
  - Delete test 4 (FP/G note).

## Docs (same change)

- `docs/ui.md:315`:
  - change the RB list to `FP/G · FP · Snap% · Carry Share · Tgt Share`;
  - replace "a track filled from last place to first …" with the same sentence plus "the track fill and rank text take the tier colour of the rank: top 12, 13–24, 25+ (`dp/tierScale.js`)";
  - delete the "Notes: FP/G carries the median … FP the scoring basis." sentence.
- `docs/nav/utils.md:71`: `buildFactStrip({ position, ws, rank })` → items with "Market's format, rank, band (`overviewPerformance.finishBand`), fill, ticks"; drop "note".
- `docs/nav/components.md:51`: drop ", the FP/G median" from the window-math list.
- `docs/nav/components.md:58` (`dp/FactStrip.jsx` row; plan-review flag 1): replace "track with 12th/24th ticks, note" with "track with 12th/24th ticks; the track fill and rank text take the item's tier band colour from `dp/tierScale.js`".
- Add a `dp/tierScale.js` row to `docs/nav/components.md` next to the `dp/FactStrip.jsx` / `dp/OverviewPerformance.jsx` rows: "The shared top 12 / 13–24 / 25+ tier colour scale (`TIER_BANDS`, `TIER_LABEL`, `TIER_BAR`, `TIER_TEXT`), keyed by `finishBand`'s bands; read by FactStrip and OverviewPerformance's by-week strip."
- No `CLAUDE.md`, signal-registry or cross-repo-registry change.

## Done-definition notes

- `npm test`, `npm run lint` (0 problems) and `npm run build` must all be clean.
- Smoke in the running app:
  - open an RB pop-up with ranks in all three bands, e.g. an RB1 and an RB30-ish player;
  - check the fifth tile reads Tgt Share;
  - check the fills and rank text show three distinct steps;
  - check there is no note line;
  - check the by-week strip and its legend look unchanged;
  - check the WR/QB strips still render.
- Report what you saw; it is not sign-off.

## Later slices (outline only; not planned here)

**Slice 2: Performance chart rework.** It depends on this slice's `tierScale.js` and is planned only after this slice is verified. Scope, per the brief:
- a y-axis with a 0 baseline and rounded ticks;
- total points as faint bars on a right axis (`seriesItem` gains `total`/`rankTotal`);
- `RB5 · RB7/g` rank labels;
- inline tier-band labels, with chart-band classes added to `tierScale.js`;
- per-season `<title>` hover;
- removing `perf-strip-caption`, with the legend possibly moving to the card head;
- checking the `dpwide` and `2xl` layouts.
- **Added by Anton 2026-12-05, after slice 1 sign-off:** move the Overview Usage card's position ranks (`dp/OverviewUsage.jsx`, e.g. `RB1`/`RB16` beside each value, today `dp-up` sky blue) onto the shared tier scale, the same way as the fact strip's rank text. After slice 2, no ranking in the pop-up stays sky blue.

## Plan review

plan-reviewer (light, sonnet), 2026-12-05. One flag:
- [mechanical] `docs/nav/components.md:58` (the `dp/FactStrip.jsx` row) still describes the note line. **Fixed**: added to Docs.

Session 1 also grepped `fpPerGMedian|stripMedian|looksPerG|Looks/G` over `src` and `docs`, standing in for the reviewer, which had no search tool. Every hit was already covered by the plan, or is Market's own Looks/G metric. Nothing else was missed.

Approved by Anton 2026-12-05.

## Verification

Session 2 diff: `bc22a2d..b1c94f8` (commit `b1c94f8`). Session 2 reported no deviations.

**implementation-reviewer** (light, sonnet), 2026-12-05, read the diff itself. No flags.
- DC1–DC7 match the task file.
- Every changed path is on the Files list.
- The docs edits include `docs/nav/components.md:58`.
- Both FP/G-median `PROVISIONAL` tags are removed; the count goes 71 → 69.
- No copied definition is left: `STRIP_BAR`/`LEGEND` are removed.
- Tests 1–5 assert what the task file specifies. Nothing was loosened beyond the planned deletion of the FP/G-note test.

Red steps, as Session 2 reported them:
- All five named mutations were seen failing, then reverted.
- Test 3 failed first on its rank-18 assertion, which runs before the rank-30 one.

Fix pass: none needed.

Session 1 re-ran the checks at `b1c94f8`:
- `npm test`: 3989 passed.
- `npm run lint`: 0 problems.
- `npm run build`: clean apart from the chunk-size warning, which is also present at the base.
- `PROVISIONAL(` count: 69.

Smoke (Session 2):
- The RB 5th tile reads Tgt Share.
- No tile has a note line.
- All three tier steps appear across RBs.
- The WR, QB and TE strips render.
- The by-week strip is unchanged.

Open item for Anton: the grey 25+ fill (`bg-dp-slate-2`) is faint on the dark track. It is a colour judgement; nothing is broken.

## Fix pass 1 (Anton 2026-12-05: tier colours onto the app's percentile scale)

**Why.** Anton reviewed the slice before signing off. The 25+ fill (`bg-dp-slate-2`) is faint: 1.58:1 against the track `dp-border-row`. Worse, the sky-blue steps are a second "how good" colour language. The app already has one: the league-starter percentile scale, purple → teal → light green (`--color-dp-scale-0..5`, `utils/percentileColour.js`). It is used by `/week` (SeasonGrid, WeeklyStrip, lineup share chips), My Team, and in this same pop-up's Usage grid and Environment rows. Separately, `dp-up` sky blue means "up / good vs market" elsewhere. Decision: the tier scale takes its colours from the percentile scale.

**Colour choice.** Each tier takes the scale stop nearest the middle of its percentile range for a typical ranked pool of about 70 players:
- top12 sits around 0.83–1.0, so it takes `scale-5` (1.0);
- top24 sits around 0.66–0.83, so it takes `scale-4` (0.8);
- 25+ sits around 0–0.65, so it takes `scale-2` (0.4).

`scale-2` is also the lowest stop that clears 3:1 against the track:

| Token | Contrast vs track `#15181e` |
|---|---|
| `scale-1` | 1.90 |
| `scale-2` | 3.18 |
| `scale-4` | 9.07 |
| `scale-5` | 14.24 |

For rank text:
- top12 uses `scale-5` (15.25:1 on `dp-card`);
- top24 uses `scale-4` (9.72:1);
- 25+ stays `dp-muted`, as neutral text.

**Change: `src/components/dp/tierScale.js` only (plus a new test and one docs row).**
- Replace the two value maps with:
  ```js
  export const TIER_BAR = { top12: 'bg-dp-scale-5', top24: 'bg-dp-scale-4', rest: 'bg-dp-scale-2' }
  export const TIER_TEXT = { top12: 'text-dp-scale-5', top24: 'text-dp-scale-4', rest: 'text-dp-muted' }
  ```
- Header comment: after its first line, add "Steps of the league-starter percentile scale (`--color-dp-scale-*`, utils/percentileColour.js): each tier takes the stop nearest the middle of its percentile range; bars clear 3:1 on the track, rank text 4.5:1 on the card grounds."
- `TIER_BANDS` and `TIER_LABEL` are unchanged.
- `FactStrip.jsx` and `OverviewPerformance.jsx` are unchanged. They read the maps, so the fact strip, the by-week bars and the legend all follow.

**Tests: new `src/components/dp/tierScale.test.js`.** Use `cssToken` and `GROUNDS` from `src/__tests__/watermarkContrast.js`, and `hexToRgb`, `relativeLuminance`, `contrastRatio` from `src/utils/percentileColour.js`.
- **T-F1 "tiers are ordered steps of the percentile scale"**
  - Each `TIER_BAR[b]` matches `/^bg-dp-scale-(\d)$/`.
  - The stop indices strictly descend `top12 > top24 > rest`.
  - The `TIER_TEXT` values for top12 and top24 are `text-dp-scale-<same index as the bar>`.
  - Fails if a tier leaves the shared scale (e.g. back to `bg-dp-up`) or the order flips.
  - Red: set `TIER_BAR.top24` to `'bg-dp-up/45'`.
- **T-F2 "every tier bar clears 3:1 on the track"**
  - For each band: `contrastRatio(L(cssToken(barToken)), L(cssToken('dp-border-row'))) >= 3`, where `barToken` is the class without `bg-`.
  - Fails on a faint fill (the slate-2 defect Anton saw).
  - Red: set `TIER_BAR.rest` to `'bg-dp-scale-1'` (1.90).
- **T-F3 "rank text clears 4.5:1 on every card ground"**
  - For each band, the `TIER_TEXT` token (class without `text-`) is at least 4.5:1 against each of `GROUNDS`.
  - Fails on unreadable rank text.
  - Red: set `TIER_TEXT.top24` to `'text-dp-scale-2'` (3.40 on `dp-card`).

`FactStrip.test.jsx` stays unedited: it imports the maps, so it must stay green unchanged.

**Amendment (Session 1, after the stop hook ran the suite).** The spec missed one existing assertion that pins the old colour: `src/components/dp/PlayerDetailModal.overview.test.jsx:129`, in test 8, reads `expect(screen.getByTestId('perf-week-1-bar')).toHaveClass('bg-dp-up')`.
- Change it to `toHaveClass(TIER_BAR.top12)`.
- Add `import { TIER_BAR } from './tierScale'` to that file's imports.
- No other line in the file changes.
- What it asserts: a top-12 week's bar uses the tier scale's top-12 class.
- Defect it catches: the by-week bar not reading the tier scale.
- Red: in `OverviewPerformance.jsx` temporarily hard-code the week bar class to `bg-dp-up` instead of `${TIER_BAR[band]}`, confirm red, then revert.

`grep -rn "bg-dp-up/45\|text-dp-up-text/65\|toHaveClass('bg-dp-up" src` finds no other test site.

**Docs.**
- `docs/nav/components.md`, `dp/tierScale.js` row: after "tier colour scale", add "— steps of the league-starter percentile scale (`--color-dp-scale-*`)".
- `docs/ui.md:319`'s by-week sentence is unchanged: it names the bands, not the colours.

**Leave alone.** Anything outside these three files is out of scope: `percentileColour.js`, `index.css`, every other `dp-up`/`slate-2` user, `BAND_FILL` (slice 2), and `FactStrip.jsx`/`OverviewPerformance.jsx` markup.

**Done-definition.** Show each of T-F1–T-F3 red with its named mutation, then revert. Run `npm test`, `npm run lint` (0) and `npm run build`. Smoke the pop-up (RB with players in all three tiers; by-week strip and legend) from `.claude/launch.json`, then stop the server. Commit on `main`, unpushed, staging by path.

### Verification — fix pass 1

fix-applier commit: `7d3c067` (spec `c3fc10a`, amendment `a3173cd`).
- Deviation: it joined a split header comment line. This is cosmetic.
- Red steps: T-F1–T-F3 and the amended overview test 8 were each seen failing, then reverted.
- Checks: `npm test` passed 3992, lint 0, build clean apart from the chunk-size warning already present at base.

implementation-reviewer re-run (light), on `a3173cd..7d3c067`, 2026-12-05: **no flags**.

Smoke (Session 1, preview at :5174, Chuba Hubbard RB, window 2026 so far):

| Element | Band | Colour |
|---|---|---|
| Fact strip fill and rank (four tiles) | top12 | `rgb(194,245,154)` (scale-5) |
| Tgt Share RB16 fill and rank | top24 | `rgb(95,208,106)` (scale-4) |
| By-week bars | top12 | scale-5 |
| By-week bars | top24 | scale-4 |
| By-week bars | rest | `rgb(34,112,138)` (scale-2) |

- The legend matches the bars.
- No console errors. The server was stopped.

Noted for slice 2, not this slice: the season chart's tier bands and `RB13/g` rank labels, and the Usage card's ranks, are still sky blue (`dp-up`).

Signed off by Anton 2026-12-05
