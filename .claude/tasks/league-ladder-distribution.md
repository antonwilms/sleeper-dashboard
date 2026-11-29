# My Team — league ladders as a points distribution

Review depth: light — display-only: `portfolio/LeagueLadders.jsx` markup, one new pure leaf helper
(`src/utils/ladderDistribution.js`, no imports), one new prop passed from `portfolio/Portfolio.jsx`, view-local
hover `useState` inside a presentational component, tests and docs. `buildPositionLadders`' maths is untouched. No
`projectedPPG`/dynasty/`factors`/scoring input, no `playerRows` step, no snapshot capture, no TTL, no dependency, no
domain state added or moved, no hook or state-owning module. `docs/cross-repo-registry.md` cites none of
`LeagueLadders.jsx`, `lineup.js`, `Portfolio.jsx`, `ladderDistribution.js` (grep, 2026-11-29).

Approved by Anton 2026-11-29 — with the plan-review fix applied (LD5: 11 finite `F12` last values, not 12);
plan-review (light): one `[edge-case]` flag, fixed; no blocking issues.

Model for Session 2: **sonnet**, effort medium.

## Goal

Replace the rung ladders in My Team's "Where you rank, out of twelve" block with a distribution strip: every league
team is a dot on a points-per-game axis, yours highlighted with your rank, a faint density curve behind, so the
gaps between teams are visible. Trigger: in this superflex league the QB value is the sum of the two best QBs'
PPG, and on May rosters the top three QB pairs were within 0.4 PPG — a gap the rungs hide.

**The metric does not change.** Per position (`QB`/`RB`/`WR`/`TE`) and `Lineup`: each team's best startable lineup
points per game, `byPosition` crediting a started player to his own position (a FLEX/SUPER_FLEX starter counts to
his position). Higher is better. No games floor — a player's PPG is over the games he played; the key says so.

## 0. Pre-checks done in planning (Session 1, 2026-11-29, HEAD `85b57f8`)

Anchors from the brief re-verified against live source:

- `src/utils/lineup.js:257` `export function buildPositionLadders(leagueLineups, myRosterId)`. Per position it
  returns `{ pos, slotsLabel, lastMine, lastRank, lastMedian, lastAll, projMine, projRank, projMedian, projAll,
  move, ...liveFields }` (`:302–309`); `liveFields` (`:289–300`, only when every lineup carries `live`) =
  `{ liveMine, liveRank, liveMedian, liveAll, liveMove }`. `lastAll`/`projAll`/`liveAll` are
  `sortByValueDesc` output (`:204–212`): arrays of `{ rosterId, teamName, value }`, one per league team, finite
  values desc, `null` values last, ties by `rosterId` ascending. Ranks are `rankMap` competition ranks
  (`:214–237`, `1, 2, 2, 4`; `null` value → `null` rank). **This slice does not edit `lineup.js`.**
- `src/components/portfolio/LeagueLadders.jsx` (137 lines): header comment `:1–10` (says `lastAll`/`projAll` stay
  unread — becomes false); `COUNT_WORDS`/`countWord` `:12–17`; `ordinal` `:19–28`; `third` `:30`; `rankTone`
  `:32–36` (number colour); `rungFill` `:38–39` (`bg-dp-up` / `bg-dp-down` / `bg-dp-text-strong`); `GRID` `:41–42`;
  `RankLadder` `:44–69` (testids `ladder-rank`, `ladder-rungs`, `rung-mine`); `MoveCell` `:71–80`;
  `LeagueLadders` `:82–137` — props `ladders, teamCount, dataSeason, projSeason, inSeason, liveSeason, rosReady`;
  header meta `1ST ← LADDER → {nTH}` `:93–97`; column headers `:104–109`; rows `:111–125` (col 1 reads
  `inSeason ? (l.liveRank ?? null) : l.lastRank`, col 2 `l.projRank`, MOVE `inSeason ? (l.liveMove ?? null) :
  l.move`); footer paragraph `:127–132`.
- `src/components/portfolio/Portfolio.jsx:352` `myRosterId` (useMemo); `:412` `ladders` memo; `:414`
  `teamCount = leagueLineups.length`; `:1263` the `<LeagueLadders …/>` render (no `myRosterId` prop today).
