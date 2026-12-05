# Team-tab polish, slice A: captions to tooltips, "Injured:", ranks without "of N", no "Team by season", usage list above the depth chart

Review depth: light — view-only presentation change to the depth chart (shared by both surfaces) and the pop-up's Environment card. It does not touch `projectedPPG`, the dynasty score, `factors`, scoring or rescoring, a `CR-NN` site (`marketWindowStats.js` is read, not edited; the three keys read — `rec_tgt`, `rush_att`, `rec_rz_tgt` — are not CR-19's list), domain state, a hook, a dependency, the `playerRows` pipeline, a cache TTL or `projectionSnapshot.js`. Two constants change value; `buildUsageSplit` gains one field read straight from `windowStats`.

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. Base: `7ac9d6d`. This is a visual change on **two surfaces**: run the app from `.claude/launch.json` (done-definition step 6), check both the pop-up's Team tab and `/teams/<abbr>?view=depth`, then stop the server.

## Binding (Anton, 2026-12-05 — verbatim)

- Explanatory texts like "Sleeper depth order … 2026 so far" and "DISPLAY ONLY" + its sentence should not show in the app — it does not look like a finished product. If anything, such texts become tooltips; the display-only note is worth keeping as a tooltip.
- The "Not on the depth chart" tag gets a different name.
- The usage tool (Targets / Carries / RZ targets / Fantasy points) goes above the depth chart. It currently stops too soon: it's a very deep league and less productive players can be relevant, so show more players.
- Line ranks: drop "of 32" — it's always of 32.
- "Team by season" shows years before the player was in the NFL (Gibbs: 2021, 2022 with dashes) and belongs elsewhere (Overview Performance, with team logos — a later slice).

**Both surfaces, intended.** `teams/DepthChart.jsx` (with `OffenceFormation.jsx` and `UsageSplit.jsx`) is rendered by the pop-up's Team tab (`dp/DepthSection.jsx`) and the team page's depth view (`teams/TeamDetail.jsx`, `?view=depth`). Every depth-chart change below lands on both; tests and the visual check cover both.

## Out of scope

- Depth tiles / backup tiles, colours, contrast, spacing (slice B). The off-chart line keeps its current rendering apart from its label.
- Environment content overhaul (slice C): only the badge, the team-by-season line and the rank column's "of N" change here. The Splits block, median column and series rows stay.
- Team logos on Overview Performance (slice D).
- The Usage **tab**'s own `DISPLAY ONLY` badge (`PlayerDetailModal.usageAvailability.test.jsx:196` pins it) — a different section; untouched.
- Other "of N" texts (`week/LineupTable`, `DefencesAhead`, Market pagination, Usage-tab cells `WR1 of 2`) — untouched.
- Scoring, other tabs, `buildOffChartSkill`, `marketWindowStats.js`, `TeamDetail.jsx`.

## Facts checked at planning time (live source at `7ac9d6d`)

