# Pop-up Overview polish, slice 2: Performance chart rework and Usage ranks on the tier scale

Review depth: light — view-only presentation change in the pop-up Overview. It does not touch `projectedPPG`, the dynasty score, `factors`, scoring or rescoring, a `CR-NN` site, domain state, a hook, a dependency, the `playerRows` pipeline, a cache TTL or `projectionSnapshot.js`. `seriesItem` gains two fields read from the `rankDual` result it already receives; `performanceAxes` is a new pure helper in the same view-only module.

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. Base: `c51c817` (local, unpushed slice-2 outline commit; leave it, it goes up with this slice). This is a visual change: run the app from `.claude/launch.json` (done-definition step 6) and stop the server afterwards.

## Binding (Anton 2026-12-05, slice 2 brief)

One colour language for "how good versus his position": every ranking in the pop-up's Performance and Usage cards takes the shared tier scale (`dp/tierScale.js`, steps of the league-starter percentile scale). None stays sky blue (`dp-up`, which means "up / good vs market" elsewhere).

1. Y-axis with tick labels and faint gridlines, a 0 baseline and rounded ticks (replacing the tight `min − 1 … max + 1` scale).
2. Season total points as faint bars behind the PPG line, on a right-hand axis with its own tick labels. `seriesItem` adds `total` and `rankTotal`; the live item gets the same.
3. Both ranks under each season (total and per game), tier-coloured. No rank line.
4. Tier bands kept, labelled where they sit (`RB1`/`RB2`/`RB3`), coloured from the tier scale; chart-band classes go into `tierScale.js` and replace `BAND_FILL`.
5. A per-season hover (`<title>`) with games, total points, PPG and both ranks.
6. By-week strip: remove `perf-strip-caption`; one tier legend, moved to the Performance card head.
7. Usage card: position ranks onto the tier scale like the fact strip's rank text; decide the sparkline's top-12 shading.
8. Height may grow; check `dpwide` and `2xl`.
9. Tests as listed below.

## Out of scope

- Every other `dp-up` use in the pop-up: the rank rail's own-row highlight (`PlayerDetailModal.jsx:705,709`, an identity marker, not a ranking), the Model-tab component bars (`:952`), similarity bars (`:1011`), `PlayerDetailTabs.jsx:140` (best value in a compare column), `AvailabilityRoleSection.jsx`, `SeriesBars.jsx`, `TrendCell.jsx`, `cells.jsx`. Listed for Anton as an open item, not changed here.
- `stripResult`'s `top12` count (`overviewPerformance.js:62`). It is no longer rendered once the caption goes, but `overviewPerformance.test.js:133` asserts it. Leave both.
- `usageEfficiency.js` (`poolBand`, ranks, directions), `OverviewEnvironment.jsx`, `FactStrip.jsx`, `percentileColour.js`, `index.css`.
- The light theme (dark is the only live theme, slice 1 DC2).

## Facts checked at planning time (live source at `c51c817`)

- **`src/components/dp/OverviewPerformance.jsx`**
  - `:9-12` `PLOT = { left: 16, right: 540, top: 12, bottom: 176 }`, `SEG_HALF = 24`, `LABEL_X = 548`, `BAND_FILL = ['fill-dp-up/15', 'fill-dp-up/10', 'fill-dp-up/5']`.
  - `:14-21` `CardHead({ title, caption })`.
  - `:39-116` `SeasonChart`: tight scale `:40-46`; `shapes(i)` `:51-56`; `bands = [[null, 12], [12, 24], [24, 36]]` and `bound` `:57-58`; column groups with band polygons (`BAND_FILL[bi]`) and dashed tier lines (`stroke-dp-border`) `:65-86`; right-edge tier labels `${position}${i + 1} tier` at `LABEL_X` `:87-92`; PPG polyline `:93-95`; per column the point (`perf-pt-<key>`), season label `y=196`, FP/G `y=214` (with a `PROVISIONAL(no-data)` tag `:102`) and per-game rank `perf-rank-<key>` `y=230`, class `fill-dp-up-text`, text `${position}${rankPpg}/g`, only when `rankPpg != null` `:96-112`. `viewBox="0 0 640 236"`, `className="w-full min-w-[600px]"` inside `overflow-x-auto dpwide:max-w-[760px]`.
  - `:150-185` `WeeklyStripBlock`: head `:164-177` holds the title, `perf-strip-caption` (`:166-168`) and the legend (`:169-176`, `TIER_BANDS` → `TIER_BAR`/`TIER_LABEL`).
  - `:187-203` `OverviewPerformance`: `CardHead title="Performance" caption={`points per game against the ${position} tiers of each season`}`; at `2xl` a `2fr_1fr` grid puts the chart beside the strip.
