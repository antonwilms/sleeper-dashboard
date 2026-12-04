# Pop-up fixes B — team offensive-line rank on the depth chart

Review depth: full — new derivation (team sack rate, team yards before contact, league ranks with a volume floor) and a new read of a CR-02 contract (`TEAM_*` rows of `nfl/season-totals`), with an index edit.

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. Base: `6f53114`, or slice A's verified commit if A has landed (B is independent of A's code; if A's `OffenceFormation.jsx` card change is in, put the rank line in the same `ol` area). Visual change: run the app from `.claude/launch.json` (done-definition step 6) on the team page `?view=depth` and the pop-up Team tab at desktop and 375 px; stop it after. Re-check visually after any fix pass that changes rendered output. App repo only; view-only (no scoring, no `factors`, no projection input, signal registry untouched — a display rank, not a signal).

## Binding (Anton 2026-12-04, verbatim)

- "The pop-up should generally be bigger and take up most of the screen. That makes seeing everything easier."
- "The font of a bunch of things is very small, e.g. the player position ranking and also the main rankings shown at the very start."
- "On the depth chart there is way too much empty space between the players. A different shape than a circle for the players would look better since we are also showing some stats with them. Also want pictures for the O-liners and some way to know how good they are — some kind of rating, e.g. they are ranked."
- Decided: line quality is shown as a team-level rank (pass protection and run blocking, of 32), not per-lineman grades. No new data source.
- Proceed now, knowingly overriding the 2026-11-29 strategy memo's "no pop-up polish until the playoffs end". Target: signed off before fantasy week 15 (~2026-12-17); if it can't be, it waits until after week 17.