- Tests: `src/components/portfolio/LeagueLadders.test.jsx` (174 lines; `row()` helper `:10–16` with empty
  `lastAll`/`projAll`); `src/components/portfolio/Portfolio.test.jsx:439` (`11.`, row testids), `:760–762`
  (season labels), `:1006–1011` (`T17`, `ladder-last`/`ladder-proj` → `ladder-rank`, `ladder-move`), `:1216`.
  Nothing outside `LeagueLadders.test.jsx` asserts the rungs, the `LADDER` meta or the footer text (grep
  `Each ladder|LADDER|rung` over `src/`).
- Colour tokens (`src/index.css:195–224`): `dp-card #0e1014`, `dp-card-quiet`, `dp-border #1e222a`,
  `dp-border-row`, `dp-border-raised #2a2e37`, `dp-muted-2 #585d66`, `dp-up`, `dp-down`, `dp-text-strong`.
- Percent-positioned inline `style` is an existing pattern (`portfolio/WeakestSlots.jsx:126–129`).
- Docs that describe the ladders: `docs/nav/components.md:20` (the `LeagueLadders.jsx` row — says geometry is
  rank-only, `lastAll`/`projAll` unread), `docs/nav/utils.md:92` (`lineup.js` row — unchanged),
  `docs/ui.md:119–121` (in-season ladder columns — still true).

## 1. New helper — `src/utils/ladderDistribution.js`

Leaf module: imports nothing, no React. Header comment: view-only geometry for `portfolio/LeagueLadders.jsx`'s
distribution strips; positions are by value, never by rank; `null` values are skipped, never `0`.

Inputs are entry arrays shaped like `buildPositionLadders`' `*All` (`{ rosterId, teamName, value }`, `value`
finite or `null`). Any argument that is `undefined`/`null` is treated as `[]`.

### 1.1 `ladderDomain(...entryLists)` → `{ lo, hi } | null`

The **domain rule** (stated verbatim in the header comment): over every finite `value` in all given lists,
`lo = Math.floor(min)`, `hi = Math.ceil(max)` — whole PPG, so the axis end labels are integers. If `lo === hi`
(every value the same whole number), widen to `lo − 1`, `hi + 1`. No finite value anywhere → `null`.
LeagueLadders calls it once per row with both of that row's displayed columns, so the two columns share one axis.

### 1.2 `dotX(value, domain)` → number in `[0, 1]` | `null`

`(value − lo) / (hi − lo)`; `null` when `value` is not finite or `domain` is `null`. Higher value → further
right.

### 1.3 `layoutDots(entries, domain, { minSep = 0.05, maxLanes = 3 } = {})` → array

One item per entry with a finite `value`: `{ rosterId, teamName, value, x, lane }`, `x = dotX(value, domain)`.
Returns `[]` when `domain` is `null`. Output order: `x` ascending, ties by `rosterId` ascending (`<` compare, as
`sortByValueDesc`). Lane assignment, greedy in that order: keep `lastX[l]` per lane; a dot takes the lowest lane
`l < maxLanes` whose `lastX[l]` is unset or `x − lastX[l] >= minSep`; if none qualifies, it takes the lane with the
smallest `lastX` (lowest index on a tie). Then `lastX[lane] = x`. **`lane` never changes `x`.**
`minSep` is a fraction of the strip width (≈ an 8px dot on a ~150px strip); on phone-width strips dots may still
touch — accepted, the hover readout names each one.

### 1.4 `densityPath(values, domain, { samples = 48, height = 24 } = {})` → string | `null`

Gaussian kernel density over the finite numbers in `values` (plain numbers, not entries), drawn as a closed area
in a `0..100 × 0..height` box (y down, baseline at `height`). `null` when there is no finite value or `domain` is
`null`.

- `n` = finite count; `sd` = population SD; bandwidth `h = max(1.06 · sd · n^(−1/5), 0.06 · (hi − lo))`. The floor
  is what keeps a zero-spread input (all equal, single value) finite — name it in a comment.