- **`src/utils/overviewPerformance.js`**
  - `:24-34` `seriesItem` returns `{ key, season, label, fpg, games, rankPpg, tiers }`; `fpg` carries a `PROVISIONAL(no-data)` tag (`:28`). `line` is `lines?.[playerId]`; `ranks` is a `rankDual` Map whose entries have `posRank` (total) and `posRankPpg`.
  - `:36-47` `buildPerformanceSeries`: the live item is `seriesItem({ key: 'live', ...live, … })`, and `live.lines`/`live.ranks` are the modal's `liveLines`/`liveRanks` (`PlayerDetailModal.jsx:316-323`). So the live item gets `total`/`rankTotal` from the same code path with no modal change.
  - `:49-52` `finishBand`.
  - Both line sources hold finite points only: `seasonLinesFromCareer` (`weeklyRanks.js:82-88`) skips non-finite `fantasyPoints`; `rankDual` skips non-finite lines.
- **`src/components/dp/OverviewUsage.jsx`**
  - `:51-58` the top-12 range polygon (`usage-mini-<id>-band`), class `fill-dp-up/15`.
  - `:90-97` the rank span: `font-dp-mono ${RANK_TEXT} ${row.direction === 'neutral' ? 'text-dp-muted' : 'text-dp-up-text'}`, text `${position}${latest.rank}`. Ranks are oriented so 1 is best for both `up` and `down` rows (`usageEfficiency.js:244-260`).
  - `:125` caption: `by season · shaded = range of the top-12 ${position}s · dashed = ${position} median`.
- **`src/components/dp/tierScale.js`**: `TIER_BANDS`, `TIER_LABEL`, `TIER_BAR` (`bg-dp-scale-5/-4/-2`), `TIER_TEXT` (`text-dp-scale-5/-4`, `text-dp-muted`). `tierScale.test.js` T-F1–T-F3 use `cssToken`, `GROUNDS` (`dp-card`, `dp-card-quiet`, `dp-row-self`) from `src/__tests__/watermarkContrast.js` and `hexToRgb`/`relativeLuminance`/`contrastRatio` from `utils/percentileColour.js`.
- **`src/components/dp/rankPairText.js`**: `rankPairText(prefix, rank, rankPpg)` → `QB3 · QB1/g`, `QB3 · —/g`.
- **Tokens** (`src/index.css`): `dp-card #0e1014`, `dp-border #1e222a`, `dp-border-raised #2a2e37`, `dp-text #eceef2`, `dp-muted #858b95`, `dp-scale-2 #22708A`, `dp-scale-4 #5FD06A`, `dp-scale-5 #C2F59A`.
- **Type floor**: `src/__tests__/popupTypeFloor.test.js` scans `OverviewPerformance.jsx` and `OverviewUsage.jsx`: no sub-12px class and no SVG `fontSize` under 13.
- **Axis seasons**: `PlayerDetailModal.jsx:289-292` `careerHistory.slice(-5)`, plus at most one live item, so the chart has at most 6 columns.
- **Tests that assert today's behaviour**
  - `PlayerDetailModal.overview.test.jsx:121` (test 8) asserts `perf-strip-caption` text `'3 of 3 games as a top-12 WR'`.
  - `PlayerDetailModal.overview.test.jsx:185-186` (test 10) asserts `usage-mini-aDOT-rank` `not.toHaveClass('text-dp-up-text')` and `usage-mini-snapShare-rank` `toHaveClass('text-dp-up-text')`.
  - `:93`, `:101` assert `perf-rank-s2025`/`perf-rank-live` text `'WR2/g'`; this slice keeps that testid and text.
  - `overviewPerformance.test.js:75-80` renders the chart and asserts `perf-fpg-s2025` `—` and `perf-pt-*`; unaffected.
  - No test asserts the old y-scale or `BAND_FILL`.
- **Provisional count**: `grep -rn "PROVISIONAL(" src/ | wc -l` = 69.

## Design decisions (fixed)

- **DC1 `seriesItem` gains `total` and `rankTotal`** (`overviewPerformance.js`):
  ```js
  total: Number.isFinite(line?.points) ? line.points : null,
  rankTotal: ranks?.get(playerId)?.posRank ?? null,
  ```
  Place them after `games`. Edit the existing tag on `:28` to read `// PROVISIONAL(no-data): FP/G and total gap — no finite season points …` (rest unchanged). It covers both fields; no new tag. Update the `buildPerformanceSeries` comment if it lists fields (it does not today).

