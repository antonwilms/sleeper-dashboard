# Team-tab polish, slice C: the Team-tab Environment card becomes a "this team, this season" snapshot; line of scrimmage behind the tiles

Review depth: full — edits `src/utils/environment.js`, a file listed in docs/cross-repo-registry.md (CR-23 names its `sumRegOff`/`sumRegDef`; this slice touches neither, only `computeLeagueStanding`'s signature, additively), and adds a new live-season read of teamcontext (CR-10's family) in the pop-up. Otherwise view-only: no `projectedPPG`, dynasty score, `factors`, scoring or rescoring change; no domain state, hook, dependency, `playerRows` step, cache TTL or `projectionSnapshot.js` change; App.jsx is not edited (the live season's teamcontext is already loaded).

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. Base: `b1e9920`. Visual change: run the app from `.claude/launch.json` (done-definition step 6) and check (a) the pop-up Team tab for a player on a team in the live season, (b) one who changed teams this season, (c) `/teams/<abbr>?view=depth` and the pop-up depth chart at ≥1180px for the line-of-scrimmage fix; then stop the server.

## Binding (Anton, 2026-12-05 — verbatim)

- The environment stats are shown very weirdly (there is a huge gap between the columns). The bar charts are not helpful at all. We can overhaul that whole environment section. We can also show more data since we have quite a lot of space.
- Accepted 2026-12-05 (Claude.ai proposal): the trend over seasons stays on the Overview heatmap; the Team tab becomes a "this team, this season" snapshot — a grid of stat tiles in groups (Passing, Rushing, Red zone, Game script), each with a value and a tier-coloured league rank. All metrics already computed; nothing new to fetch.
- 2026-12-05 (delegated to Claude.ai): the line of scrimmage crossing the OL photos gets fixed in this slice; the ~1180px inner scroll and name clipping are accepted as is.

The planning brief's metric list adds an **Offense** group (EPA/play, success rate, plays/game, pace); this plan follows that list — five groups.

## Out of scope

The Overview heatmap's content (`OverviewEnvironment.jsx`, `overviewEnvironment.js` — read, not edited), Market filters, the Teams pages, the depth chart beyond D7, Overview team logos (slice D), scoring, App.jsx. `SeriesBars.jsx` itself is not deleted (Teams.jsx, TeamDetail.jsx import it; WeekSlot.jsx imports `VoidBar`).

## Facts checked at planning time (live source at `b1e9920`)

1. **The finding holds.** `EnvironmentSection.jsx` resolves every value over `envAxisSeasons` only; `PlayerDetailModal.jsx:306` builds it as `Object.keys(careerStats).map(Number).sort().slice(-5)` — completed seasons only. Mid-season it shows the last completed season.
2. **The live season is already loaded.** `App.jsx:1437–1446` loads `loadTeamContext(dataSeason + 1)` into `teamContextByYear` (`liveTcSeason = max careerStats key + 1`). Portfolio's offences read it as `teamContextByYear[phase.liveSeason]` gated on `.complete` (`Portfolio.jsx:624–626`).
3. `PlayerDetailModal.jsx` has `phase = seasonPhase(nflState)` (L218) with `phase.liveSeason` (number) and `phase.liveSeasonComplete`; `player.team` is Sleeper's current team (Sleeper domain, `LAR`, `'FA'`). `seasonPhase(null)` returns `null`.
4. `resolvePlayerTeam({ careerStats }, id, season)` = `eraTeam(normalizeTeamForSchedule(careerStats[season][id].team), season)` (`playerTeam.js`). Teamcontext keys are era-accurate (`LA`). `normalizeTeamForSchedule('LAR') = 'LA'`, `('FA') = 'FA'`; `denormalizeTeamForSchedule('LA') = 'LAR'` (`nflStats.js`). `TeamLogo` takes the Sleeper domain only (`sleeperImages.js` `SLEEPER_LOGO_TEAMS`) and renders `null` for an unknown code.
5. `computeTeamSeasonMetrics(games)` (`environment.js:68`) already returns every tile metric: `proe`, `pace`, `successRate`, `rzTdRate`, `epaPerPlay`, `passEpaPerPlay`, `rushEpaPerPlay`, `playsPerGame`, `pointsPerGame`, `defEpaPerPlay`, `pointsAllowedPerGame`, `marginPerGame`, `rzTripsPerGame`.
6. **`LOWER_IS_BETTER` = `new Set(['pace'])`** (`environment.js:136`, not exported), read by `computeLeagueStanding` and `rankMetricsTable`. Consumers and the ids they rank: `overviewEnvironment.js` and `EnvironmentSection.jsx` (`computeLeagueStanding`, SERIES_METRICS); `TeamDetail.jsx:195` (`computeLeagueStanding`, `['proe','pace','successRate','epaPerPlay']`); `Market.jsx:379` (`buildLeagueRankTable`, FILTER_METRICS); `weeklyMatchupColumns.js:37` (`rankMetricsTable`, `['pace','proe']`); **`Portfolio.jsx:636` (`rankMetricsTable`, `[…, 'defEpaPerPlay', 'pace']`)** — `TeamOffences.jsx` colours `defRank` with `invert` because rank 1 is the worst defence (its header comment L19–20 says so). Teams.jsx ranks nothing (`buildTeamMetricsTable` only). `olineRank.js` copies the rule, not the set.
7. **Overview heatmap** (`overviewEnvironment.js`): value = `computeTeamSeasonMetrics(getTeamSeasonRows(loaded, team))[id]`, rank/n = `computeLeagueStanding(loaded, id, team)`, team = `resolvePlayerTeam`, gated on `loaded.complete`. Cell text = `SERIES_METRIC_META[id].format(value)` + ` #rank`; `data-rank`, `title="<ordinal> of <n>"`.
8. `metricGlossary.js` has `proe`, `pace`, `successRate`, `rzTdRate`; it lacks the nine team ids below. `metricGlossary.test.js` test 1 requires every entry's definition to end with `.` and contain no `. `.
9. Tier helpers: `TIER_TEXT` (`dp/tierScale.js`), `finishBand` (`utils/overviewPerformance.js:82`, ≤12 `top12`, ≤24 `top24`, else `rest`). Slice B's raised tile: `rounded-[10px] border border-dp-border-raised bg-dp-chip`; `RANK_TEXT = 'text-[13px]'` (`dp/typeScale.js`).
10. **Line of scrimmage** (`OffenceFormation.jsx:308`): an absolutely positioned dashed `div` at `top-[24px]` with no z-index. Every skill `SlotBlock` root (L159) and the OL wrapper (L323) are `relative z-10` with opaque `bg-dp-chip` tiles, so the line already paints **beneath** every tile. It is visible only in gaps, and the OL row's gaps are the only ones at photo height: `gap-1.5` (6px) between 32px OL photos. So the line shows as dashes between each lineman's photo, which reads as a line through the OL photos. The OL row's wrapper has no background. No test pins the line. (Corrected after plan review: the first draft wrongly said the line paints over the skill tiles.)
11. Tests pinning today's layout: `PlayerDetailModal.environment.test.jsx` (Slice 4c describe, 8 tests), `PlayerDetailModal.overview.test.jsx` "Environment (11)" test 1, `seriesBarsColourRegression.test.js` test 1 (requires `<SeriesBars` in EnvironmentSection), `PlayerDetailModal.depth.test.jsx:147` (`env-title` follows the depth block — kept).

## Design decisions (fixed)

### D1 — Which season, which team (`src/utils/teamSnapshot.js`, new, pure, view-only)
```js
export function pickSnapshotSeason({ careerStats, teamContextByYear, playerId, envAxisSeasons, currentTeam })
// → { season: number, team: string /* era-accurate teamcontext key */, live: boolean } | null
```
1. **Live branch**, taken only when all hold: `dataSeason = deriveDataSeason(careerStats)` is non-null and `liveSeason = dataSeason + 1`, exactly the key App.jsx:1441 loads; `teamContextByYear?.[liveSeason]?.complete === true`; `team = eraTeam(normalizeTeamForSchedule(currentTeam), liveSeason)` is non-null; `getTeamSeasonRows(loaded, team)` is non-null (so `'FA'` and a team missing from the pack fall through). → `{ season: liveSeason, team, live: true }`.
2. **Completed branch** (today's fallback): `envAxisSeasons` newest → oldest, the first season where `resolvePlayerTeam({ careerStats }, playerId, season)` is non-null, `teamContextByYear[season]?.complete === true`, and `getTeamSeasonRows` is non-null. → `{ season, team, live: false }`.
3. Else `null`.

**Why `player.team` for the live season:** `careerStats` has no live-season row, and `resolvePlayerTeam`'s season grain needs one. `player.team` is the current team; the same `normalizeTeamForSchedule` → `eraTeam` chain `resolvePlayerTeam` applies maps it to the teamcontext key (`eraTeam` is the identity for any live season; applying it keeps one chain). For a player traded mid-season, the card shows his **new** team's season-to-date — the team whose environment he plays in now, which the snapshot is for. When the current team cannot be resolved in the live pack, the card falls back to branch 2 rather than guessing.

**Why `dataSeason + 1`, not `phase.liveSeason`** (changed after plan review): in the pre-rollover window `nflState.season` is already S+1 while `careerStats` still ends at S−1. App then loads the complete pack for S, and keying on `phase.liveSeason` would miss it and show S−1. `dataSeason + 1` is always the season App loads, so the card shows the newest season that exists. In that window `player.team` may already reflect an offseason move. The card then shows the new team's season S, which is accepted: it is the team he plays for now. `phase` is used only for the label (D4).

### D2 — The tiles (`teamSnapshot.js`)
```js
export const SNAPSHOT_GROUPS = [
  { id: 'passing',    label: 'Passing',     metrics: ['passEpaPerPlay', 'proe'] },
  { id: 'rushing',    label: 'Rushing',     metrics: ['rushEpaPerPlay'] },
  { id: 'offense',    label: 'Offense',     metrics: ['epaPerPlay', 'successRate', 'playsPerGame', 'pace'] },
  { id: 'redZone',    label: 'Red zone',    metrics: ['rzTripsPerGame', 'rzTdRate'] },
  { id: 'gameScript', label: 'Game script', metrics: ['pointsPerGame', 'pointsAllowedPerGame', 'marginPerGame', 'defEpaPerPlay'] },
]
export function buildTeamSnapshot({ loaded, team })
// → { groups: [{ id, label, tiles: [{ id, value, rank, n, median }] }] }
```
- `metrics = computeTeamSeasonMetrics(getTeamSeasonRows(loaded, team))`, computed once. Per tile: `value = metrics[id] ?? null`. When `value == null`: `rank`, `n`, `median` are `null`. Otherwise `{ median, rank, n } = computeLeagueStanding(loaded, id, team, DEFENSE_LOWER_IS_BETTER.has(id) ? { lowerIsBetter: true } : undefined)`.
- **Formats, defined once** — `export const SNAPSHOT_FORMAT`: for the four `SERIES_METRICS` ids, `SERIES_METRIC_META[id].format` (referenced, not copied); `epaPerPlay`, `passEpaPerPlay`, `rushEpaPerPlay`, `defEpaPerPlay` → `v => \`${v >= 0 ? '+' : ''}${v.toFixed(3)}\`` (today's `fmtEpa`, moved here once); `playsPerGame`, `pointsPerGame`, `pointsAllowedPerGame`, `rzTripsPerGame` → `v.toFixed(1)`; `marginPerGame` → `${v >= 0 ? '+' : ''}${v.toFixed(1)}`.
- **Volume notes** — `export const VOLUME_NOTE` for the Game-script tiles whose fantasy meaning is not obvious (verbatim):
  - `pointsAllowedPerGame`: `1st = fewest allowed: a stingy defense means fewer shootouts, so less catch-up passing.`
  - `marginPerGame`: `1st = biggest winning margin: teams that lead run more late, which helps backs and costs receivers volume.`
  - `defEpaPerPlay`: `1st = the most efficient defense: fewer shootouts and less catch-up passing for his offense.`
- Module header: view-only, never feeds projection or scoring; one derivation shared with the Overview heatmap (`computeTeamSeasonMetrics` + `computeLeagueStanding`); `teamContextViewOnly.test.js` guards the pipeline side.

### D3 — Rank direction: a local set, `LOWER_IS_BETTER` unchanged
`DEFENSE_LOWER_IS_BETTER = new Set(['pointsAllowedPerGame', 'defEpaPerPlay'])` in `teamSnapshot.js`. **Not added to `LOWER_IS_BETTER`**, because Portfolio ranks `defEpaPerPlay` through `rankMetricsTable` (fact 6). Adding it would reverse `defRank` and flip the DEF EPA ALL colours in My Team's offences table. `pointsAllowedPerGame` stays local with it so that both of this card's defense directions are declared in one place. Pace keeps coming from the shared set, the same direction the heatmap uses.

**`environment.js` change (the only one):** `computeLeagueStanding(loaded, metricId, team, { lowerIsBetter } = {})`, with `const lowerBetter = lowerIsBetter ?? LOWER_IS_BETTER.has(metricId)`. When the argument is omitted, behaviour is byte-identical for every existing caller. Update the JSDoc line. Nothing else in the file changes.

### D4 — `EnvironmentSection.jsx` rewrite
Props: `{ careerStats, teamContextByYear, playerId, envAxisSeasons, phaseLiveSeason, phaseLiveSeasonComplete, currentTeam }` (the two `phase*` props feed the label only). Memoise `pickSnapshotSeason(...)` and then `buildTeamSnapshot({ loaded: teamContextByYear[pick.season], team: pick.team })`.

**The card title moves in here.** Delete the `env-title` div from `PlayerDetailModal.jsx`; the outer card div stays there. EnvironmentSection renders:
```
<div data-testid="env-title" className="text-[13px] font-semibold text-dp-text mb-3.5 flex flex-wrap items-center gap-x-2 gap-y-1">
  <DefinitionPopover term="Environment" scope="Display only" gloss="Never feeds projection or dynasty score — league context, regular season only, components recomputed per season." strategy="fixed">Environment</DefinitionPopover>
  {pick && <span data-testid="env-header" className="inline-flex items-center gap-1.5 font-normal text-dp-text-2">
    <TeamLogo team={code} size={16} />{code} · {seasonLabel}</span>}
</div>
```
- `code = denormalizeTeamForSchedule(pick.team)`, the Sleeper domain, so the logo resolves (`LA` → `LAR`). An era code such as `OAK` shows no logo, which is graceful.
- `seasonLabel = pick.live && pick.season === phaseLiveSeason && !phaseLiveSeasonComplete ? \`${pick.season} so far\` : String(pick.season)`, so a finished season loaded before the rollover is never labelled "so far".
- The popover props are slice A's, verbatim.

**Degraded:** `pick == null` renders the title (no header) plus a `DegradedBlock kind="not-yet-accruing"` whose text names the real reason (changed after plan review): when his team resolves in no `envAxisSeasons` season (`resolvePlayerTeam`, today's `hasAnySeason` gate) and branch 1 has no team either, today's text (`No seasons in the last N loaded league seasons (…) for this player.`); otherwise — a team resolves but no season's load is `complete` or carries it — `No complete team data loaded for his seasons.`

**Body — groups and tiles.** Layout *constraints*: tiles fill the card width; no fixed-width column pushes a value to the far edge; no overlap; one column of groups below `md`, wrapping cleanly. Starting layout, which Session 2 tunes live (class values only; report any change):
- Outer: `<div data-testid="env-groups" className="grid gap-x-6 gap-y-4 md:grid-cols-2">`. The left column is a `flex flex-col gap-4` of Passing, Rushing and Red zone; the right column is the same, holding Offense and Game script. The two column lists are a component-local constant, with group content from `SNAPSHOT_GROUPS`.
- Group: `<section data-testid="env-group-<id>">`, then a label `<div className={\`${MICRO_LABEL} text-dp-muted mb-1.5\`}>` showing the group label, then `<div className="grid grid-cols-2 gap-2">` with the tiles.
- Tile: `<div data-testid="env-tile-<id>" className="rounded-[10px] border border-dp-border-raised bg-dp-chip px-3 py-2 min-w-0">`. It contains:
  1. Label `<div className="text-xs text-dp-text-2 truncate"><DefinitionPopover term={GLOSSARY[id].label} gloss={GLOSSARY[id].definition} strategy="fixed">{GLOSSARY[id].label}</DefinitionPopover></div>`.
  2. Value row `<div className="mt-1 flex items-baseline gap-2">`. The value is `<span data-testid="env-value-<id>" className="font-dp-mono text-[17px] font-semibold text-dp-text leading-none">`: `SNAPSHOT_FORMAT[id](value)`, or `—` when `value == null`. When `rank != null` the value is followed by `<span data-testid="env-rank-<id>" title={tip} className={\`font-dp-mono ${RANK_TEXT} font-semibold ${TIER_TEXT[finishBand(rank)]}\`}>{ordinal(rank)}</span>`.
  - With no value there is **no rank element**.
- `tip = \`${ordinal(rank)} of ${n} · league median ${SNAPSHOT_FORMAT[id](median)}\`` + (`VOLUME_NOTE[id]` ? `` ` · ${VOLUME_NOTE[id]}` `` : ''). A plain `title` follows slice A D1's rank exception: the label already carries the one click target. Visible text never contains "of N".
- **Tier colour on a team rank:** slice B D6 kept line ranks neutral; this card's tier colour is Anton's accepted proposal (binding bullet 2). `LineRankItem` is unchanged.
- **Neutral exception (Anton, 2026-12-05: "Keep uncoloured"):** `teamSnapshot.js` exports `NEUTRAL_RANK = new Set(['pointsAllowedPerGame', 'marginPerGame', 'defEpaPerPlay'])`; those ranks render `text-dp-text-2` instead of a tier class. A 1st there is good for the team but cuts or shifts his volume (`VOLUME_NOTE`), and a back and a receiver read it in opposite directions — the same reason `TeamOffences.jsx` leaves MARGIN and PTS ALLOWED uncoloured (L21–23). The tooltip still carries the rank, median and note.
- Remove: the `SeriesBars` import, `SERIES_METRICS`/`SERIES_METRIC_META`/`computeTeamSeasonMetrics`/`computeLeagueStanding`/`getTeamSeasonRows`/`resolvePlayerTeam` imports that are no longer used, `fmtEpa`, the rows/median/rank columns, and the Splits block. Add imports: `TeamLogo` (`./SleeperImages`), `MICRO_LABEL`/`RANK_TEXT` (`./typeScale`), `TIER_TEXT` (`./tierScale`), `finishBand` (`../../utils/overviewPerformance`), `GLOSSARY`, `ordinal`, `denormalizeTeamForSchedule`, and the `teamSnapshot.js` exports. **No threshold literal** in the file.
- Rewrite the header comment: Team-tab snapshot, one season (live when complete, else newest completed), groups, ranks shared with the heatmap. Drop the 4c axis story.

### D5 — `PlayerDetailModal.jsx` wiring
In the Team panel: delete the `env-title` div and keep the card div (`bg-dp-card … px-5 py-[18px]`). Pass `phaseLiveSeason={phase?.liveSeason ?? null}`, `phaseLiveSeasonComplete={phase?.liveSeasonComplete === true}`, `currentTeam={player.team}`. `envAxisSeasons` stays: it is still the completed fallback's axis and the Overview heatmap's input. The `DefinitionPopover` import stays (other uses in the file).

### D6 — Glossary (`metricGlossary.js`)
Add these entries, in the file's voice (team metrics say "his team"; one sentence; ends with `.`; no `. `):
- `epaPerPlay`: `{ label: 'EPA per play', short: 'EPA/play', definition: 'Expected points added per offensive play: how much each of his team\'s plays raised or lowered its expected score, on average.' }`
- `passEpaPerPlay`: `{ label: 'Pass EPA per play', short: 'Pass EPA/play', definition: 'Expected points added per pass play by his team, on average.' }`
- `rushEpaPerPlay`: `{ label: 'Rush EPA per play', short: 'Rush EPA/play', definition: 'Expected points added per run play by his team, on average.' }`
- `playsPerGame`: `{ label: 'Plays per game', short: 'Plays/G', definition: 'Offensive plays his team ran per game.' }`
- `pointsPerGame`: `{ label: 'Points per game', short: 'Pts/G', definition: 'Points his team scored per game.' }`
- `pointsAllowedPerGame`: `{ label: 'Points allowed per game', short: 'Pts allowed/G', definition: 'Points his team\'s defense allowed per game.' }`
- `marginPerGame`: `{ label: 'Margin per game', short: 'Margin/G', definition: 'Points scored minus points allowed per game, so positive means his team usually led.' }`
- `rzTripsPerGame`: `{ label: 'Red-zone trips per game', short: 'RZ trips/G', definition: 'Drives per game on which his team reached the opponent\'s 20-yard line.' }`
- `defEpaPerPlay`: `{ label: 'Defense EPA allowed', short: 'Def EPA', definition: 'Expected points his team\'s defense allowed per play, so lower means a stronger defense.' }`

Before adding, grep `GLOSSARY` keys for collisions: none of these ids exists at `b1e9920`. Extend `metricGlossary.test.js` test 1's id set with every `SNAPSHOT_GROUPS` metric, so a tile without an entry fails. The test file imports `SNAPSHOT_GROUPS`.

### D7 — Line of scrimmage stops at the OL block (`OffenceFormation.jsx`)
**First, reproduce.** Before editing, Session 2 screenshots `/teams/<abbr>?view=depth` at 1180px and zooms on the OL row. It confirms that the defect is fact 10's dashes in the 6px gaps between the linemen's photos. If what is visible is anything else (the line over a tile, or a line through a photo itself), stop and report; do not apply the change below.

**Change.** The OL cards' flex row (`<div className="flex flex-wrap justify-center gap-1.5 dpwide:flex-nowrap">`, the `olStatus ?? (…)` branch) gains `data-testid="dc-ol-row"` and `dpwide:bg-dp-card-quiet` (the formation card's own ground, so it reads as empty field). The line then runs behind the whole OL block: it meets the block's edges from both sides and never shows between the linemen. The line div gains only `data-testid="dc-scrimmage"`; its classes and `top-[24px]` stay. Stacked layout (below 1180px) has no line and gets no background. One shared component, so both surfaces change. Update the comment on the line ("through the linemen's photos") to say it runs behind the OL block.

If, live, the OL row's box is wider than its cards, the masked band extends past the outer linemen. If that looks like a gap in the line, Session 2 reports it with a screenshot and does not change the band.

## Files

- `src/utils/teamSnapshot.js` — **new** (D1–D3).
- `src/utils/environment.js` — `computeLeagueStanding` optional 4th arg (D3).
- `src/components/dp/EnvironmentSection.jsx` — rewrite (D4).
- `src/components/dp/PlayerDetailModal.jsx` — wiring (D5).
- `src/utils/metricGlossary.js` — nine entries (D6).
- `src/components/teams/OffenceFormation.jsx` — D7.
- Tests below; docs below.

## Provisional tags

None added or removed (the card renders `—` for a missing value, no fabricated fallback, and the old card had no tag). Paste the `grep -rn "PROVISIONAL(" src/` count in the hand-back: it must be unchanged.

## Copied definitions

None. Formats for the four series metrics reference `SERIES_METRIC_META[id].format`. Tier thresholds come from `finishBand`. Values and ranks go through the heatmap's own helpers. The EPA format moves out of `EnvironmentSection.jsx` into `teamSnapshot.js` and is not duplicated.

## Tests

Red steps are temporary and reverted. Fixtures extend the existing `PlayerDetailModal.environment.test.jsx` ones. New live fixtures add `nflState: { season: '2026', season_type: 'regular', week: 10 }` to the context, and `teamContextByYear[2026]` (`complete: true`) holds three or more teams with crafted, mutually distinct values per metric.

### Updated existing tests (each listed; none deleted silently)

- **U1** `PlayerDetailModal.environment.test.jsx` "pace ranks a fast team correctly": re-target to `env-rank-pace`. With no `nflState` the card shows 2025 DEN; assert text `1st`, title starting `1st of 3`. Red: drop `pace` from `LOWER_IS_BETTER` and see 3rd.
- **U2** same file, "success rate ranks the SAME team worst": `env-rank-successRate` reads `3rd`, title starting `3rd of 3`. Red: reverse the comparator in `computeLeagueStanding`.
- **U3** same file, "display-only wording lives in the title popover": unchanged assertions. `env-title` now comes from EnvironmentSection; still green. Red: delete the `scope` prop.
- **U4** same file, "def EPA allowed shows a direction note": replace. `env-rank-defEpaPerPlay`'s `title` contains `VOLUME_NOTE.defEpaPerPlay`, and the visible panel text does not contain `fewer shootouts`. Red: render the note as visible text.
- **U5** same file, "team never resolves → DegradedBlock": unchanged (`noEnv`, no `nflState`). Add: `env-header` is absent. Red: render the header with `pick == null`.
- **U6** same file, "the per-season team line is gone": keep as is.
- **U7** `PlayerDetailModal.overview.test.jsx` "Environment (11)" test 1: re-target the Team-tab side to the tiles. For each SERIES_METRICS id, the heatmap cell's text before ` #` equals `env-value-<id>`'s text, the cell's `data-rank` equals `env-rank-<id>`'s ordinal number, and the cell's `title` is the prefix of `env-rank-<id>`'s `title` (`<ordinal> of 4`). Asserts one derivation; fails on a second one. Red: in `buildTeamSnapshot` rank `pace` with `{ lowerIsBetter: false }`.
- **U8** `seriesBarsColourRegression.test.js` test 1: replace with "dp/EnvironmentSection.jsx no longer renders SeriesBars". Assert the source does not match `/SeriesBars/`, and keep the Teams/TrendCell tests. Update the header comment: EnvironmentSection was a caller until slice C. Red: re-add the import.
- `PlayerDetailModal.depth.test.jsx:147` (`env-title` follows `dc-depth-block`): no edit expected; must stay green.
- Session 2 greps `src/**/*.test.*` for `Splits`, `Off EPA / play`, `Plays / game`, `Own def`, `League median`, `env-title`. Any other hit that pins the old layout is updated to the new testids and listed in the hand-back.

### New tests

- **N1** (environment test file) **live season shown.** With a complete 2026 pack and `nflState` 2026 regular, `env-header` reads `DEN · 2026 so far`, and `env-value-proe` equals `SERIES_METRIC_META.proe.format` of the 2026 DEN value. With `teamContextByYear[2026]` `{ complete: false, teams: {} }`, and separately with the key absent, the header reads `DEN · 2025` and values are 2025's. Asserts the live/completed choice; fails if the card keeps reading `envAxisSeasons` only. Red: force branch 1 off in `pickSnapshotSeason`. Pre-rollover case: `nflState` `{ season: '2027', season_type: 'off' }`, careerStats ending 2025, complete 2026 pack → header `DEN · 2026` (no "so far"); fails if branch 1 keys on `phase.liveSeason` (red: key on it) or the label ignores the season match.
- **N2** **changed teams.** `playersMap.wrTrd.team = 'NYJ'` (careerStats 2025 says DEN) with NYJ in the 2026 pack: the header reads `NYJ · 2026 so far` and `env-value-pointsPerGame` is NYJ's 2026 value. Fails if the live branch resolves the team from `careerStats`. Red: use `resolvePlayerTeam(…, dataSeason)` in branch 1.
- **N3** **Sleeper→teamcontext domain.** `team: 'LAR'` with pack key `LA`: the snapshot shows LA's values, and the header text is `LAR · 2026 so far`. Fails if `normalizeTeamForSchedule` is skipped. Red: drop it.
- **N4** **FA / missing team falls back.** `team: 'FA'` with a complete 2026 pack: the header reads `DEN · 2025`. Fails on a guessed or empty live snapshot. Red: drop the `getTeamSeasonRows` non-null check.
- **N5** (`src/utils/teamSnapshot.test.js`) **every tile's value and rank.** Build the 2026 pack. For every metric in `SNAPSHOT_GROUPS`, `buildTeamSnapshot` `value` equals `computeTeamSeasonMetrics(pack.teams.DEN.games)[id]`, and `rank` equals a hard-coded expected ordinal from the crafted fixture. The fixture makes DEN the **lowest** on `pace`, `pointsAllowedPerGame` and `defEpaPerPlay` (each `rank 1`) and the lowest on `pointsPerGame` (`rank n`). Fails if any direction is wrong or a value is re-derived. Red: empty `DEFENSE_LOWER_IS_BETTER`.
- **N6** (`teamSnapshot.test.js`) **groups cover exactly the planned 13 metrics, in order.** Deep-equal on `SNAPSHOT_GROUPS`, and every id has a `SNAPSHOT_FORMAT` function. Fails on a dropped or extra tile. Red: remove `rzTripsPerGame`.
- **N7** (`EnvironmentSection.test.jsx`, new, renders the component directly) **tier classes at 12/13/24/25.** A 26-team pack where `pointsPerGame` is strictly ordered; render with the subject team at rank 12, 13, 24, 25. `env-rank-pointsPerGame` has `TIER_TEXT[finishBand(r)]`, and the literals are checked too: 12 → `text-dp-scale-5`, 13 → `text-dp-scale-4`, 24 → `text-dp-scale-4`, 25 → `text-dp-muted`. Fails on a copied or wrong threshold. Red: `finishBand(rank + 1)`.
- **N7b** (same file) **game-script ambiguity stays neutral.** `env-rank-marginPerGame`, `-pointsAllowedPerGame`, `-defEpaPerPlay` carry `text-dp-text-2` and no `text-dp-scale-*`/`text-dp-muted` tier class; `env-rank-pointsPerGame` carries a tier class. Fails if a volume-ambiguous rank is painted as a verdict. Red: empty `NEUTRAL_RANK`.
- **N8b** (same file) **degraded reason.** Team resolves in 2025 but every pack is `{ complete: false, teams: {} }`: text `No complete team data loaded for his seasons.`, not `No seasons in the last`. Fails on the wrong reason. Red: always render today's text.
- **N8** (same file) **missing metric.** A pack whose games lack `def.pointsAllowed`: `env-value-pointsAllowedPerGame` and `env-value-marginPerGame` read `—`, and `env-rank-pointsAllowedPerGame` is absent. Fails on a `0.0` or a rank for a null. Red: render `0` for null.
- **N9** (same file) **old layout gone; "of N" only in the tooltip.** The container has no `Splits` text (SeriesBars has no testid at `b1e9920`; its absence is guarded by U8's source check). `textContent` does not match `/ of \d+/`, and every `env-rank-*` `title` matches `/^\d+(st|nd|rd|th) of \d+ · league median /`. Red: append `of N` to the visible rank.
- **N10** (`environment.test.js`) **shared direction unchanged; override is local.** (a) `computeLeagueStanding(loaded, 'defEpaPerPlay', team)` without the 4th arg ranks the highest EPA 1st, as today. (b) With `{ lowerIsBetter: true }` it ranks the lowest 1st. (c) `rankMetricsTable(buildTeamMetricsTable(loaded), ['defEpaPerPlay'])` ranks the highest EPA 1st (Portfolio's input). Fails if `defEpaPerPlay` or `pointsAllowedPerGame` is added to the shared `LOWER_IS_BETTER`. Red: add `defEpaPerPlay` to `LOWER_IS_BETTER` and see (a) and (c) fail.
- **N11** (`metricGlossary.test.js`) the D6 extension of test 1, plus a pin `GLOSSARY[id].label` for the nine new ids. Red: delete `rzTripsPerGame`'s entry.
- **N12** (`OffenceFormation.test.jsx`) **OL block masks the line.** `dc-ol-row` has class `dpwide:bg-dp-card-quiet`, and `dc-scrimmage` exists. The before and after screenshots are the real gate. Fails if the OL row is transparent, which lets the dashes show between the linemen's photos. Red: remove the class.
- `teamContextViewOnly.test.js`: unedited, stays green (`teamSnapshot.js` is view-only and not in `PIPELINE`).

## Docs (same change)

- `docs/ui.md` → *Environment (dp-v2 Slice 4c)*: rewrite to describe the current card (state-of-now, no history). It is one season: `dataSeason + 1` (the season App loads live) when that teamcontext load is `complete` and the player's current Sleeper team resolves in it (`so far` only while it is the in-progress `nflState` season); otherwise the newest completed season on `envAxisSeasons` with a resolved team and a complete load. The header is logo, team and season (`so far` while live). There are five groups of tiles, each tile's value and league rank tier-coloured by `finishBand`, with "of N", the median and, for game-script tiles, the volume note in the hover. Defense ranks are lower = 1st, declared locally, and the shared `LOWER_IS_BETTER` is unchanged and why. Values and ranks match the Overview heatmap (same helpers). Graceful absence is `DegradedBlock(not-yet-accruing)`. Drop the splits paragraph and the axis paragraph's bar language. Keep the formulas list (still true).
- `docs/ui.md` L318/L324: the Team-tab line is unchanged; the Overview "Environment the loaded league seasons (completed only)" stays true.
- `docs/ui.md` → *Systems* (L527 and L583): `SeriesBars` consumers are now the teams surfaces only. The `'signed'` mode's "first real consumer" sentence becomes a statement of today's signed consumer, TeamDetail's cards. Session 2 checks against source.
- `docs/ui.md` Teams-index paragraph (L251): "`LOWER_IS_BETTER` set (still exactly `{'pace'}`)" stays true; no edit.
- `docs/ui.md` depth paragraph (L301): the line of scrimmage runs behind the OL block and is not visible between the linemen.
- `docs/nav/components.md`: `dp/EnvironmentSection.jsx` row rewritten (props, snapshot, testids `env-title`/`env-header`/`env-group-*`/`env-tile-*`/`env-value-*`/`env-rank-*`); `dp/SeriesBars.jsx` row drops EnvironmentSection and the regression-guard clause becomes "EnvironmentSection no longer renders it".
- `docs/nav/utils.md`: new `teamSnapshot.js` row; `environment.js` row notes `computeLeagueStanding`'s optional `lowerIsBetter`; `metricGlossary.js` row if it enumerates consumers.
- `docs/signal-registry.md`: no change (no new signal or source; Session 2 confirms the existing teamcontext row does not enumerate the pop-up's metrics, and updates it if it does).
- `docs/cross-repo-registry.md`: no change (no new coupling; CR-23's named functions untouched).
- Docs must pass `docsAvailabilityClaims.test.js` (mechanism, never "is populated today").

## Done-definition notes

- Contract tests: `factorsSchema`/`statKeysContract` untouched; run the full suite.
- PROVISIONAL inventory unchanged; paste the count.
- No backlog line expected for the data repo.
- Visual check (hand-back reports what was seen):
  1. Team tab, live season loaded: header `<logo> <TEAM> · <season> so far`; five groups; values beside labels, no gap; ranks coloured; tooltips show "of N · league median …".
  2. A player who changed teams: the new team.
  3. Below `md` (375px): groups stack, tiles 2-up, no horizontal scroll.
  4. `/teams/<abbr>?view=depth` and the pop-up depth chart at 1180px and 1440px, before and after screenshots: no dashes between the linemen; the line still visible across the rest of the field.
  5. Measure the card at 1440px: `env-groups` width vs card content width (no large empty band), and confirm no two `env-tile-*` rects overlap. Record both numbers.

## What to check in the app (for the sign-off request)

- Open a player in the pop-up, then go to the Team tab. Environment shows his team and `2026 so far`, with tiles under Passing / Rushing / Offense / Red zone / Game script.
- Hover a rank: you see "of 32", the league median and, on the game-script tiles, what the rank means for his volume.
- Open a player who moved teams this year: it shows the new team.
- Team page, Depth chart: the dashed line no longer runs through any player photo.

## Later slices

- **D** — Overview Performance with team logos; derive the player's own seasons, not `envAxisSeasons`.

## Plan review

Round 1 (plan-reviewer, full, opus/high, 2026-12-05): 4 flags.
- `FLAG [mechanical]`: the line-of-scrimmage paint order was misdiagnosed. The skill tiles and the OL wrapper are already `relative z-10`, so `isolate` + `-z-10` changes nothing → **fixed.** I confirmed L159 and L323. Fact 10 is rewritten: the visible defect is the dashes in the gaps between the OL photos. D7 now masks the OL row with the formation ground, and Session 2 must reproduce the defect first and stop if it differs. N12 is re-targeted.
- `FLAG [edge-case]`: the degraded block gave the wrong reason when a team resolves but no load is complete → **fixed.** D4 now uses two texts; N8b added.
- `FLAG [edge-case]`: in the pre-rollover window `phase.liveSeason` misses the season App loads → **fixed.** Branch 1 keys on `deriveDataSeason + 1`; `phase` feeds only the "so far" label; a pre-rollover case is added to N1.
- `FLAG [strategy]`: tier colour paints volume-ambiguous game-script ranks as verdicts → **fixed.** Points allowed, margin and def EPA ranks render neutral (TeamOffences precedent); N7b added. Anton confirmed 2026-12-05: "Keep uncoloured".

None of the fixes adds a `full` trigger; depth stays full. Round 2 not run.


Approved by Anton 2026-12-05.

## Verification

Implementation: `1034b95` (Session 2, sonnet), diff `5ec2666..1034b95`, 18 files.

Review: implementation-reviewer, depth full (opus/high), 1 round, 0 flags (§1–§4 clean; log `.claude/reviews/team-tab-polish-c.implementation-reviewer.md`). No fix pass needed.
- Deviations, accepted: tile labels wrap (`leading-snug [&_button]:text-left`) instead of `truncate` — three labels clipped at 375px; EnvironmentSection keeps the `resolvePlayerTeam` import (D4's degraded-reason rule needs it); `computeLeagueStanding` JSDoc metricId wording widened; `docs/signal-registry.md` teamcontext row updated (it enumerated the pop-up's metrics); docs/ui.md section heading kept; pop-up depth "before" screenshots emulated by forcing the OL row transparent (the /teams "before" shots are real).
- Red-step substitutes, accepted: N1 incomplete/absent case (removed both branch-1 gates); N1 pre-rollover (a) keyed on a passed-in phase season, since the util has no phase input.
- Red-step gap closed by Session 1: N10b ("with lowerIsBetter ranks the lowest 1st") was not shown red by Session 2. Session 1 applied `const lowerBetter = LOWER_IS_BETTER.has(metricId)` in `computeLeagueStanding`: 1 failed (N10b) | 41 passed; restored, 42/42.
- Line of scrimmage: Session 2 reproduced fact 10 first (dashes only in the 6px gaps between OL cards); after the fix, OL row 384px = 5×72 + 4×6, no overhang.
- Smoke: 1440px env-groups 1267.4 vs card 1267, 13 tiles, 0 overlaps; 375px tiles 2-up, no horizontal scroll. Gibbs "DET · 2026 so far"; Tyler Conklin (LAC 2025) "DET · 2026 so far".

Checks re-run by Session 1 at `1034b95`: `npm test` 4040/4040 · `npm run lint` 0 problems · build clean except the >500 kB chunk warning present at base. PROVISIONAL count 69, unchanged. No cross-repo registry change, no backlog lines.

Signed off by Anton 2026-12-05