- Sample `t_i = lo + i · (hi − lo) / (samples − 1)`, `i = 0 … samples − 1`; `d_i = Σ exp(−0.5 · ((t_i − v)/h)²)`.
- Normalise by `max(d_i)`; `x_i = 100 · i / (samples − 1)`, `y_i = height − (d_i / max) · height · 0.9`.
- Path: `M0,${height} L${x_0},${y_0} L… L100,${height} Z`, every number `toFixed(2)`.
- The curve shows shape only — each strip is normalised to its own peak (state this in the comment).

## 2. `src/components/portfolio/LeagueLadders.jsx`

### 2.1 Props

Add `myRosterId = null`. All other props and their defaults unchanged.

### 2.2 Header

Delete the `1ST ← LADDER → {nTH}` meta span (`:93–97`) — the axis is points now, and the key carries the
direction. Title and the `by points from the starters at each position` subtitle unchanged.

### 2.3 Rows

Column headers and the `slotsLabel` cell unchanged. For each ladder `l`:

- `col1 = inSeason ? (l.liveAll ?? []) : (l.lastAll ?? [])`, `rank1 = inSeason ? (l.liveRank ?? null) : l.lastRank`.
- `col2 = l.projAll ?? []`, `rank2 = l.projRank`.
- `domain = ladderDomain(col1, col2)` — one call per row.
- Render `<DistStrip … cellTestId="ladder-last" />` and `<DistStrip … cellTestId="ladder-proj" />` in place of the
  two `RankLadder`s; `MoveCell` unchanged.

Ranks always come from the ladder props (`rank1`/`rank2`) — never derived from dot order.

### 2.4 `DistStrip({ rank, teamCount, entries, domain, myRosterId, cellTestId })`

Replaces `RankLadder` (delete it). Layout, outer `<div className="flex items-center gap-2 sm:gap-3"
data-testid={cellTestId}>`:

1. **Rank** — the existing `ladder-rank` span, byte-identical classes (`rankTone(rank, teamCount)`), text
   `rank == null ? '—' : ordinal(rank)`.
2. **Plot** — `<div className="flex-1 min-w-0">` containing:
   - The strip: `<div data-testid="ladder-strip" className="relative h-[30px]">` with a 1px baseline
     (`absolute inset-x-0 bottom-0 h-px bg-dp-border-row`) and an inner `<div className="absolute inset-y-0
     inset-x-[5px]">` (insets by a dot radius so `x = 0` and `x = 1` dots are not clipped). Inside it:
     - Density: when `densityPath(entries.map(e => e.value), domain)` is non-null, `<svg data-testid="ladder-density"
       viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0
       h-6 w-full">` with one `<path d={…} className="fill-dp-border stroke-dp-border-raised"
       vectorEffect="non-scaling-stroke" strokeWidth="1" />`.
     - Dots: for each `d` of `layoutDots(entries, domain)`, a `<span>` with
       `style={{ left: `${d.x * 100}%`, bottom: `${1 + d.lane * 9}px` }}`, `role="img"`,
       `aria-label={`${d.teamName ?? '—'} · ${d.value.toFixed(1)}`}`, `data-roster-id={d.rosterId}`, and:
       - mine (`myRosterId != null && d.rosterId === myRosterId`): `data-testid="ladder-dot-mine"`, classes
         `absolute -translate-x-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-dp-card z-10 ${rungFill(rank, teamCount)}`
         (when `rank == null` use `bg-dp-text-strong`);
       - others: `data-testid="ladder-dot"`, `absolute -translate-x-1/2 w-2 h-2 rounded-full bg-dp-muted-2`.
       - `onMouseEnter={() => setHover(d)}`, `onMouseLeave={() => setHover(null)}`, `onClick={() => setHover(h =>
         h?.rosterId === d.rosterId ? null : d)}` (tap on touch).
     - Hover readout, when `hover` is set: `<span data-testid="ladder-tip" role="tooltip" className="absolute
       bottom-full mb-1 whitespace-nowrap pointer-events-none z-20 rounded border border-dp-border-raised
       bg-dp-card-quiet px-1.5 py-0.5 font-dp-mono text-[10.5px] text-dp-text" style={{ left: `${hover.x * 100}%`,
       transform: `translateX(-${hover.x * 100}%)` }}>` text `` `${hover.teamName ?? '—'} · ${hover.value.toFixed(1)}` ``
       (the translate keeps the readout inside the strip at both ends).
   - The axis line under the strip: `<div className="flex justify-between font-dp-mono text-[9.5px]
     text-dp-muted-2 h-3 mt-0.5">` holding `<span data-testid="ladder-axis-lo">{domain.lo}</span>`, the no-data
     note, `<span data-testid="ladder-axis-hi">{domain.hi}</span>`. When `domain` is `null`, the two axis spans
     render empty.
   - No-data note: `nullCount = entries.filter(e => e.value == null).length`; only when `nullCount > 0`,
     `<span data-testid="ladder-nodata">{nullCount} without data</span>` between the two axis spans (render an
     empty `<span />` placeholder otherwise so `justify-between` keeps lo/hi at the ends).