- **DC2 Axes: a new pure helper in `overviewPerformance.js`**, exported, below `buildPerformanceSeries`:
  ```js
  const PPG_STEPS = [1, 2, 5, 10]
  const TOTAL_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
  export const PPG_INTERVALS = 4

  // The smallest step from `steps` × a power of ten that is ≥ raw; 1 when raw is not positive.
  export function niceStep(raw, steps = PPG_STEPS) {
    if (!(raw > 0)) return 1
    const mag = 10 ** Math.floor(Math.log10(raw))
    return steps.find(s => s * mag >= raw - 1e-9) * mag
  }

  const ticksOf = (step, n) => Array.from({ length: n + 1 }, (_, i) => Number((i * step).toFixed(6)))

  // The season chart's two axes, both from 0. Left: points per game over the player's values and every
  // tier cutoff, 10% headroom, 1/2/5 steps. Right: season total points on the same number of intervals,
  // so its ticks sit on the left axis's gridlines (finer steps keep the bars from looking short).
  // → { ppg: { top, ticks }, total: { top, ticks } | null }, or null with no finite PPG value.
  export function performanceAxes(series) {
    const ppgValues = series.flatMap(s => [s.fpg, ...TIER_RANKS.map(k => s.tiers[k])]).filter(Number.isFinite)
    if (ppgValues.length === 0) return null
    const ppgMax = Math.max(...ppgValues) * 1.1
    const step = niceStep(ppgMax / PPG_INTERVALS)
    const n = Math.max(1, Math.ceil(ppgMax / step - 1e-9))
    const totals = series.map(s => s.total).filter(v => Number.isFinite(v) && v > 0)
    const totalStep = totals.length ? niceStep(Math.max(...totals) / n, TOTAL_STEPS) : null
    return {
      ppg: { top: n * step, ticks: ticksOf(step, n) },
      total: totalStep == null ? null : { top: n * totalStep, ticks: ticksOf(totalStep, n) },
    }
  }
  ```
  - **Why 0 and no floor.** The domain always includes the season's tier cutoffs (`tiers[12]` is roughly 8–18 PPG at every position), so even a 3-PPG player is drawn against readable tier bands and the 0 baseline never flattens the chart into its bottom strip. A floor above 0 would bring back the exaggeration Anton asked to remove.
  - A value below 0 (a season with negative points, which no skill position produces in practice) is drawn on the baseline: `y` clamps with `Math.max(0, v)`. Its labels and hover print the real value. No domain extension below 0.
  - Worked example (used by tests): max PPG 16.5, max total 264 → PPG ticks `[0, 5, 10, 15, 20]`, total ticks `[0, 80, 160, 240, 320]`.

- **DC3 Tier-scale additions** (`tierScale.js`). Append:
  ```js
  // SVG forms for the season chart and the Usage minis. TIER_FILL: the chart's tier bands (top 12, 13–24,
  // 25–36) behind the PPG line — the bar's stop at low alpha. TIER_INK: SVG text in TIER_TEXT's colours.
  // CHART_TOTAL_BAR: the neutral total-points bar. Rules in tierScale.test.js (T-F4–T-F6).
  export const TIER_FILL = { top12: 'fill-dp-scale-5/15', top24: 'fill-dp-scale-4/12', rest: 'fill-dp-scale-2/15' }
  export const TIER_INK = { top12: 'fill-dp-scale-5', top24: 'fill-dp-scale-4', rest: 'fill-dp-muted' }
  export const CHART_TOTAL_BAR = 'fill-dp-text/10'
  ```
  In the header comment change "Used by dp/FactStrip.jsx (track fill, rank text) and dp/OverviewPerformance.jsx (by-week bars, legend)" to "Used by dp/FactStrip.jsx (track fill, rank text), dp/OverviewPerformance.jsx (by-week bars, legend, chart bands, chart rank labels) and dp/OverviewUsage.jsx (rank text, top-12 shading)".
  - **The fill rule.** Bands are translucent fills behind a line, not bars on a track, so 3:1 on the track does not apply. Instead, composited over `dp-card`: (a) each band uses its tier bar's stop; (b) the three composites get strictly darker top12 → top24 → rest, so they read as ordered steps; (c) each composite is at least 1.1:1 against bare `dp-card`, so it is visible; (d) the PPG line colour `dp-text` is at least 4.5:1 on each composite; (e) the band's inline label colour `TIER_INK[b]` is at least 4.5:1 on its own composite. Planning-time values: composites vs card 1.44 / 1.22 / 1.13; labels 10.60 / 7.95 / 4.93; line ≥ 11.39.
  - **The bar rule.** `CHART_TOTAL_BAR` composited over `dp-card` and over each band composite is at least 1.2:1 against that ground (values 1.26, 1.33, 1.32, 1.31), and `dp-text` is at least 4.5:1 on the bar over the brightest band (8.55), so the line stays in front.
  - Bars are neutral (not tier-coloured): the rank colour already says the tier, and a second coloured mark per column would compete with the bands.