1. `DepthChart.jsx` computes `window`, `lines`, `windowStats`, `facts`, `lineRanks` once in `useMemo`s, then early-returns `DegradedBlock(no-baseline) "No depth chart for {abbr}."` when the chart is empty. The visible caption is `<p data-testid="depth-caption">` built as `'Sleeper depth order' + (olState ? ' · OL via nflverse, as of ' + olState.date : '') + (window ? ' · ' + window.label : '')`. `UsageSplit` is rendered inside `unit === 'offense'`, after `OffChartLine` and the off-slot cards, only when `window` is truthy.
2. `OffChartLine` (in `DepthChart.jsx`) renders `Not on the depth chart:{' '}` then the names. Every entry `buildOffChartSkill` returns carries an injury tag, so "Injured:" is accurate.
3. `UsageSplit.jsx` owns the metric state, renders the metric buttons, a right-aligned `{glossary.label} · {window.label}` span, one stacked bar (`dc-usage-seg-<id>`, `dc-usage-others`) and a legend (`dc-usage-legend-<id>`, `Others N%`), with two `PROVISIONAL(heuristic)` comments. No open handler today.
4. `depthChartStats.js`: `USAGE_SPLIT_MIN_SHARE = 0.05`, `USAGE_SPLIT_MAX_NAMED = 5`, `USAGE_SPLIT_METRICS` = four `{ id, label }`. `buildUsageSplit` returns `{ named: [{ id, name, position, share }], others, scale }` or `null`; `named` = candidates sorted share desc (id tiebreak), `filter(share >= MIN)`, `slice(0, MAX)`.
5. `buildWindowStats` (`marketWindowStats.js`) already carries, per player, `totals[k]` for every `WINDOW_TOTAL_KEYS` key (incl. `rec_tgt`, `rush_att`, `rec_rz_tgt`; `null` when no pool row in the window tracks the key) and `fp` (season `fantasyPoints` summed, **`0` when a row's `fantasyPoints` is not finite** — `fpOf`). The share numerators are computed per played week and not stored. `depthChartWindow` is always a single-season window (`defaultWindow`: `live` or one `season`).
6. `OffenceFormation.jsx` `LineRankItem` renders `<span data-testid={testId}>{ordinal(entry.rank)} of {of}</span>` then `` ` · ${detail(value)}` ``, next to a `DefinitionPopover` (`strategy="fixed"`) on the short label.
7. `EnvironmentSection.jsx` renders, at its top, the `DISPLAY ONLY` badge plus the sentence "Never feeds projection or dynasty score — league context, regular season only, components recomputed per season.", then a `Team by season:` line over `envAxisSeasons` (`` `${s} ${teamsPerSeason[i] ?? '—'}` ``), then the rows; the rank column is `` `${ordinal(row.rank)} of ${row.n}` `` with no title; the median column already uses `title="League median (same season)"`.
8. `envAxisSeasons` (`PlayerDetailModal.jsx:306`) is `Object.keys(careerStats).map(Number).sort().slice(-5)` — the **league** window, not the player's seasons. That is why a 2023 rookie shows `2021 —` and `2022 —`. `teamsPerSeason` stays in use for the metrics.
9. Pop-up Team panel (`PlayerDetailModal.jsx:838–874`): two `px-7 pb-6` blocks, each a card div `bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]`; the first wraps `<DepthSection>` (whose first child is the `Depth chart` title div, `text-[13px] font-semibold text-dp-text mb-3.5`), the second the `Environment` title div and `<EnvironmentSection>`. `DefinitionPopover` is already imported.
10. Team page depth view (`TeamDetail.jsx:228–262`): page title, `TeamTabs`, then `<DepthChart>` directly — **no depth-chart heading** exists there.
11. `DefinitionPopover` is click-to-open (`term`, `scope`, `gloss`, `strategy`); the open panel is `role="dialog"` showing `term · scope`, then `gloss`.
12. `src/__tests__/depthChartShared.test.js` (test 22) requires `UsageSplit` and `OffenceFormation` to be imported only by `teams/DepthChart.jsx`.

## Design decisions (fixed)

### D1 — Tooltip pattern: `DefinitionPopover`, `strategy="fixed"`, for all three caption tooltips
Click-to-open works on touch and keyboard (a `title` does not), and it is the pop-up's established definition pattern. `fixed` because the pop-up panel is a scroll container. Each title becomes `<DefinitionPopover term=… scope=… gloss=… strategy="fixed">Title</DefinitionPopover>` inside the existing title styling.

Rank "of N" (scope 3) uses a plain `title` attribute instead: the rank sits beside an existing popover in `LineRankItem`, and the Environment median column next to it already uses `title` — a second click target inside one line would crowd it. This is the one deliberate exception.

### D2 — Seam: `UsageSplit` stays inside `DepthChart`; `DepthChart` renders two titled blocks
`DepthChart` keeps computing `window` and `windowStats` once and renders, in order:
1. **Usage block** — `<section data-testid="dc-usage-block" className={blockClassName}>` containing `<UsageSplit … />`, rendered only when `window` is truthy (unchanged rule), **outside** every `unit === …` branch.
2. **Depth chart block** — `<section data-testid="dc-depth-block" className={blockClassName}>`: the title row, the unit switch, the unit bodies, the unplaced row.

Root becomes `<div className="flex flex-col gap-6">` around the two sections; the depth block's inner layout keeps today's `flex flex-col gap-3`.

Why not lift `UsageSplit` out: lifting would make `DepthSection` and `TeamDetail` each derive `window`/`windowStats` (two call sites of the same memo chain, i.e. a second derivation per surface pair) and would break test 22's single-importer guard. Keeping it inside means one derivation and the guard stays as is.

New `DepthChart` prop `blockClassName = ''`. The team page passes nothing (blocks sit on the canvas, as the chart does today). `DepthSection` passes the pop-up card class `'bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]'`, so the pop-up shows a Usage card and a Depth chart card.

**Titles.** Both blocks use the title class `text-[13px] font-semibold text-dp-text mb-3.5` (the pop-up's card title) on both surfaces.
- Depth chart title: `<div data-testid="dc-depth-title" className=…><DefinitionPopover term="Depth chart" scope={window?.label} gloss={source} strategy="fixed">Depth chart</DefinitionPopover></div>`, where `source` = `'Sleeper depth order' + (olState ? ` · OL via nflverse, as of ${olState.date}` : '')` — today's caption minus the window, which moves to `scope`. Delete the `caption` const and the `depth-caption` `<p>`.
- Usage title: rendered by `UsageSplit` (it owns the metric): `<div data-testid="dc-usage-title" className=…><DefinitionPopover term="Usage" scope={window.label} gloss={`${glossary.label}: ${glossary.definition}`} strategy="fixed">Usage</DefinitionPopover></div>`. Delete the right-aligned `glossary.label · window.label` span; the metric buttons row stays (left-aligned).

**Empty chart.** The early return becomes the depth block alone: `<section data-testid="dc-depth-block" className={blockClassName}>` + the Depth chart title + today's `DegradedBlock`. No usage block, no switch (T14 unchanged in spirit).

### D3 — Pop-up wiring
- `DepthSection.jsx`: delete its `Depth chart` title div and its fragment wrapper's title; pass `blockClassName={CARD}` (constant in the file, the class string above). Its no-team branch renders `<section data-testid="dc-depth-block" className={CARD}>` with a plain (no popover — there is no window) `Depth chart` title div and the existing `DegradedBlock`.
- `PlayerDetailModal.jsx` Team panel: remove the card div around `<DepthSection>` (keep its `px-7 pb-6` wrapper), since `DepthSection` now emits the cards. Order on the tab: Usage card, Depth chart card, Environment card.
- Environment title (`PlayerDetailModal.jsx`, the `Environment` title div in the Team panel): wrap its text in `<DefinitionPopover term="Environment" scope="Display only" gloss="Never feeds projection or dynasty score — league context, regular season only, components recomputed per season." strategy="fixed">Environment</DefinitionPopover>`, with `data-testid="env-title"` on the title div. The gloss is the badge's sentence verbatim.

### D4 — "Injured:"
`OffChartLine`: `Not on the depth chart:{' '}` → `Injured:{' '}`. Nothing else changes.

### D5 — Ranks without "of N"
- `LineRankItem`: rank span text `{ordinal(entry.rank)}`, plus `title={`${ordinal(entry.rank)} of ${of}`}` on the same span. The ` · <detail>` suffix and the `—` branch stay.
- `EnvironmentSection` rank column: text `ordinal(row.rank)`; `title={`${ordinal(row.rank)} of ${row.n}`}` on the span, only when both are non-null (else `—`, no title).

### D6 — EnvironmentSection removals
Delete the DISPLAY ONLY badge block (badge + sentence) and the `Team by season:` block (and its comment). Keep `teamsPerSeason` and `hasAnySeason` (still used). Remove the now-unused `import { MICRO_LABEL } from './typeScale'` (its only use was the badge), or lint fails. Update the file's header comment to say the per-season team line was removed in this slice and why (`envAxisSeasons` is the league window, so it showed pre-career seasons as `—`). **For slice D:** do not reuse `envAxisSeasons` for a per-season team display — it is not the player's seasons.

### D7 — `buildUsageSplit`: deeper, with counts
- `USAGE_SPLIT_MAX_NAMED = 8`, `USAGE_SPLIT_MIN_SHARE = 0.02`. Comment both: `// Anton-approved default 2026-12-05 (deep league).` Constants, not props.
- `USAGE_SPLIT_METRICS` entries gain `count` (a `WINDOW_TOTAL_KEYS` key or `null`) and `unit`:
  `tgtShare` → `count: 'rec_tgt', unit: 'tgt'`; `carryShare` → `'rush_att', 'car'`; `rzTgtShare` → `'rec_rz_tgt', 'RZ tgt'`; `fpShare` → `count: null, unit: null`.
- Each candidate gains `count`: `Number.isFinite(stats?.totals?.[key]) ? stats.totals[key] : null` where `key` is the metric's `count` (`null` key → `null`). Selection, sort, `others`, `scale` and the `null` return are unchanged.
- **Fantasy points get no count, by decision:** `windowStats.fp` falls back to `0` for a row without finite `fantasyPoints` and sums season rows rather than the weekly points the share uses, so it can disagree with the share or read a false `0`. No new derivation is added for it; the FP view shows the share only.
- The count is the player's window total of that stat; for the single-season depth-chart window it equals the share's numerator except for weeks whose team is unresolved. State this in a one-line comment at the `count` read.

### D8 — Ranked-list rendering (`UsageSplit.jsx`)
Replace the stacked bar and legend with a list `<ol data-testid="dc-usage-list">`, one `<li data-testid="dc-usage-row-<id>">` per `split.named` entry, in `named` order:
- marker `<span data-testid="dc-usage-marker-<id>" className={`inline-block w-2 h-2 rounded-[2px] ${colour(p)}`}>` (`colour` unchanged: subject `bg-dp-up`, else `POSITION_COLOUR`);
- name `<button type="button" data-testid="dc-usage-name-<id>" onClick={() => onOpen?.(p.id)}>` with the subject's name in `text-dp-text font-semibold`, others `text-dp-text-2`;
- bar track `flex-1 h-2 rounded-full bg-dp-border` holding `<div data-testid="dc-usage-bar-<id>" className={colour(p)} style={{ width: `${(p.share / split.named[0].share) * 100}%` }}>` — scaled to the top share in the list;
- value `<span data-testid="dc-usage-value-<id>" className="font-dp-mono">`: `pct(p.share)`, plus `` ` · ${p.count} ${unit}` `` when `p.count != null` and the metric has a `unit` (e.g. `18% · 74 tgt`).
- `Others`: when `split.others > 0`, a final `<li data-testid="dc-usage-others" className="text-dp-muted">` with label `Others` and `pct(split.others)`, **no bar** (the residual can exceed the top share). Both `PROVISIONAL(heuristic)` comments stay, moved onto the list and the Others row.
- New prop `onOpen`; `DepthChart` passes `onOpenPlayerDetail`. Metric buttons unchanged. Degraded states unchanged: no window → block omitted (in `DepthChart`); `split == null` → the title, buttons and today's `DegradedBlock(no-baseline)`.
- `split.scale` is no longer read by the renderer; leave it in the return (test 4 pins it).

Update `UsageSplit.jsx`'s and `DepthChart.jsx`'s header comments (usage block now above the depth chart, ranked list, captions in title popovers).

## Files

- `src/components/teams/DepthChart.jsx` — D2, D4, header comment.
- `src/components/teams/UsageSplit.jsx` — D2 title, D8.
- `src/components/teams/OffenceFormation.jsx` — D5 (`LineRankItem`).
- `src/utils/depthChartStats.js` — D7.
- `src/components/dp/DepthSection.jsx` — D3.
- `src/components/dp/PlayerDetailModal.jsx` — D3 (card wrapper, Environment title popover). No other change.
- `src/components/dp/EnvironmentSection.jsx` — D5, D6.
- Tests and docs below. `TeamDetail.jsx` needs no change (default `blockClassName`).

## Provisional tags

The two existing `PROVISIONAL(heuristic)` comments in `UsageSplit.jsx` move with their elements (list, Others row); the ones in `depthChartStats.js` stay. No tag added or removed. Paste `grep -rn "PROVISIONAL(" src/` into the hand-back.

## Copied definitions

None. The rank-tooltip text uses the same `ordinal` already imported at each site.

## Tests

Each: what it asserts, the defect it catches, the red step. Run each red step, see it fail, revert.

### Updated existing tests (each listed; none deleted silently)
- **U1 `teams/DepthChart.test.jsx` test 19** (`caption and oline states`): replace every `caption()` assertion. New helper opens the title popover: click `within(getByTestId('dc-depth-title')).getByRole('button')`, read `getByRole('dialog').textContent`. Assert: `queryByTestId('depth-caption')` is null and no element's text is `Sleeper depth order…` outside the dialog (`screen.queryByText(/^Sleeper depth order/)` is null before opening); with `careerStats` the dialog contains `Depth chart · 2025` and `Sleeper depth order · OL via nflverse, as of 2026-11-07`; without `careerStats` it contains `Sleeper depth order · OL via nflverse, as of 2026-11-07` and no ` · 2025`; with `oline: null` it reads `Sleeper depth order` without the OL part. The OL-status assertions stay. *Fails if* the window label is dropped rather than moved, or the caption still renders. *Red:* pass `scope={undefined}` in the depth title.
- **U2 `DepthChart.test.jsx` line-rank test** (`'2nd of 3'`, `depth-caption` at L134): `dc-ol-rank-pass` text is `2nd` (`not.toContain('of')`) and its `title` is `2nd of 3`; drop the `depth-caption` line (U1 covers the window). *Fails if* "of N" stays visible or vanishes from the tooltip. *Red:* restore `` of {of}`` in the span text.
- **U3 `DepthChart.test.jsx` T12** (unit switch): replace `expect(queryByTestId('dc-usage')).toBeNull()` after clicking Defense with `getByTestId('dc-usage-block')` present; also present after Special teams. *Fails if* the usage block stays inside the offence branch. *Red:* move the usage section back inside `unit === 'offense'`.
- **U4 `DepthChart.test.jsx` test 13**: `'Not on the depth chart: Hurt Receiver WR'` → `'Injured: Hurt Receiver WR'`, plus `not.toContain('Not on the depth chart')`; existing exclusion assertions stay. Add: the `dc-offchart-<id>` buttons' ids equal `buildOffChartSkill({ playersMap: withHurt, abbr: 'KC' }).map(e => e.id)`. *Fails if* the label is not renamed or the listed set changes. *Red:* revert the label.
- **U5 `DepthChart.test.jsx` T14**: also assert `queryByTestId('dc-usage-block')` is null and `getByTestId('dc-depth-title')` shows `Depth chart`. *Fails if* the empty chart renders a usage block or loses its title. *Red:* render the usage section before the empty early-return.
- **U6 `teams/UsageSplit.test.jsx` a**: drop `getByText('Target share · 2026 so far')`; instead `queryByText(/· 2026 so far/)` is null before opening, and clicking `dc-usage-title`'s button shows a dialog containing `Usage · 2026 so far` and `Target share:`; after switching to Carries the dialog (re-opened) contains `Carry share:`. `dc-usage-legend-*` → `dc-usage-value-*` (`30%`, then `10%`). *Fails if* the right-aligned caption still renders or the metric/window leave the tooltip. *Red:* restore the caption span.
- **U7 `UsageSplit.test.jsx` b**: `dc-usage-seg-` query → `[data-testid^="dc-usage-row-"]` is null. Same defect as before (rows rendered with no data).
- **U8 `UsageSplit.test.jsx` c**: `dc-usage-seg-*` → `dc-usage-marker-*` and `dc-usage-bar-*` (both carry the subject/position classes as today); the subject's `dc-usage-name-*` has `font-semibold`, the other's does not. *Fails if* the subject is not highlighted or every row is. *Red:* make `colour` ignore `subjectId`.
- **U9 `UsageSplit.test.jsx` d**: `getByText(/Others 50%/)` → `dc-usage-others` text matches `/Others\s*50%/` and has no `[data-testid^="dc-usage-bar-"]` inside; the remainder-free case unchanged. *Fails if* Others stops being `1 − Σ named` or disappears. *Red:* render `Others` from `split.scale - sum`.
- **U10 `utils/depthChartStats.test.js` test 4**: the `many` case (six players ≥ 6%) now names all six (`['a','b','c','d','e','f']`, `others ≈ 0.07`); `small` (`d: 0.03`) now names `d` too (`['a','b','c','d']`, `others ≈ 0.27`); `over` unchanged. *Fails if* the limits stay 5 / 5%. *Red:* set the constants back.
- **U11 `dp/PlayerDetailModal.environment.test.jsx` `Team by season`** test → rename `the per-season team line is gone`: `env.queryByText('Team by season:')` is null and the panel text contains none of `2021 NYJ`, `2023 DEN`. *Fails if* the line still renders. *Red:* restore the block.
- **U12 environment pace / success tests**: `getByText('1st of 3')` → `getByText('1st')` whose `title` is `1st of 3`; `'3rd of 3'` likewise. *Fails if* "of N" stays in the text or the title loses it. *Red:* restore `of ${row.n}` in the text.
- **U13 environment `DISPLAY ONLY` test** → `display-only wording lives in the title popover`: `env.queryByText('DISPLAY ONLY')` and `queryByText(/Never feeds projection/)` are null; clicking `env-title`'s button opens a dialog containing `Environment · Display only` and `Never feeds projection or dynasty score`. *Fails if* the badge still renders or the wording is dropped. *Red:* remove the `gloss`.
- **U14 `dp/PlayerDetailModal.depth.test.jsx` test 17**: keep its assertions; add `dc-usage-block` precedes `dc-depth-block` (`compareDocumentPosition` → `DOCUMENT_POSITION_FOLLOWING`) and `dc-depth-block` precedes `env-title`; `queryByTestId('depth-caption')` is null. *Fails if* the pop-up order is not Usage, Depth chart, Environment. *Red:* render the depth section before the usage section.
- **U15 `teams/TeamDetail.test.jsx` test 20** (`depth view renders without the overview gates`): `getByTestId('depth-caption')` → `getByTestId('dc-depth-title')` present and `queryByTestId('depth-caption')` null. *Fails if* the team page still shows the caption or loses the title. *Red:* restore the caption `<p>`.

### New tests
- **N1 `depthChartStats.test.js` — deep-league threshold**: nine players at shares `0.30, 0.15, 0.12, 0.10, 0.08, 0.06, 0.04, 0.020, 0.019`; assert `named` ids are the first eight in order (the `0.020` one included, the `0.019` one not), `named.length === 8`, `others ≈ 1 − Σ named`. Then ten players all ≥ 2% → `named.length === 8`. *Fails if* limits are 5/5%, the threshold is `>` instead of `>=`, or MAX is 7/9. *Red:* `share > USAGE_SPLIT_MIN_SHARE`; separately `MAX_NAMED = 7`.
- **N2 `depthChartStats.test.js` — counts**: windowStats entries with `totals: { rec_tgt: 74, rush_att: 12, rec_rz_tgt: null }`, `fp: 140`; `tgtShare` → `count 74`; `carryShare` → `12`; `rzTgtShare` → `null`; `fpShare` → `null` even though `fp` is set. *Fails if* the count reads the wrong key, turns a `null` total into `0`, or shows the FP total. *Red:* map `rzTgtShare` to `rec_tgt`; separately give `fpShare` `count: 'fp'` read from `stats.fp`.
- **N3 `UsageSplit.test.jsx` — ranked list**: three players with shares `0.2, 0.4, 0.1` (given out of order) and `totals.rec_tgt` `40, 80, null`, subject the `0.2` one: rows in DOM order `0.4, 0.2, 0.1`; bar widths `100%`, `50%`, `25%`; values `40% · 80 tgt`, `20% · 40 tgt`, `10%` (no ` · `); `dc-usage-others` is the last `li` with `30%`; clicking `dc-usage-name-<id>` calls `onOpen` with that id. *Fails if* rows are unsorted, bars scale to 100% instead of the top share, a null count renders `null tgt`/`0 tgt`, or names do not open the pop-up. *Red:* scale bars by `split.scale`; separately drop the `p.count != null` guard.
- **N4 `DepthChart.test.jsx` — usage above the formation (team page)**: `setup({ careerStats })`; `dc-usage-block` precedes `dc-unit-offense` and `dc-formation` in document order, and `dc-usage-block` is not inside `dc-depth-block`. *Fails if* the usage block renders below or inside the depth block. *Red:* render the usage section after the depth section.
- **N5 `PlayerDetailModal.depth.test.jsx` — usage stays on Defense (pop-up)**: open the Team tab for `wr1`, click `dc-unit-defense`; `dc-usage-block` still present and still precedes `dc-depth-block`. *Fails if* the pop-up hides usage on Defense. *Red:* as U3. (The fixture's `careerStats` gives a window; with no shares the block holds its title and `DegradedBlock`, which still counts.)
- **N6 `DepthChart.test.jsx` — tooltips have no visible text twin**: with `careerStats`, the depth block's visible text (dialog closed) contains no `Sleeper depth order` and no `2025`-labelled caption; `dc-usage-block` visible text contains no `· 2025`. *Fails if* any caption text is left rendered beside the popover. *Red:* leave the usage caption span in place.

`depthChartShared.test.js` (22) must stay green unchanged — the seam keeps `UsageSplit`/`OffenceFormation` imported only by `DepthChart.jsx`.

## Docs (same change)

- `docs/ui.md` — *Tabs and the Depth chart view* (L301): the depth view opens with a `Usage` block (ranked list: up to eight players at 2% or more, bar scaled to the top share, share with the window count for targets/carries/RZ targets, `Others` last; shown under every unit) above a `Depth chart` block; the window and sources are in the `Depth chart` title's popover (no caption); `Pass pro`/`Run block` read `<ordinal>` with `of N` on hover; the off-chart line reads `Injured:`. Remove "named in the caption", the old usage-split sentence and `Not on the depth chart:`.
- `docs/ui.md` — Team tab bullet (L324): "Usage, Depth chart and Environment cards". *Depth chart card* paragraph (L405): the pop-up shows the usage block as its own card above the Depth chart card (`blockClassName`); the subject's usage row is highlighted.
- `docs/ui.md` — Environment card (~L425–455): no badge; display-only wording in the `Environment` title popover; rank column `<ordinal>` with `of N` on hover; the "Team by season" caption paragraph replaced by one sentence that it was removed (league window, not the player's seasons; a per-season team display returns on Overview in a later slice).
- `docs/nav/components.md` rows `teams/DepthChart.jsx` (caption → title popovers, block order, `blockClassName`, `Injured:` line), `teams/UsageSplit.jsx` (ranked list, title popover, `onOpen`), `dp/DepthSection.jsx` (emits the cards; no own title except the no-team card), `dp/EnvironmentSection.jsx` (no badge, no team-by-season line).
- `docs/nav/utils.md` row `depthChartStats.js`: 8 / 2% limits and the per-row `count`.

## Done-definition notes

- `npm test`, `npm run lint`, `npm run build` clean. Run `statKeysContract.test.js` (new stat-key references in `depthChartStats.js`) and `depthChartShared.test.js`.
- `CLAUDE.md` unchanged (no module added or renamed).
- Visual check on both surfaces (below); report what was seen.
- No data-repo work expected; say so in the hand-back.

## What to check in the app (for the sign-off request)

- Pop-up → a WR on a deep receiving room → Team tab: Usage card on top (ranked rows, the player's row highlighted, counts after the % on Targets/Carries/RZ targets, share only on Fantasy points), then Depth chart, then Environment. No grey caption lines anywhere.
- Click the `Usage`, `Depth chart` and `Environment` titles: each opens a popover with the window / sources / display-only note.
- Switch the depth chart to Defense: Usage stays.
- `Pass pro 12th · …` with no "of 32"; hover shows "12th of 32". Same on the Environment rank column.
- A team with an IR'd skill player: the line reads `Injured:`.
- Environment has no `Team by season` line and no `DISPLAY ONLY` badge.
- `/teams/<abbr>?view=depth`: the same Usage block above the Depth chart title and switch.

## Later slices

- **B** — depth tiles / backup tiles (incl. the `Injured:` line as tiles), colours, contrast, spacing. Depends on A.
- **C** — Environment content overhaul. Independent of A's depth-chart parts; touches the same `EnvironmentSection.jsx`, so plan after A lands.
- **D** — Overview Performance with team logos (the per-season team display). Must derive the player's own seasons, not `envAxisSeasons`.

## Plan review

Round 1 (plan-reviewer, light, 2026-12-05) — 1 flag:
- `FLAG [mechanical]` D6 left `MICRO_LABEL` imported but unused in `EnvironmentSection.jsx` → **fixed**: D6 now removes the import.
- Reviewer noted it could not search the test tree for other pins of the removed text. Session 1 grepped all of `src/**/*.test.*` at planning time for `depth-caption`, `Not on the depth chart`, `dc-usage`, `buildUsageSplit`, `Team by season`, `DISPLAY ONLY`, `of 32`/`of N` and `Depth chart`: every hit in scope is in U1–U15; the rest are out-of-scope sections listed under Out of scope.

Approved by Anton 2026-12-05.

## Verification

Implementation: `aad6e40` (Session 2, sonnet), diff `6c9b53f..aad6e40`, 17 files.

Review: implementation-reviewer, depth light, 1 round, 0 flags (one SCOPE note). No fix pass needed.
- SCOPE: `PlayerDetailModal.overview.test.jsx` (Environment (11)) touched though not listed — accepted: a direct consequence of D5 (it compared the Overview tooltip with the Team tab's visible `1st of 4`); now compares with the Team tab's `title`, shown red with "of N" restored.
- Deviation, U9 red step: the named `split.scale - sum` equals `1 - sum` whenever sum ≤ 1, so it cannot go red; substitute `1 - named[0].share` (70% vs 50%) triggers the named defect — accepted.
- Deviation, U3/N5 red step: `window && unit === 'offense'` — same defect as moving the block into the offence branch — accepted.
- Open (for slice B, not changed): popover panel text renders semibold, inherited from the title div wrapping `DefinitionPopover`; games-played shares vs window-total counts can look out of order (Shaheed 13% · 33 tgt above Kupp 13% · 40 tgt) — by design (D7).

Checks re-run by Session 1 at `aad6e40`: `npm test` 4008/4008 · `npm run lint` 0 problems · build clean except the >500 kB chunk warning present at base (Session 2). PROVISIONAL inventory unchanged (two `heuristic` tags moved within `UsageSplit.jsx`). No cross-repo entry, no backlog lines.

Signed off by Anton 2026-12-05