3. `const [hover, setHover] = useState(null)` inside `DistStrip` — view-local, one per strip. Import `useState`
   from `react`.

`rungFill`, `third`, `rankTone`, `ordinal`, `countWord` stay; `rungFill` now colours your dot.

### 2.5 Footer → one-line key

Replace the paragraph `:127–132` with exactly:

```jsx
<p data-testid="ladder-key" className="text-[11px] text-dp-muted leading-normal mt-1 pt-2.5 border-t border-dp-border-row">
  Dot = a team · highlighted = you · curve = spread · PPG over games played, higher to the right
</p>
```

No other prose. The MOVE explanation sentences are dropped (Anton's spec); `MOVE` column and `MoveCell` unchanged.

### 2.6 Header comment (`:1–10`)

Rewrite: renders `buildPositionLadders` output as a per-position distribution strip — every team's value as a dot
on a points axis shared by the row's two columns (`utils/ladderDistribution.js`), your dot and rank toned by
`rankTone`/`rungFill`; ranks come from the ladder props, never from dot order; `null` values draw no dot and are
counted in a `n without data` note. Keep the C5 sentence (own helpers, not `Portfolio.jsx`'s `rankClass`) and the
in-season paragraph, adding that column 1 reads `liveAll` in season, `lastAll` otherwise.

## 3. `src/components/portfolio/Portfolio.jsx`

At `:1263` add `myRosterId={myRosterId}` to the `<LeagueLadders …/>` props. Nothing else in this file.

## 4. Tests

### 4.1 New `src/utils/ladderDistribution.test.js`

Fixture `F12` (used here and in 4.2) — one row, entries in `sortByValueDesc` order, `rosterId` 1–12, `teamName`
`T${rosterId}`, **mine = rosterId 3**:

| rosterId | last | proj |
|---|---|---|
| 1 | 41.2 | 39.0 |
| 2 | 41.0 | 42.6 |
| 3 (mine) | 40.8 | 40.1 |
| 4 | 37.5 | 38.0 |
| 5 | 36.0 | 35.5 |
| 6 | 35.2 | 34.9 |
| 7 | 34.0 | 30.0 |
| 8 | 33.1 | 33.0 |
| 9 | 31.0 | 31.5 |
| 10 | 29.4 | 28.2 |
| 11 | 27.0 | 25.4 |
| 12 | `null` | 30.6 |

(Build `lastAll`/`projAll` sorted desc, nulls last, as `sortByValueDesc` would. `lastRank` = 3, `projRank` = 2.)

- `LD1 shared domain is whole-PPG over both columns`: `ladderDomain(lastAll, projAll)` equals `{ lo: 25, hi: 43 }`;
  `ladderDomain(lastAll)` equals `{ lo: 27, hi: 42 }`. Fails if the domain ignores a list or is not floored/ceiled.
- `LD2 dot x is by value`: `dotX(40.8, {lo:25,hi:43})` ≈ `15.8/18` (`toBeCloseTo(…, 6)`); `dotX(null, d)` and
  `dotX(30, null)` are `null`.
- `LD3 equal values widen the domain`: `ladderDomain([{value:30},{value:30}])` → `{ lo: 29, hi: 31 }`; all-null
  lists → `null`; `ladderDomain(undefined, [])` → `null`.
- `LD4 lanes separate close dots without moving them`: `layoutDots` on values `[40.0, 40.1, 40.1, 30.0]`, domain
  `{lo:30,hi:41}` → four items; the two `40.1` dots have identical `x` and different `lane`s; every item's `x`
  equals `dotX(value, domain)`; the `30.0` dot has `lane 0`; a `null` entry yields no item. Fails if lanes are
  folded into `x` or a close pair shares a lane.
- `LD5 density is finite on zero spread`: for each of `[30×12]` (domain `{lo:29,hi:31}`), `[30, 30, 31]`
  (`{lo:30,hi:31}`), `[35]` (`{lo:34,hi:36}`) and the 11 finite `F12` last values (`{lo:25,hi:43}`; rosterId 12 is `null`): result is a
  string starting `M0.00,24.00`, ending `L100.00,24.00 Z` (segments space-separated, as §1.4's template), containing neither `NaN` nor `Infinity`, with exactly 49 `L` segments (48 samples + the closing
  baseline segment). `densityPath([], d)` and `densityPath([30], null)` are `null`.
  **Red step:** delete the `0.06 · (hi − lo)` floor — the all-equal and single-value cases produce `NaN`.

### 4.2 `src/components/portfolio/LeagueLadders.test.jsx` — rework

Replace the `row()` helper's empty `lastAll`/`projAll` with `F12`'s (keep the override parameter). Changes:

- **Delete** the `rung count follows teamCount` describe, the `1ST ← LADDER → 12TH` assertion, the footer-sentence
  assertions (`:99–101`, `:109`, `:124`, `:160`). Everything else stays, updated where noted.
- `rank-tone boundaries` (keep the four cases): replace the `rung-mine` lookup with `projCell.querySelector(
  '[data-testid="ladder-dot-mine"]')` (render with `myRosterId={3}`) and keep the same class expectations
  (`bg-dp-up` / `bg-dp-text-strong` / `bg-dp-down`).
- `DL1 your dot sits at your value on the row's shared domain`: render `row('QB', 3, 2)` with `myRosterId={3}`.
  In `ladder-last`, `parseFloat(mine.style.left)` ≈ `100 · 15.8/18` (`toBeCloseTo(…, 2)`); in `ladder-proj` ≈
  `100 · 15.1/18`; both cells' `ladder-axis-lo`/`-hi` read `25`/`43`. **Fails if** the dot is placed by rank
  (rank 3 of 12 maps nowhere near 87.78%) or each column gets its own domain (last-only gives 92%).
  **Red step:** make `DistStrip` use `dotX(rank, …)`-style positioning, or call `ladderDomain(col1)` alone — red.
- `DL2 a team without data draws no dot`: in `ladder-last`, 11 dots in total (`ladder-dot` + `ladder-dot-mine`),
  none with `data-roster-id="12"`, and `ladder-nodata` reads `1 without data`; in `ladder-proj`, 12 dots and no
  `ladder-nodata`. **Fails if** a `null` is drawn (e.g. coerced to `0`/the left edge). **Red step:** map `null` to
  `0` before `layoutDots`.
- `DL3 rank label equals buildPositionLadders' rank`: build 12 `leagueLineups` (rosterId 1–12, `teamName`
  `T${id}`, `last`/`proj` each `{ total, byPosition: { QB, RB, WR, TE }, slots: [{ slot: 'QB' }, { slot:
  'SUPER_FLEX' }] }`) where QB `last` values are `41, 41` (rosterIds 1, 2), `40` (rosterId 4), **`40` (rosterId
  7 — mine)**, then distinct lower values for the rest; any finite values elsewhere. Call the real
  `buildPositionLadders(leagueLineups, 7)`, render with `myRosterId={7}`. In `ladder-row-QB`'s `ladder-last`,
  `ladder-rank` text equals `ordinal(qbLadder.lastRank)` **and** `'3rd'` (competition rank; dense ranking gives
  `2nd`, position in dot order gives `4th`); `ladder-dot-mine` has `data-roster-id="7"`. **Fails if** the label is
  recomputed from dots or by a different ranking rule.
- `DL4 hovering a dot names the team`: `fireEvent.mouseEnter` the `data-roster-id="1"` dot in `ladder-last` →
  `ladder-tip` text `T1 · 41.2`; `fireEvent.mouseLeave` → no `ladder-tip`. Fails if the hover shows no name or a
  different team's value.
- `DL5 the key is the only prose`: `ladder-key` text equals the §2.5 string exactly; `queryByText(/Each ladder
  has/)` and `queryByText(/LADDER/)` are null; `queryByText(/MOVE is/)` is null. Fails if the old footer or meta
  survives.
- `DL6 no myRosterId → no highlighted dot, ranks still shown`: render without `myRosterId`; zero
  `ladder-dot-mine`; `ladder-rank` texts still `3rd`/`2nd`.
- In-season test (`:151`): give `live` a `liveAll` (any 12 entries) and assert `ladder-last` has 12 dots; the
  "a ladder without live fields reads —" test additionally asserts `ladder-last` has zero dots (never last
  season's).
- Empty test (`:136`): unchanged (still no `LADDER`, no `MOVE`).

### 4.3 `src/components/portfolio/Portfolio.test.jsx`

In `11.` add: `ladders.querySelectorAll('[data-testid="ladder-dot-mine"]').length` is at least 1. Fails if
Portfolio stops passing `myRosterId`. **Before writing it**, confirm the `11.` fixture gives the user's roster at
least one finite ladder value; if it gives none, stop and report rather than editing the fixture.
**Red step:** remove the `myRosterId` prop at `:1263`.

## 5. Docs

- `docs/nav/components.md:20` — rewrite the `LeagueLadders.jsx` row: distribution strip per position, dots from
  `lastAll`/`liveAll` and `projAll` via `utils/ladderDistribution.js` on a domain shared by the row's two columns
  (whole-PPG floor/ceil, widened ±1 when all equal), your dot and rank toned by `rankTone`/`rungFill`
  (`third = Math.ceil(teamCount/3)`), ranks from the ladder props never from dot order, `null` values draw no dot
  and are counted in `n without data`, hover readout names team and value, one-line key; new `myRosterId` prop.
  Keep the C5 sentence, the MOVE sentence and the in-season sentence. Drop "rungs = `teamCount`" and "Geometry is
  rank-only".
- `docs/nav/utils.md` — add a `ladderDistribution.js` row after `lineup.js` (`:92`): `ladderDomain`, `dotX`,
  `layoutDots`, `densityPath` (one clause each, as §1), leaf, view-only, consumed by `portfolio/LeagueLadders.jsx`.
  In the `lineup.js` row, the "Rendered by" clause is unchanged.
- `docs/ui.md:119` — append one sentence: each ladder cell is a dot per team on a points-per-game axis shared by
  the row's two columns, with the user's dot highlighted, a density curve behind, and a hover readout.
- Mechanism wording only (CLAUDE.md → Self-maintenance; `docsAvailabilityClaims.test.js`).
- `CLAUDE.md`: no change (the directory table does not list utils individually). `docs/signal-registry.md`: no
  change (no signal).

## 6. Touch list

`src/utils/ladderDistribution.js` (new), `src/utils/ladderDistribution.test.js` (new),
`src/components/portfolio/LeagueLadders.jsx`, `src/components/portfolio/LeagueLadders.test.jsx`,
`src/components/portfolio/Portfolio.jsx` (one prop), `src/components/portfolio/Portfolio.test.jsx` (one assertion),
`docs/nav/components.md`, `docs/nav/utils.md`, `docs/ui.md`. Nothing else — in particular not `src/utils/lineup.js`.

Copied definitions: none (`rungFill`/`rankTone`/`ordinal` are reused in place). `PROVISIONAL` tags: none (all
real data). Data-repo backlog: none expected.

## 7. Done-definition notes

- Every test in §4 shown red with its named mutation (or, for tests without one, by reverting the line they guard),
  then reverted.
- `npm test`, `npm run lint` (0), `npm run build` (clean).
- **Visual:** run the app from `.claude/launch.json` (not a backgrounded `npm run dev`), open My Team, and
  report what you saw: five rows × two columns of strips, dot counts per strip, your dot highlighted with the rank
  beside it, the curve visible but fainter than the dots, hover readout names a team, the one-line key, no
  `NaN`/collapsed strip, and the phone width (375px) — whether dots overlap there. Stop the server when done.
  A screenshot is not sign-off.

## What Anton will check

- Each position shows twelve dots with his highlighted and his rank beside it.
- The QB row shows how close the top teams are.
- Hovering a dot names the team and its PPG.
- Only a one-line key under the block.

## Verification notes (Session 1, before Fix pass 1)

- Session 2 commit `1a373ad` (range `f357662..1a373ad`). implementation-reviewer (light): "No blocking issues found."
- Session 2's smoke measured the `ladder-strip` width in the running app: 1920px → 349px, 1440px → 146px,
  1280px → 66px, 1024px → 0px, 375px → 25px (axis labels run together). Cause: two strips side by side in a
  4-column grid, inside a card that shares its row with `WeakestSlots` (420px) from `lg` up. The plan's ~150px
  assumption held only at ≥1440px. Anton chose (2026-11-29): **full width + stacked strips**.

## Fix pass 1 — stacked strips, full-width block below 2xl

Goal: every `ladder-strip` is ≥ 150px wide at 375, 1024, 1280, 1440, 1536 and 1920px window widths. Change only
what is named here; `ladderDistribution.js`, `DistStrip`'s strip/dot/tooltip/axis internals, the key, MOVE logic
and every data choice (`col1`/`col2`/`domain`/ranks) stay as committed in `1a373ad`.

### FP1.1 `src/components/portfolio/Portfolio.jsx:1262`

`lg:grid-cols-[minmax(0,1fr)_420px]` → `2xl:grid-cols-[minmax(0,1fr)_420px]`. Nothing else on the line. Below
1536px the ladders card is full width and `WeakestSlots` sits under it (the existing `grid-cols-1` order).

### FP1.2 `src/components/portfolio/LeagueLadders.jsx` — row layout

- Replace `GRID` (`:47–48`) with
  `const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 sm:grid-cols-[96px_minmax(0,1fr)_96px] sm:gap-x-[22px]'`.
- **Column-header row** (`:146–151`): `className={`${ROW_GRID} font-dp-mono text-[9.5px] tracking-[0.08em]
  text-dp-muted-2 mt-3`}` with three children: `<span className="hidden sm:block"></span>`; a
  `<span className="col-span-2 sm:col-span-1">` holding the two existing season strings as two child spans,
  byte-identical text (`{inSeason ? … SO FAR : … SCORED}` then `{inSeason && rosReady ? 'ROS' : … PROJECTED}`),
  separated by `<span aria-hidden="true"> / </span>`; `<span className="hidden sm:block">MOVE</span>`.
- **Position row** (`:159–171`): `className={`${ROW_GRID} items-center py-3 border-t border-dp-border-row`}`;
  children in this DOM order:
  1. the existing label `<div>` (pos + `slotsLabel`), unchanged;
  2. `<div data-testid="ladder-stack" className="flex flex-col gap-1.5 col-span-2 order-last sm:col-span-1
     sm:order-none">` containing the two `DistStrip`s (`ladder-last` first, then `ladder-proj`), with new props
     `tag` (below);
  3. the existing `MoveCell`, wrapped in `<div className="justify-self-end sm:justify-self-start">`.
  On phones this puts label and MOVE on the first line and the two strips full width beneath; from `sm` up it is
  label | stacked strips | MOVE.
- **Line tags**: `DistStrip` takes a `tag` prop and renders, as its first child (before `ladder-rank`),
  `<span data-testid="ladder-tag" className="font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted-2
  w-[44px] sm:w-[52px] shrink-0">{tag}</span>`. Values: `ladder-last` → `inSeason ? 'SO FAR' : 'SCORED'`;
  `ladder-proj` → `inSeason && rosReady ? 'ROS' : 'PROJ'`. (The header row keeps the years; the tags say which
  line is which.)
- Header comment: add one sentence — each row stacks its two strips on the shared axis (so the same team's two
  dots line up vertically), label and MOVE beside them from `sm` up, above them on phones.

### FP1.3 Tests

- `LeagueLadders.test.jsx`, new `FP1a stacks the two lines in one container, tagged`: render `row('QB', 3, 2)`
  (out of season) → `ladder-row-QB` has exactly one `ladder-stack`; its children are `[ladder-last, ladder-proj]`
  in that order; its className contains `flex-col`; the tags read `SCORED` / `PROJ`. In season with `rosReady`
  (reuse the `:206` render) the tags read `SO FAR` / `ROS`; with `rosReady={false}`, `SO FAR` / `PROJ`.
  Fails if the strips go back side by side as separate grid cells, or a line carries the wrong tag.
  **Red step:** swap the two tag expressions.
- Existing tests that read the column headers (`:172–179`, `:206–221`) must still pass unchanged; if a
  `getByText`/`queryByText('ROS')` assertion now matches a tag, scope it to the header row (first child of
  `league-ladders` after the title line) rather than weakening it — report any such edit.
- `Portfolio.test.jsx`, in `11.` add: `screen.getByTestId('league-ladders').parentElement.className` contains
  `2xl:grid-cols-[minmax(0,1fr)_420px]` and does not contain `lg:grid-cols-`. Fails if the side-by-side breakpoint
  reverts to `lg`. **Red step:** restore `lg:`.

### FP1.4 Docs

- `docs/nav/components.md:20` (`LeagueLadders.jsx` row): each row stacks its two strips (tags `SCORED`/`SO FAR`
  over `PROJ`/`ROS`) on the shared axis; label and MOVE beside from `sm`, above on phones.
- `docs/nav/components.md:14` (`Portfolio.jsx` row): after "the League ladders + Weakest slots row", add
  "(side by side from `2xl`, stacked full width below)".
- `docs/ui.md:119` paragraph: amend the ladder sentence to say the two strips are stacked.

### FP1.5 Done-definition

Full done-definition (`npm test`, lint 0, build — the pre-existing chunk-size warning is accepted only if it also
appears on `f357662`). Visual: run from `.claude/launch.json`, open My Team, and report `ladder-strip` widths
(`getBoundingClientRect().width`) at 375, 1024, 1280, 1440, 1536 and 1920px — each must be ≥ 150px; report
whether `WeakestSlots` renders correctly at full width (1024–1440) and whether the axis labels stay legible at
375px. If any width is < 150px, stop and report — do not change other dimensions. Commit (don't push), then hand
back the SHA, files touched, deviations, and the red step seen for each new/changed test.

## Verification

Session 1, 2026-11-29.

- Commits: `1a373ad` (Session 2, the slice), `40baa74` (fix-applier, Fix pass 1). `dfc3c8c` between them is another
  session's unrelated task file.
- implementation-reviewer (light) on `f357662..1a373ad`: "No blocking issues found." Session 2's smoke then
  found the strips collapsing below 1440px (0px at 1024, 25px at 375); Anton chose full width + stacked strips →
  Fix pass 1.
- Fix-pass re-review (implementation-reviewer, light, once) on `dfc3c8c..40baa74`: "No blocking issues found."
- Strip widths after Fix pass 1 (fix-applier, running app): 375→211px, 1024→342, 1280→598, 1440→758,
  1536→416 (side by side with WeakestSlots), 1920→712; no horizontal scroll; WeakestSlots renders at full width.
- Checks re-run by Session 1 at `40baa74`: `npm test` 3851 passed · `npm run lint` 0 problems · `npm run build`
  succeeds with only Vite's chunk-size warning, which Session 2 saw on `f357662` too (pre-existing, accepted).
- Deviations: DL3 builds its expected `3rd` from `lastRank` (`ordinal` is not exported); null-rank coverage for
  the second column went with the deleted rung-count block (first column covered in season). Accepted.
- No `PROVISIONAL(` tags added; no cross-repo index entry touched; no data-repo backlog lines.

Signed off by Anton 2026-11-29