- **DC4 Season chart rework** (`OverviewPerformance.jsx`). Imports: add `performanceAxes`, `finishBand` from `../../utils/overviewPerformance`, `TIER_FILL`, `TIER_INK`, `CHART_TOTAL_BAR` from `./tierScale`, `rankPairText` from `./rankPairText`. Delete `LABEL_X` and `BAND_FILL`. Constants:
  ```js
  const PLOT = { left: 40, right: 588, top: 12, bottom: 216 }
  const VIEW_H = 298
  const ROW_Y = { label: 236, fpg: 254, rank: 272, rankPpg: 290 }
  const SEG_HALF = 24
  const BAR_HALF = 12
  const BAND_LABEL_MIN = 16 // a band shorter than this at the first column gets no inline label
  ```
  `SeasonChart({ position, series })`:
  - `const axes = performanceAxes(series)`; `if (axes == null) return noHistory()`.
  - `h = PLOT.bottom - PLOT.top`; `y = v => PLOT.bottom - (Math.max(0, v) / axes.ppg.top) * h`; `yTotal` the same over `axes.total.top`; `colW = (PLOT.right - PLOT.left) / series.length`; `x = i => PLOT.left + (i + 0.5) * colW`.
  - `shapes(i)`: unchanged, except the first column's flat segment starts at `PLOT.left` and the last column's ends at `PLOT.right` (`x1: i === 0 ? PLOT.left : x(i) - SEG_HALF`, `x2: i === series.length - 1 ? PLOT.right : x(i) + SEG_HALF`). The bands then span the plot edge to edge, which gives the inline labels a place to sit.
  - Band polygons: `className={TIER_FILL[TIER_BANDS[bi]]}`. Everything else in the column groups (`perf-col-<key>`, `data-t12/24/36`, dashed tier lines) stays.
  - **Band labels (brief step 4: three labelled bands, not the one-band simplification).** For each band `[upper, lower]` at index `bi`, read the first column: `top = bound(series[0].tiers, upper)`, `bottom = bound(series[0].tiers, lower)`. If either is null or `bottom - top < BAND_LABEL_MIN`, no label. Otherwise `<text data-testid={`perf-band-label-${TIER_BANDS[bi]}`} x={PLOT.left + 4} y={(top + bottom) / 2 + 4.5} fontSize="13" className={`font-dp-mono ${TIER_INK[TIER_BANDS[bi]]}`}>{`${position}${bi + 1}`}</text>`. Delete the right-edge `… tier` labels.
    - Why three bands: they are the tier language the strip and fact strip use, and at the left edge they never meet a point or bar. With at most 6 columns, `x(0) - BAR_HALF ≥ PLOT.left + 33`, and a 3-character label at 13px ends near `PLOT.left + 28`. At a 0 baseline a 2-PPG tier gap is about 20 units tall at typical domains, so labels fit; the 16-unit rule drops a label only where its band is too thin to hold it, and the legend and hover still carry the meaning.
  - Gridlines, after the column groups: for each `t` of `axes.ppg.ticks`, `<line data-testid={`perf-grid-${t}`} x1={PLOT.left} x2={PLOT.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-dp-border-raised' : 'stroke-dp-border'} />`.
  - Left tick labels: `<text data-testid={`perf-ytick-${t}`} x={PLOT.left - 6} y={y(t) + 4.5} textAnchor="end" fontSize="13" className="font-dp-mono fill-dp-muted">{t}</text>`.
  - Right tick labels when `axes.total` is set, at the same index positions: for `(t, j)` of `axes.total.ticks`, `<text data-testid={`perf-ttick-${t}`} x={PLOT.right + 6} y={y(axes.ppg.ticks[j]) + 4.5} textAnchor="start" fontSize="13" className="font-dp-mono fill-dp-muted">{t}</text>`.
  - Bars, after the gridlines and before the band labels and the line: for each column with `axes.total` set and `Number.isFinite(s.total) && s.total > 0`, `<rect data-testid={`perf-bar-${s.key}`} data-total={s.total.toFixed(1)} x={x(i) - BAR_HALF} width={2 * BAR_HALF} y={yTotal(s.total)} height={PLOT.bottom - yTotal(s.total)} className={CHART_TOTAL_BAR} />`. A column with no total draws no bar (never a 0-height stand-in).
  - PPG polyline: unchanged apart from `data-testid="perf-line"` on each run's `<polyline>`.
  - Per column (after the line): the point, season label and FP/G as today at `ROW_Y.label`/`ROW_Y.fpg` (the tag on `:102` stays). Then:
    - total rank, when `s.rankTotal != null`: `<text data-testid={`perf-rank-total-${s.key}`} x={x(i)} y={ROW_Y.rank} textAnchor="middle" fontSize="13" className={`font-dp-mono ${TIER_INK[finishBand(s.rankTotal)]}`}>{`${position}${s.rankTotal}`}</text>`;
    - per-game rank, when `s.rankPpg != null`: the existing `perf-rank-<key>` element, moved to `y={ROW_Y.rankPpg}`, class `` `font-dp-mono ${TIER_INK[finishBand(s.rankPpg)]}` ``, same text `${position}${s.rankPpg}/g`.
    - **Why two rows, not `RB5 · RB7/g` on one line (brief step 3).** `RankPair`'s one-line format needs up to 13 mono characters (`RB12 · RB14/g`, about 101 units at 13px) and a column is about 91 units wide at 6 columns, so neighbours would collide. Stacked, each rank keeps its own tier colour, the `/g` suffix still tells them apart, and the hover shows the exact `RankPair` text (`rankPairText`).
  - Hover, drawn last so it sits on top: per column `<rect data-testid={`perf-hit-${s.key}`} x={x(i) - colW / 2} y={0} width={colW} height={VIEW_H} fill="transparent"><title>{seasonTitle(position, s)}</title></rect>`, with a module-level helper:
    ```js
    // The season column's hover: `2025 · 16 games · 264.3 pts · 16.5 per game · RB5 · RB7/g`.
    function seasonTitle(position, s) {
      if (!Number.isFinite(s.fpg)) return `${s.label} · no scored games`
      const parts = [s.label, `${s.games} game${s.games === 1 ? '' : 's'}`]
      if (Number.isFinite(s.total)) parts.push(`${s.total.toFixed(1)} pts`)
      parts.push(`${s.fpg.toFixed(1)} per game`)
      if (s.rankTotal != null) parts.push(rankPairText(position, s.rankTotal, s.rankPpg))
      return parts.join(' · ')
    }
    ```
  - `<svg data-testid="perf-chart" viewBox={`0 0 640 ${VIEW_H}`} className="w-full min-w-[600px]">`; the wrapper `div` is unchanged.
  - Draw order, top of the SVG to the bottom: column groups (bands, dashed tier lines) → gridlines → tick labels → bars → band labels → PPG line → points and row texts → hit rects. The line and points stay in front of the bars.