Carried from D2a sign-off: the depth chart keeps its own window (Market's default), not the header Window select.

## Decision for Anton before approval (deviation from the brief)

The brief says "summed over the team's QBs" and "no cross-repo contract". Served data shows a better source that also settles traded players exactly: every `nfl/season-totals` file carries one `TEAM_<abbr>` aggregate row per team with Sleeper's own team totals, including `pass_att`, `pass_sack`, `rush_att`, `rush_yd`, `rush_yac`, counted only in the games played for that team. Summing player rows by their season team instead misattributes trades: in 2026 Jacoby Brissett's row (team `ARI`, 418 attempts, 23 sacks) also holds his BAL games, so ARI would show 584 dropbacks against the TEAM row's 467 (435 + 32). A per-week split is not possible from served data for run blocking: `rush_yac` is not a contracted weekly key (CR-34 `WEEKLY_KEYS`).

**Plan (recommended): rank from `TEAM_*` rows.** Cost: the app newly reads named keys on `TEAM_*` rows, which is a coupling with the data repo, so CR-02's index entry gains one clause and the data repo gets a non-blocking backlog line (its prune already skips `TEAM_*` rows: `lib/sleeper.mjs` `prunePlayerStats`, `if (id.startsWith('TEAM_')) continue`). Alternative: player rows by season team, `PROVISIONAL(heuristic)`, no index change, wrong for every traded passer/runner. If Anton picks the alternative, this file needs a revision (DD2, tests 1–2, 6) before Session 2.

## Out of scope

Per-lineman grades or ratings; any new data capture or family; any scoring or projection use of line quality; OL photos and the depth-chart layout (slice A); the D2b open questions; compare suggestions; Market review findings; Market columns or filters for line rank.

## Facts checked at planning time (live source at `6f53114`; served data fetched 2026-12-04)

- Existing metric definitions (player level, `utils/marketWindowStats.js:129,134`): `sackRate = pass_sack ÷ (pass_att + pass_sack)`; `ybcPerAtt = (rush_yd − rush_yac) ÷ rush_att`. Source for both: Sleeper season-totals stats (`careerStats` / `currentSeasonTotals`), **not advstats** — so advstats coverage does not matter here. Glossary: `metricGlossary.js:22` `sackRate`, `:37` `ybcPerAtt`.
- Served `nfl/season-totals/2026.json` (the live season, read by `loadCurrentSeasonTotals`) and `2025.json`: 32 `TEAM_*` rows each; **every one carries all five keys** (`pass_att`, `pass_sack`, `rush_att`, `rush_yd`, `rush_yac`). `TEAM_LAR` has `team: 'LA'` (schedule domain); other rows `team` = the id suffix. 2026 week 13: `TEAM_ARI` 435 att / 32 sacks / 292 car / 1184 rush yd / 521 yac; `gamesPlayed` 11–12. Player-row coverage of `rush_yac` is 96–100 % of each team's carries in both seasons — not used, recorded for the alternative.
- Season-team rows: `resolvePlayerTeam({ careerStats }, id, season)` (`utils/playerTeam.js:53`) reads `careerStats[season][id].team`, normalises to the schedule domain and applies `eraTeam` — the single player→team point (CR-16); it works for a `TEAM_*` id unchanged. `isTeamAggregateId` (`utils/teamContext.js:37`).
- `TEAM_*` rows reach the app: data-store path of `getSeasonTotals` returns the served rows whole (`api/sleeperStats.js:175+`); `rescoreSeasonTotals` (`:329`) keeps every row; `loadCurrentSeasonTotals` (`:407`) returns `{ players, season, complete }` with them. The API-only fallback (`activePlayerIds` filter, `:264`) has none → graceful `—` (DD4).
- Window: `depthChartWindow` (`utils/depthChartStats.js:12`) = `defaultWindow(availableWindows(…))` → `kind: 'live'` or `'season'`, always one season. `windowSeasonRows(y, careerStats, currentSeasonTotals)` (`utils/marketWeekly.js:25`) gives that season's rows. The inputs follow the depth chart's window, so no fallback label is needed.
- Ranking rule to match: `computeLeagueStanding` / `rankMetricsTable` (`utils/environment.js:154,201`) filter null values, `sort` by value (ascending when `LOWER_IS_BETTER`, else descending; stable), rank = index + 1 — **ties get consecutive distinct ranks in input order**, there is no shared rank. `LOWER_IS_BETTER` is a private `Set(['pace'])` shared by Market and Teams (`TeamOffences.jsx:20` keeps inversions out of it). `ordinal(n)` exported (`:218`).
- Rendering site: `teams/OffenceFormation.jsx` `gridArea: 'ol'` block (`:159-165`) shows the OL row or `olStatus`; `teams/DepthChart.jsx:112-127` already memoises `window` and takes `careerStats`, `currentSeasonTotals` as props on both surfaces (team page and `dp/DepthSection.jsx`). `DepthChart.test.jsx` test 19 pins the caption text exactly — do not change the caption.
- CR-02 (`docs/cross-repo-registry.md:11-14`): "rows are players, `TEAM_*` (never summed) and DEF". Index is 13,696 bytes of a 14,200 cap (`crossRepoIndex.test.js:53`). View-only guard: `src/__tests__/olineViewOnly.test.js` (PIPELINE must not import `nflOline|depthChart|depthChartStats`).

## Design decisions (fixed)

- **DD1 New module `src/utils/olineRank.js`** (view-only, pure; header comment says so and names CR-02). Exports:
  ```js
  export const PASS_PRO_MIN_DROPBACKS = 100
  export const RUN_BLOCK_MIN_CARRIES = 75
  // → null without a window; else { season, of: { passPro, runBlock }, teams: { [team]: { passPro: Entry, runBlock: Entry } } }
  // Entry = { value: number|null, volume: number|null, rank: number|null, reason: null|'volume'|'no-data' }
  export function buildLineRanks({ window, careerStats, currentSeasonTotals })
  // → { passPro: Entry, runBlock: Entry, of: ranks.of } for `abbr` (schedule-domain current code); a team with no
  //   TEAM row gets { value: null, volume: null, rank: null, reason: 'no-data' } for both; null when `ranks` is null.
  export function lineRankFor(ranks, abbr)
  // COPY of computeLeagueStanding / rankMetricsTable's rule (environment.js): entries [[team, value]] in the given
  // order, stable-sorted (ascending when lowerBetter, else descending), rank = index + 1; ties keep input order.
  export function rankTeams(entries, lowerBetter) // → { [team]: rank }
  // COPIES of marketWindowStats.js buildWindowStats' rates.sackRate (:129) and rates.ybcPerAtt (:134) over one stats object.
  export function sackRateOf(s)    // pass_sack (absent → 0) ÷ (pass_att + pass_sack); null unless pass_att finite and the denominator > 0
  export function ybcPerCarryOf(s) // (rush_yd − rush_yac) ÷ rush_att; null unless all three finite and rush_att > 0
  ```
- **DD2 Team totals.** `season = window.seasons[0]`; `rows = windowSeasonRows(season, careerStats, currentSeasonTotals)`. For each id with `isTeamAggregateId(id)`: `team = resolvePlayerTeam({ careerStats: { [season]: rows } }, id, season)` (skip when null); `s = row.stats ?? {}`. Player rows are never read. Each team's totals come only from its own `TEAM_*` row — no row is summed with another (CR-02).
  - **Pass protection**: requires `Number.isFinite(s.pass_att)`; `sacks = Number.isFinite(s.pass_sack) ? s.pass_sack : 0` (Sleeper omits zero-valued keys); `dropbacks = s.pass_att + sacks`; `value = sacks / dropbacks` when `dropbacks > 0`. Lower is better.
  - **Run blocking**: requires `rush_att`, `rush_yd`, `rush_yac` all finite (an absent `rush_yac` is untracked, never 0 — 0 would turn YBC into yards per carry); `value = (s.rush_yd − s.rush_yac) / s.rush_att` when `rush_att > 0`. Higher is better.
  - Missing inputs → `reason: 'no-data'`, `value`/`volume` null. Volume under the floor (`dropbacks < 100`, `carries < 75`) → `value` and `volume` kept, `rank: null`, `reason: 'volume'`. Floors: ~3 games of a typical offence (≈ 35 dropbacks, 27 carries a game), so weeks 1–2 show `—` for everyone.
  - Ranks: `rankTeams` over the eligible teams only (value non-null, not under the floor), entries ordered by team code ascending (`localeCompare`), `lowerBetter` true for pass pro, false for run blocking. `of.passPro` / `of.runBlock` = number of ranked teams (32 normally).
- **DD3 Display** (`OffenceFormation.jsx`, new prop `lineRank`, passed by `DepthChart.jsx` as `lineRankFor(lineRanks, abbr)` from a `useMemo` on `[window, careerStats, currentSeasonTotals]`). Rendered in the `ol` grid area **under** the OL row or under `olStatus` (it does not depend on the oline load), nothing when `lineRank` is null:
  ```jsx
  <div data-testid="dc-ol-rank" className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-dp-muted">
    <LineRankItem testId="dc-ol-rank-pass" glossaryId="olPassPro" entry={lineRank.passPro} of={lineRank.of.passPro} detail={v => `${(v * 100).toFixed(1)}% sacked`} floorText="under 100 dropbacks" />
    <LineRankItem testId="dc-ol-rank-run" glossaryId="olRunBlock" entry={lineRank.runBlock} of={lineRank.of.runBlock} detail={v => `${v.toFixed(2)} yds before contact`} floorText="under 75 carries" />
  </div>
  ```
  `LineRankItem`: the label is a `DefinitionPopover` trigger (`term={GLOSSARY[id].label}`, `gloss={GLOSSARY[id].definition}`) around `GLOSSARY[id].short` (`Pass pro` / `Run block`); then, ranked: `<span data-testid={testId} className="font-dp-mono text-[13px] text-dp-text">{ordinal(rank)} of {of}</span>` + ` · {detail(value)}`; `reason 'volume'`: `<span data-testid={testId}>—</span>` + ` ({floorText})`; `reason 'no-data'`: `—` + ` (no team totals)`. Reads e.g. "Pass pro 7th of 32 · 5.0% sacked   Run block 22nd of 32 · 2.31 yds before contact". The window is already named in the depth caption (unchanged), so no label of its own. `// PROVISIONAL(heuristic): team sack rate and yards before contact stand in for line grades · no per-lineman grading source · a blocking grade per lineman` at the derivation (`buildLineRanks`) and at this render site.
- **DD4 Empty paths.** No window (`careerStats` null) → `buildLineRanks` null → no line. A season whose rows have no `TEAM_*` rows (API-only mode) → every team `no-data` → the line shows two `—` items with "(no team totals)". Absent `abbr` from the table → `no-data`.
- **DD5 Glossary** (`metricGlossary.js`, after `ybcPerAtt`):
  `olPassPro: { label: 'Pass protection rank', short: 'Pass pro', definition: "The team's sacks per dropback (sacks ÷ pass attempts plus sacks, over all its passers) ranked across the league, 1st being the fewest — a proxy for the offensive line, since sacks also reflect the quarterback and the play calls." }`
  `olRunBlock: { label: 'Run blocking rank', short: 'Run block', definition: "The team's yards before contact per carry (rushing yards minus yards after contact, over all its carries) ranked across the league, 1st being the most — a proxy for the offensive line, since it also reflects the scheme and the runner." }`
- **DD6 Cross-repo index (CR-02, same commit).** Invariant: append ` The app reads `TEAM_*` rows' `team`, `pass_att`, `pass_sack`, `rush_att`, `rush_yd`, `rush_yac` as whole-team totals.` App: append `` ; `src/utils/olineRank.js` (`buildLineRanks`) `` — file path in backticks, or `crossRepoIndex.test.js`'s `parseGroups` rejects the group. Keep the index ≤ 14,200 bytes (`crossRepoIndex.test.js`); measure after editing. Data side unchanged here (repo-scoped session) → backlog line (Docs).

## Files

New: `src/utils/olineRank.js`, `src/utils/olineRank.test.js`. Edited: `teams/DepthChart.jsx` (memo + prop), `teams/OffenceFormation.jsx` (`LineRankItem`, `lineRank` prop; header comment adds the line rank), `utils/metricGlossary.js` (DD5), `src/__tests__/olineViewOnly.test.js` (test 9), `teams/DepthChart.test.jsx` (test 8), `docs/cross-repo-registry.md` (DD6), docs below, `.claude/tasks/data-repo-backlog.md`.

## Copied definitions

1. `sackRateOf` and `ybcPerCarryOf` (olineRank.js) copy the `sackRate` and `ybcPerAtt` formulas of `buildWindowStats` (`src/utils/marketWindowStats.js:129,134`); `buildLineRanks` computes both values only through them. Equality test: test 10.
2. `rankTeams` (olineRank.js) copies the ranking rule of `computeLeagueStanding` / `rankMetricsTable` (`src/utils/environment.js`) — it cannot import it because `LOWER_IS_BETTER` is private and shared by Market and Teams. Equality test: test 4. No other copy (DD2's finiteness guards are expressed inside the two helpers): `windowSeasonRows`, `resolvePlayerTeam`, `isTeamAggregateId`, `ordinal`, `DefinitionPopover`, `GLOSSARY` are imported.

## Tests (each: asserts · fails if · red step)

`src/utils/olineRank.test.js` (new). Fixture helper: a season of rows with `TEAM_<T>` rows `{ team: T, stats: {…} }` plus player rows; `window = { kind: 'season', seasons: [2025] }`, `careerStats = { 2025: rows }`.

1. **Pass pro = the team's sacks ÷ (attempts + sacks) from its own totals.** `TEAM_AAA` `{ pass_att: 380, pass_sack: 20 }`; player rows on `AAA`: QB1 `{ pass_att: 300, pass_sack: 10 }`, QB2 `{ pass_att: 100, pass_sack: 15 }`. Asserts `teams.AAA.passPro.value === 0.05` and `volume === 400`. Fails if averaged per QB (≈ 0.081), summed from player rows (25/425), or sacks left out of the denominator (20/380). Red: denominator `s.pass_att` only → fails; restore.
2. **Run block is carry-weighted from team totals.** `TEAM_AAA` `{ rush_att: 100, rush_yd: 450, rush_yac: 200 }`; RB1 `{ rush_att: 80, rush_yd: 400, rush_yac: 150 }`, RB2 `{ rush_att: 20, rush_yd: 50, rush_yac: 50 }` (mean of players 1.5625). Asserts `value === 2.5`, `volume === 100`. Fails on a simple mean of players, on yards per carry, or on yards after contact per carry. Red: `value = s.rush_yac / s.rush_att` → fails; restore.
3. **Direction.** Three teams, each above both floors, with sack rates 0.04 / 0.06 / 0.09 and YBC 2.9 / 2.1 / 2.5: asserts pass-pro ranks 1 / 2 / 3 (lowest = 1st) and run-block ranks 1 / 3 / 2 (highest = 1st), `of` 3 / 3. Fails if either direction is inverted. Red: pass `lowerBetter: false` for pass pro → fails; restore.
4. **Ties ranked like `computeLeagueStanding` (copied-definition equality, names `environment.js` `rankMetricsTable`).** Entries `[['AAA', 2], ['BBB', 1], ['CCC', 2], ['DDD', 3]]`: asserts `rankTeams(entries, false)` deep-equals `rankMetricsTable({ AAA: { proe: 2 }, BBB: { proe: 1 }, CCC: { proe: 2 }, DDD: { proe: 3 } }, ['proe']).proe` and `rankTeams(entries, true)` deep-equals the same table keyed `pace` (`rankMetricsTable(…, ['pace']).pace`) — `proe` is higher-better and `pace` lower-better there; also asserts the literal ranks (`{ DDD: 1, AAA: 2, CCC: 3, BBB: 4 }` higher-better). Fails if ties share a rank, tie order differs from input order, or direction drifts from the original. Red: make `rankTeams` give tied values the same rank → fails; restore.
5. **Floor shows `—`, never a rank.** A team with 99 dropbacks (and one with 74 carries) among 3 eligible: asserts its `rank === null`, `reason === 'volume'`, value kept, and `of.passPro === 3` (not counted). Fails if an under-floor team is ranked or counted in `of`. Red: drop the floor check → fails; restore.
6. **Traded player: each team's figure is its own `TEAM_*` row.** Player row `qbX` `{ team: 'AAA', stats: { pass_att: 418, pass_sack: 23 } }` (his whole season, including games for `BBB`); `TEAM_AAA` `{ pass_att: 435, pass_sack: 32 }`, `TEAM_BBB` `{ pass_att: 360, pass_sack: 27 }`. Asserts AAA value `32/467`, BBB `27/387`, independent of `qbX`'s row (changing it changes nothing). Rule: games count for the team he played them for, because Sleeper's team totals are per game. Fails if player rows are attributed by season team. Red: build totals from player rows grouped by `row.team` → fails; restore.
7. **Missing inputs are `no-data`, never 0.** `TEAM_AAA` without `rush_yac`: `runBlock` `{ value: null, rank: null, reason: 'no-data' }`; `TEAM_BBB` without `pass_sack` but with `pass_att: 300`: pass pro value `0` (Sleeper omits zero keys), ranked. Rows with no `TEAM_*` ids: every `lineRankFor(…, 'AAA')` entry `no-data`; `buildLineRanks({ window: null })` → `null`. Live window `{ kind: 'live', seasons: [2026] }` with `currentSeasonTotals = { complete: true, season: 2026, players: rows2026 }` and a different `careerStats[2025]`: values come from 2026. Fails if a missing `rush_yac` reads as 0 (YBC = yards per carry), or the wrong season is read. Red: (a) in `ybcPerCarryOf` drop `rush_yac` from the finiteness requirement and read `s.rush_yac ?? 0` (the guard itself must change, or `no-data` is returned before the value) → fails; (b) always read `careerStats[max]` → live case fails; restore each.

`src/components/teams/DepthChart.test.jsx` (add):

8. **Line rank renders on the OL area, both oline states.** Using the file's `setup`, pass `careerStats` with `TEAM_*` rows for the chart's team and two others (team ranked 2nd for pass pro, under the carry floor for run block). Asserts within `dc-formation`: `dc-ol-rank-pass` text `2nd of 3`, the line contains `% sacked`; `dc-ol-rank-run` text `—` and the line contains `under 75 carries`, no ordinal in it; with `oline: null` (loading) `dc-ol-rank` still renders; with `careerStats: null` there is no `dc-ol-rank`; caption text unchanged (test 19 stays green). Fails if an under-floor team shows a rank, the line hides while the OL loads, or it renders without a window. Red: render `ordinal(entry.rank ?? 0)` regardless of `reason` → fails; restore.

`src/__tests__/olineViewOnly.test.js` (changed):

9. Extend the PIPELINE import regex to `(nflOline|depthChart|depthChartStats|olineRank)`. Asserts no projection/scoring module imports the line rank. Fails if one does. Red: add `import { buildLineRanks } from './olineRank'` to `src/utils/dynastyScore.js` → fails; restore. (`olineRank.js` imports `isTeamAggregateId` from `teamContext.js`, as `marketWeekly.js` does, so it is not added to the "imports nothing from the PIPELINE" list.)

10. **Copied formulas equal the originals (names `marketWindowStats.js` `buildWindowStats`).** One-season fixture: QB row `{ gamesPlayed: 10, stats: { pass_att: 300, pass_sack: 21 } }` and RB row `{ gamesPlayed: 10, stats: { rush_att: 150, rush_yd: 690, rush_yac: 330 } }` (positions via a `playerMap`), window `{ kind: 'season', seasons: [2025] }`. Asserts `sackRateOf(qb.stats)` equals `buildWindowStats(…).get('qb').rates.sackRate` and `ybcPerCarryOf(rb.stats)` equals `….get('rb').rates.ybcPerAtt` (both `toBeCloseTo(…, 12)`). Fails if either copy drifts from Market's definition. Red: change `sackRateOf`'s denominator to `pass_att` → fails; restore.

Existing tests that must stay green: `metricGlossary.test.js` (DD5 entries: one sentence ending `.`), `crossRepoIndex.test.js` (DD6: site resolves, cap), `depthChart*.test.js`, `PlayerDetailModal.depth.test.jsx`.

## Docs (same change)

- `docs/ui.md` → *Tabs and the Depth chart view*: one sentence after the OL sentence — under the linemen, a team line rank on the depth chart's window: `Pass pro` (team sacks ÷ dropbacks from Sleeper's team totals, lowest = 1st) and `Run block` (team yards before contact per carry, highest = 1st), each `<ordinal> of <N>` with its value; `—` under 100 dropbacks / 75 carries or without team totals; both are proxies (popover). *Depth chart card* inherits it (no extra text).
- `docs/nav/utils.md`: add `olineRank.js` row (exports, `TEAM_*` source, floors, `rankTeams` copy of `environment.js`'s rule, guarded by `olineViewOnly.test.js`).
- `docs/nav/components.md`: `teams/OffenceFormation.jsx` row gains the `lineRank` prop.
- `docs/cross-repo-registry.md`: DD6.
- `.claude/tasks/data-repo-backlog.md` (open section, house format): "CR-02 — the app now reads `TEAM_*` season-totals rows' `team`, `pass_att`, `pass_sack`, `rush_att`, `rush_yd`, `rush_yac` (`src/utils/olineRank.js`). Add those keys to the data side's CR-02 note and a test that `prunePlayerStats` leaves them on `TEAM_*` rows. Found by <commit>. Not blocking (the prune already skips `TEAM_*` rows)."

## Done-definition notes

`npm test`, `npm run lint` (0), `npm run build` clean (pre-existing > 500 kB chunk warning accepted). Paste the `grep -rn "PROVISIONAL(" src/` count before/after (+2). Smoke: team page `/teams/CLE?view=depth` and `/teams/DAL?view=depth` (2026: CLE 11.1 % sack rate ≈ near last, DAL 3.9 % ≈ near first by the planning-time figures) and one pop-up Team tab; popover opens and reads as a proxy; 375 px wraps without overflow; no console errors. Report the figures seen.

## Later

If the line rank proves useful, Market could carry it as a team column; not planned.

## Plan review (2026-12-04, full, opus high)

Log `.claude/reviews/popup-fixes-b-oline-rank.plan-reviewer.md` (measured 20,698 bytes). Flags and triage:
- [mechanical] DD6 App-site group lacked backticks around the path → `crossRepoIndex.test.js` would throw → fixed in DD6.
- [copy] sack-rate and YBC formulas restated from `buildWindowStats` without listing them as copies → fixed: `sackRateOf`/`ybcPerCarryOf` helpers, listed under Copied definitions, equality test 10.
- [mechanical] test 7 red (a) could not trigger through DD2's finiteness guard → fixed: the red step now changes the guard.
Depth unchanged (full); the fixes add no new trigger.

Approved by Anton 2026-12-04 (plan as reviewed, including the TEAM_* totals source and the CR-02 index clause).

## Fix pass 1 (Session 1, from implementation-reviewer on `cd115e9..b0fb858`)

Review log `.claude/reviews/popup-fixes-b-oline-rank.implementation-reviewer.md` (full, opus high). One flag, [untested]: DD4's API-only render state ("—" with "(no team totals)") has no render test. All five declared deviations accepted (`strategy="fixed"` popovers; `RANK_TEXT`; `b0fb858` citation-only; test 7 split; dropback volume re-adds attempts + sacks, pinned by tests 1 and 7). Change exactly this, nothing else:

1. `src/components/teams/DepthChart.test.jsx` — add one `it` after `'line rank sits on the OL area in every oline state; an under-floor team gets no rank'`: `'without team totals both items read — (no team totals)'`. `setup({ careerStats })` with the file's existing `careerStats` (player rows only, no `TEAM_*` rows). Asserts: `dc-ol-rank-pass` text `—` and `dc-ol-rank-run` text `—`; `dc-ol-rank` text contains `(no team totals)` exactly twice and contains neither `under 100 dropbacks` nor `under 75 carries` nor ` of `. Fails if the no-data branch shows the floor text, a rank, or nothing. Red: in `OffenceFormation.jsx` `LineRankItem` (`:158`) swap the ternary to `entry.reason === 'no-data' ? floorText : 'no team totals'` → fails; restore.

No source change. Run `npm test`, `npm run lint`, `npm run build`. No smoke (test only). Commit on `main`, stage by path, do not push.

## Verification

- Implementation: `b3178a1` + `b0fb858` (backlog citation) (Session 2, sonnet). Fix pass 1: `3d6965e` (fix-applier, sonnet; test only).
- implementation-reviewer, full (opus, high) on `cd115e9..b0fb858`: 1 flag — [untested] DD4's no-team-totals render state had no render test → fixed (FP1). Scope: every changed path on the touch list. Five declared deviations accepted (`strategy="fixed"` rank popovers; `RANK_TEXT` = `text-[13px]`; `b0fb858` citation only; test 7 split into three cases; dropback volume re-adds attempts + sacks, pinned by tests 1 and 7). Invariants: view-only (`olineViewOnly` covers `olineRank`), CR-10, CR-16 hold; two `PROVISIONAL(heuristic)` tags (derivation, render); copies `sackRateOf`/`ybcPerCarryOf`/`rankTeams` have equality tests 10 and 4. Cross-repo: data side read — `aggregateWeeks` sums `TEAM_*` keys per team-game with schedule-domain `team`, `prunePlayerStats` skips `TEAM_*`; the CR-02 clause matches; backlog D-92 present, cites `b3178a1`, non-blocking. Log `.claude/reviews/popup-fixes-b-oline-rank.implementation-reviewer.md`.
- Fix-pass re-review, light (sonnet) on `b0fb858..3d6965e`: no flags. Log `.claude/reviews/popup-fixes-b-oline-rank.fixpass1.implementation-reviewer.md`.
- Checks: at `b0fb858` (Session 1) npm test 220 files / 3977 pass · lint 0 · build clean apart from the pre-existing > 500 kB chunk warning · `PROVISIONAL(` 69 → 71; at `3d6965e` (fix-applier) 220 / 3978 pass, lint 0, build clean; Session 1 re-ran `DepthChart.test.jsx` at `3d6965e`: 19/19. Cross-repo index 13,859 / 14,200 bytes.
- Tests: 1–10 per the task file, each seen red by Session 2 with its named mutation; test 7b used a substitute red (return null for a team without a row — the task file named none for that case; it triggers the same missing-team defect). FP1 test seen red under its named mutation (the existing under-floor render test also went red, as expected), then restored.
- Smoke (Session 2 at `b3178a1`, 2026 so far): CLE pass pro 31st of 32 · 11.1% sacked, run block 24th · 2.25 yds before contact; DAL 2nd · 3.9%, 8th · 2.71; Prescott's pop-up Team tab shows the DAL line; popover opens and reads as a proxy on the team page, in the pop-up and at 375 px; 375 px wraps without page overflow. Session 1 recomputed CLE and DAL from served `nfl/season-totals/2026.json` `TEAM_*` rows: identical. FP1 changed no rendered output: no re-smoke.

Signed off by Anton 2026-12-04