- **DC5 Card head, legend and caption** (`OverviewPerformance.jsx`).
  - `CardHead({ title, caption, legend })`: after the caption span, render `legend` when given.
  - New component in the file:
    ```jsx
    function TierLegend() {
      return (
        <span data-testid="perf-legend" className="ml-auto flex items-center gap-3 text-xs text-dp-muted">
          {TIER_BANDS.map(b => (
            <span key={b} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`inline-block h-2 w-3 rounded-sm ${TIER_BAR[b]}`} />
              {TIER_LABEL[b]}
            </span>
          ))}
        </span>
      )
    }
    ```
  - `OverviewPerformance`'s `CardHead` gets `legend={<TierLegend />}` and caption `` `points per game (line, left axis) and season total (bars, right axis) against each season's ${position} tiers` ``.
  - `WeeklyStripBlock`'s head keeps only the `{stripLabel} by week` title: delete the `perf-strip-caption` span and the legend span. The legend appears once per card. Its `25+` swatch also stands for the chart's third band (25–36): same colour, and the band's own `RB3` label names it.

- **DC6 Usage card** (`OverviewUsage.jsx`).
  - Import `TIER_FILL`, `TIER_TEXT` from `./tierScale` and `finishBand` from `../../utils/overviewPerformance`.
  - Rank span class: `` `font-dp-mono ${RANK_TEXT} ${row.direction === 'neutral' ? 'text-dp-muted' : TIER_TEXT[finishBand(latest.rank)]}` ``. Same test ids, `title` and text.
  - **Shading decision: it follows.** The shaded polygon is the range from the best to the 12th-best value at the position, which is the top-12 tier zone itself. It takes `TIER_FILL.top12` (`fill-dp-scale-5/15`), the same colour as the chart's top band. Leaving it sky blue would keep `dp-up` in a ranking context. The DC3 fill rule covers it: `dp-text` (the mini's line) is 11.39:1 on that composite. The median dashed line and the caption stay as they are.

## Files

- **Edited**:
  - `src/utils/overviewPerformance.js` (DC1, DC2)
  - `src/components/dp/tierScale.js` (DC3)
  - `src/components/dp/OverviewPerformance.jsx` (DC4, DC5)
  - `src/components/dp/OverviewUsage.jsx` (DC6)
  - `src/utils/overviewPerformance.test.js` (tests 1–7)
  - `src/components/dp/tierScale.test.js` (tests 8–10)
  - `src/components/dp/PlayerDetailModal.overview.test.jsx` (tests 11–12)
  - the docs below
- No new files.

## Provisional tags

None added or removed. DC1 edits the wording of the `seriesItem` tag so it names the total too. The hand-back pastes `grep -rn "PROVISIONAL(" src/ | wc -l` before and after: 69 and 69.

## Copied definitions

- `TIER_INK` repeats `TIER_TEXT`'s colour tokens in the SVG `fill-` form (React cannot use a `text-` class for SVG text fill). Test 9 pins every `TIER_INK[b]` token to `TIER_TEXT[b]`'s; the original is `TIER_TEXT`.
- `TIER_FILL`'s stops repeat `TIER_BAR`'s; test 8 (a) pins each to the bar's stop; the original is `TIER_BAR`.
- No cross-repo copy.

## Tests

All new tests in `overviewPerformance.test.js` go in a new `describe('slice 2: totals, axes and chart marks', …)`. Tests 3–7 render `OverviewPerformance` with `position: 'RB'`, `strip: null` and this hand series (props only, no loaders):
```js
const tiers = { 12: 14, 24: 11, 36: 9 }
const item = (season, fpg, games, rankTotal, rankPpg, t = tiers) => ({
  key: `s${season}`, season, label: String(season), fpg, games,
  total: fpg == null ? null : fpg * games, rankTotal, rankPpg, tiers: t,
})
const hand = [item(2023, 16.5, 16, 5, 7), item(2024, 12, 16, 18, 20), item(2025, 8, 10, 30, 40), item(2026, null, null, null, null)]
```
(totals 264, 192, 80, null; DC2's worked example.)

1. **"a season carries its total points and total rank; so does the live item"**
   - Use the existing `season rank and gap (2)` fixture (`careerStats` 2023–2025, `p`/`q`). Assert for `p`: 2023 `total` 150 and `rankTotal` 2; 2024 `total` 60 and `rankTotal` 2; 2025 (non-finite points) `total` null and `rankTotal` null. Assert `rankTotal` equals `rankDual(seasonLinesFromCareer(careerStats[2023]), playersMap).get('p').posRank`.
   - Call `buildPerformanceSeries` again with `live: { season: 2026, label: "'26 so far", lines: { p: { points: 42, games: 3 }, q: { points: 30, games: 3 } }, ranks: rankDual(<those lines>, playersMap) }`; assert the `live` item has `total` 42 and `rankTotal` 1.
   - Catches: a total derived from PPG (or anything but the line's points), or a total rank read from the per-game rank.
   - Red: set `total: line ? (line.points / line.games) * 17 : null` (2023 becomes 255).
2. **"axes start at 0 with rounded ticks"** (unit, `performanceAxes`)
   - `performanceAxes(hand)` equals `{ ppg: { top: 20, ticks: [0, 5, 10, 15, 20] }, total: { top: 320, ticks: [0, 80, 160, 240, 320] } }`.
   - Low scorer: `performanceAxes([item(2025, 3, 15, 50, 55, { 12: 9.5, 24: 7, 36: 5.5 })])` has `ppg.ticks[0] === 0`, `ppg.top >= 9.5`, and every tick a multiple of the step (`ticks` equal `[0, 5, 10, 15]`).
   - With every `total` null, `total` is null; with no finite PPG value, the result is null.
   - Catches: the tight auto-scale returning (ticks starting above 0), or unrounded ticks.
   - Red: in `performanceAxes`, start the ticks at `Math.floor(Math.min(...ppgValues) / step) * step` instead of 0 (the hand series starts at 5).
3. **"the rendered axis has a 0 tick, gridlines and right-axis labels"**
   - For each `t` of `[0, 5, 10, 15, 20]`: `perf-ytick-<t>` text is `String(t)` and `perf-grid-<t>` exists. For each of `[0, 80, 160, 240, 320]`: `perf-ttick-<t>` exists. `perf-ytick-25` is absent.
   - Catches: the chart not using `performanceAxes` (a tight or hand-rolled scale).
   - Red: the same mutation as test 2 (`perf-ytick-0` disappears).
4. **"total points are bars behind the line"**
   - `perf-bar-s2023` has `data-total` `'264.0'` and `height` close to `(264 / 320) * 204` (`toBeCloseTo(…, 1)`). `perf-bar-s2026` is absent.
   - For every bar and every `perf-line` polyline and `perf-pt-*` point: `bar.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING` is truthy (the line and points come later, so they paint in front).
   - Catches: bars drawn over the line, bars scaled on the PPG axis, or a 0-height stand-in for a missing total.
   - Red: move the bar block after the point/row-text block.
5. **"rank labels and bands take the tier scale, never dp-up"**
   - Rank texts: `perf-rank-total-s2023` `'RB5'` has class `TIER_INK.top12`, `perf-rank-s2023` `'RB7/g'` `TIER_INK.top12`; `s2024` `RB18` / `RB20/g` both `TIER_INK.top24`; `s2025` `RB30` / `RB40/g` both `TIER_INK.rest`. Neither exists for `s2026`.
   - Bands: the polygons inside `perf-col-s2026` (the last column: flat segment only, no join, so three polygons) carry exactly the classes `Object.values(TIER_FILL)` (one each). Every other column also draws a join segment, so it holds six. `perf-band-label-top12` / `-top24` / `-rest` read `RB1` / `RB2` / `RB3` with classes `TIER_INK.top12` / `.top24` / `.rest`.
   - `screen.getByTestId('perf-chart').querySelectorAll('[class*="dp-up"]')` has length 0.
   - Catches: any chart rank or band left sky blue, or one colour for every tier.
   - Red: set the `perf-rank-total` class back to `font-dp-mono fill-dp-up-text`.
   - (Use `getAttribute('class')` or `toHaveClass`; SVG `className` is an object in jsdom.)
6. **"a band too thin at the first column gets no inline label"**
   - Render with `[item(2024, 16.5, 16, 5, 7, { 12: 14, 24: 13.5, 36: 9 }), item(2025, 12, 16, 18, 20)]`. The top24 band is 0.5 PPG (about 5 units) at the first column.
   - Asserts `perf-band-label-top12` and `perf-band-label-rest` exist and `perf-band-label-top24` does not.
   - Catches: labels drawn over each other in a thin band.
   - Red: delete the `bottom - top < BAND_LABEL_MIN` condition.
7. **"each season column's hover names games, total, PPG and both ranks"**
   - `perf-hit-s2023`'s `<title>` text is `'2023 · 16 games · 264.0 pts · 16.5 per game · RB5 · RB7/g'`; `perf-hit-s2026`'s is `'2026 · no scored games'`.
   - Catches: a hover missing the total or a rank.
   - Red: drop the `pts` part from `seasonTitle`.
8. **`tierScale.test.js` "T-F4: chart band fills follow the bars and stay behind the line"**
   - Parse each `TIER_FILL[b]` with `/^fill-(dp-scale-(\d))\/(\d+)$/`; composite the token over `dp-card` at alpha `n / 100` (a local `composite(fgHex, bgHex, a)` returning channel-wise `fg * a + bg * (1 - a)`, fed to `relativeLuminance`).
   - Asserts DC3's fill rule (a)–(e): stop index equals `TIER_BAR[b]`'s; composite luminance strictly descends `top12 > top24 > rest`; each composite ≥ 1.1:1 against `dp-card`; `dp-text` ≥ 4.5:1 on each; `TIER_INK[b]`'s token ≥ 4.5:1 on composite `b`.
   - Catches: a band that leaves the shared scale, bands out of order or invisible, or a band label unreadable on its band.
   - Red: set `TIER_FILL.top24` to `'fill-dp-scale-4/5'` (luminance 0.0092, below the rest band's 0.0121).
9. **`tierScale.test.js` "T-F5: TIER_INK is TIER_TEXT's colour in SVG form"**
   - For each band, `TIER_INK[b].replace(/^fill-/, '')` equals `TIER_TEXT[b].replace(/^text-/, '')`. With T-F3 this also proves the chart rank labels clear 4.5:1 on the card grounds.
   - Catches: chart ranks drifting from the fact strip's rank colours (the copied-definition guard).
   - Red: set `TIER_INK.top24` to `'fill-dp-up-text'`.
10. **`tierScale.test.js` "T-F6: the total bar is faint but visible and keeps the line in front"**
    - Parse `CHART_TOTAL_BAR` with `/^fill-(dp-[a-z0-9-]+)\/(\d+)$/`. Composite it over `dp-card` and over each `TIER_FILL` composite; each result ≥ 1.2:1 against its ground. `dp-text` ≥ 4.5:1 on the bar composited over the `top12` band composite.
    - Catches: an invisible bar, or a bar strong enough to bury the line.
    - Red: set `CHART_TOTAL_BAR` to `'fill-dp-text/4'` (1.08 on the card).
11. **`PlayerDetailModal.overview.test.jsx` test 8 (update)**
    - Replace `:121` with: `perf-strip-caption` is absent (`queryByTestId` null); `getAllByTestId('perf-legend')` has length 1; for each band in `TIER_BANDS`, the legend contains an element with class `TIER_BAR[band]` and its text contains `TIER_LABEL[band]`.
    - Import `TIER_BANDS`, `TIER_LABEL` beside `TIER_BAR`.
    - Catches: the caption coming back or the legend duplicated.
    - Red: restore the `perf-strip-caption` span.
12. **`PlayerDetailModal.overview.test.jsx` test 10 (update)**
    - Replace `:185-186` with:
      ```js
      expect(screen.getByTestId('usage-mini-aDOT-rank')).toHaveClass('text-dp-muted')
      const snap = screen.getByTestId('usage-mini-snapShare-rank')
      expect(snap).toHaveClass(TIER_TEXT[finishBand(Number(snap.textContent.replace(/^\D+/, '')))])
      expect(screen.getByTestId('overview-usage').querySelectorAll('[class*="dp-up"]')).toHaveLength(0)
      ```
    - Import `TIER_TEXT` from `./tierScale` and `finishBand` from `../../utils/overviewPerformance`.
    - Catches: a Usage rank or the top-12 shading left sky blue.
    - Red: set the rank class back to `'text-dp-up-text'` (fails the second and third lines); separately, set the band polygon back to `fill-dp-up/15` (fails the third).

No other existing test needs editing; if one fails, stop and report rather than bending it.

## Docs (same change)

- `docs/ui.md:319` (Performance):
  - Replace "points per game per season as a line over that season's position tiers" with "points per game per season as a line over that season's position tiers, with season total points as faint bars behind it. The left axis (points per game) and right axis (total points) both start at 0 with rounded ticks and share gridlines".
  - Replace "Under each column the season, points per game and the per-game rank (`WR7/g`, none under the floor)." with "The bands are labelled at the left edge (`WR1`/`WR2`/`WR3`; a band too thin to hold its label goes unlabelled). Under each column the season, points per game, the total-points rank (`WR5`) and the per-game rank (`WR7/g`, none under the floor), each coloured by its tier. Hovering a column shows games, total points, points per game and both ranks."
  - Replace ", with a caption counting top-12 games." with ". One tier legend (top 12 / 13–24 / 25+) sits in the card head; the chart bands, rank labels and week bars all use it (`dp/tierScale.js`)."
- `docs/ui.md:320` (Usage): replace "average depth has a median but no band and no rank colour." with "each rank takes its tier colour (top 12 / 13–24 / 25+, `dp/tierScale.js`) and the shading the top-12 tier colour; average depth has a median but no band and a neutral rank."
- `docs/nav/components.md:52`: test ids become `perf-col-/pt-/label-/fpg-/rank-/rank-total-/bar-/hit-<key>`, `perf-grid-/ytick-/ttick-<t>`, `perf-band-label-<band>`, `perf-line`, `perf-legend`; remove `perf-strip-caption`; add "axes from `performanceAxes`; colours from `dp/tierScale.js`".
- `docs/nav/components.md:53`: add "ranks and the top-12 shading take `dp/tierScale.js` colours".
- `docs/nav/components.md:59` (`dp/tierScale.js`): list `TIER_FILL`, `TIER_INK`, `CHART_TOTAL_BAR`; readers: FactStrip, OverviewPerformance (strip, legend, chart) and OverviewUsage.
- `docs/nav/utils.md:69`: `buildPerformanceSeries` items carry `total`/`rankTotal`; add `niceStep`, `PPG_INTERVALS`, `performanceAxes(series)` (0-based PPG and total axes on shared intervals).
- No `CLAUDE.md`, signal-registry or cross-repo-registry change.

## Done-definition notes

- Show each of tests 1–12 red with its named mutation, then revert.
- `npm test`, `npm run lint` (0 problems) and `npm run build` must be clean (the chunk-size warning at base is pre-existing).
- `popupTypeFloor.test.js` must stay green: every new SVG `fontSize` is 13.
- Smoke in the running app (`.claude/launch.json`), at a width at or above `dpwide` (1180px) and at or above `2xl` (1536px):
  - an RB with 4–5 seasons, one near the top and one in the 25+ range (e.g. a veteran starter);
  - a low scorer (e.g. a backup TE) to see the 0 baseline and labels stay readable;
  - in season, a player with the live column;
  - check: the axis ticks start at 0 on both sides, the bars sit behind the line, rank labels show three tier colours, inline band labels do not collide with bars or points, hover tooltips read correctly, no caption under the by-week title, the legend appears once in the card head;
  - check the Usage card's ranks and shading are on the tier scale and nothing in the Overview is sky blue apart from the out-of-scope list;
  - check at 2xl the chart and strip still sit side by side without overflow.
- Report what you saw; it is not sign-off. Commit on `main`, unpushed, staging by path.

## What to check in the app (for the sign-off request)

- Open an RB pop-up, Overview tab. The Performance chart's left axis starts at 0 with round numbers and faint gridlines; total points are faint bars on a right-hand axis.
- Each band is labelled RB1/RB2/RB3 at its left edge, in the green steps used by the fact strip.
- Under each season: total rank, then per-game rank, each coloured by tier. Hover a season for games, total, PPG and both ranks.
- The by-week strip has no "X of Y games" line; the tier legend appears once, in the card head.
- The Usage card's ranks and top-12 shading use the same green steps.
- Look at a low scorer and at the wide (≥1536px) layout.

## Later slices

None. After this slice no ranking in the pop-up's Overview cards is sky blue. The remaining `dp-up` uses (Out of scope, first bullet) are a separate question for Anton.

## Plan review

plan-reviewer (light, sonnet), 2026-12-05. One flag:
- [edge-case] Test 5 asserted three band polygons in `perf-col-s2023`, but every column except the last also draws a join segment, so it holds six. **Fixed**: test 5 now asserts on `perf-col-s2026`, the last column.

The reviewer had no search tool. Session 1 stood in for it and grepped `perf-strip-caption|BAND_FILL|perf-rank|perf-chart|fill-dp-up|\.top12\b` over `src` and `docs` at `c51c817`. Every hit is covered by the plan, or is out of scope: `strip.top12` at `overviewPerformance.test.js:133`, and the unrelated `QB_ROOKIE_STARTER_PPG.top12`. `grep -rn "PROVISIONAL(" src/ | wc -l` = 69.

Approved by Anton 2026-12-05.

## Verification

Session 2 diff: `3d78d59..c10cf9a` (commit `c10cf9a`).
- Behavioural deviations: none.
- Cosmetic deviation: the `tierScale.js` header comment was re-wrapped.
- Red steps: tests 1–12 were each seen failing with the task file's named mutation, then reverted. No substitutes were used.

**implementation-reviewer** (light, sonnet), 2026-12-05, read the diff: **no flags**.
- All 10 changed paths are on the Files list.
- DC1–DC6 match, including the constants, the draw order, the `seasonTitle` format and the tag wording.
- Tests 1–12 assert what the task file specifies, and none was loosened. Test 5 uses `perf-col-s2026`.
- Tests 8 and 9 guard the two copied definitions (`TIER_FILL` against `TIER_BAR`, `TIER_INK` against `TIER_TEXT`).
- The docs edits are as specified.
- Type floor: every SVG `fontSize` is 13.

Fix pass: none needed.

Session 1 re-ran the checks at `c10cf9a`:
- `npm test`: 223 files, 4002 tests passed.
- `npm run lint`: 0 problems.
- `npm run build`: clean apart from the chunk-size warning already present at base.
- `PROVISIONAL(` count: 69.

Smoke (Session 2, in season, week 13, at 1280×900 and 1600×1000; the server was stopped afterwards):
- **Kamara:** five seasons plus the live column. Both axes start at 0, the bars sit behind the line, the RB1/RB2/RB3 labels show, and the ranks appear in all three tier colours.
- **Mundt (backup TE):** the 0 baseline and the TE1–TE3 labels are readable.
- **Card head and Usage:** there is no strip caption and the legend appears once. The Usage ranks and shading are on the tier scale, with no `dp-up` in the Performance or Usage cards.
- **2xl layout:** the chart and strip sit side by side with no overflow.
- **Console:** no errors.

Open items for Anton:
- **Gibbs:** only the RB1 band is labelled. His 30.5 PPG stretches the axis to 40, so the RB2 and RB3 bands fall under the 16-unit label rule. This is planned behaviour, but it is a judgement call.
- **Hover tooltip:** the `<title>` text was confirmed in the DOM, but the native tooltip was not seen on screen.
- **Off-season view:** not smoked.
- **Remaining sky blue:** other `dp-up` uses in the pop-up remain (Out of scope, first bullet).

Signed off by Anton 2026-12-05
