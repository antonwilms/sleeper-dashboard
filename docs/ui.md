Deep reference for Market, Portfolio, the player detail pop-up, and shared UI components. (The
Player Explorer this doc used to also cover was retired in 1b Slice viii — see master-plan §6a.)

## Features

### Persistent session

Username and league selection are saved to `localStorage`. On return visits the app skips the username form and loads straight into the last league. A sticky header bar shows avatar, display name, and league name with a **Switch** link.

The app is dark-only (dp-v2 Slice 0). `.dark` is set unconditionally in `index.html`; there is no toggle and `localStorage['theme']` is no longer read.

The header's tooltips toggle and the underlying `Tooltip`/`TooltipContext` subsystem were removed
entirely in 1b Slice viii — the old design wasn't worth keeping as-is, and it returns as a designed
feature in a future slice rather than being kept half-wired.

### League selection

Enter a Sleeper username to fetch all leagues for the current season. Each league card shows scoring format (PPR / Half PPR / Standard), team count, and status.

### Navigation & surfaces

The app uses a persistent nav shell (`AppShell`) with a **desktop left rail** (`NavRail`, grouped since the Dynasty Portfolio redesign — 1b Slice i) and a **mobile bottom tab bar** (`BottomTabBar`, flat, capped at 5). Rail groups: **MANAGE** (This week, My Team, Market, Teams) · **LEAGUE** (Standings, Schedule, Rosters) (`navItems.js` `NAV_GROUPS`, lines 39-42; the tab bar's flat list is `PRIMARY_NAV`, lines 8-13). **The ACT group (Trade desk, Draft board) was removed in dp-v2 Slice 5a** — both members are gated placeholders, and a rail group with a dead third undermined the rest of it; their routes (`/trade`, `/board`) stay live and reachable by URL, they are simply no longer linked from the rail or tab bar.

| Surface | Route | Status |
|---|---|---|
| **This week** | `/week` | Weekly decision surface (`WeekView`, `App.jsx:1585`); first in the rail and tab bar (`navItems.js:9`). No offences or defences panels — both moved to My Team |
| **My Team** | `/portfolio` | Real lineup-first screen (`Portfolio`, `App.jsx:1602`; rail label "My Team", `navItems.js:10`). Carries Starting ten, Bench, Offences (PACE; in season also WEEK MARGIN) and Defences ahead — see *My Team* below |
| **Market** | `/market` | **Default landing (`DEFAULT_ROUTE`, `navItems.js:3`).** Real table since 1b Slice iii: Overview/Stats/Usage/Efficiency · Model view switch, position pills, sort, pagination, row click/keyboard → the Slice ii detail pop-up. See *Market* below |
| **Teams** | `/teams`, `/teams/:abbr` | Team index and team detail (`App.jsx:1652`, `1662`) — see *Teams* and *Team detail* below |
| **Draft board** | `/board` | Gated placeholder — requires marginal-value engine + season-phase classifier. Route-only since dp-v2 Slice 5a (not in nav) |
| **Trade desk** | `/trade` | Gated placeholder — requires marginal-/phase-aware trade evaluator. Route-only since dp-v2 Slice 5a (not in nav) |

`DEFAULT_ROUTE` is `/market` (settled 2026-08-18, dp-v2 §2.2 — `navItems.js:1-3`); My Team is one click away in the rail.

`/roster` (the former "My Team" view, described below for historical reference) is **retired as of 1b Slice i** — it now redirects to `/portfolio`; `MyTeamView` is no longer mounted from `App.jsx` (dormant on disk). `/players` (the Player Explorer) is **retired as of 1b Slice viii** — it now redirects to `/market`, the same old-bookmarks-don't-404 treatment as `/roster`. It had deliberately duplicated Market since 1b Slice iii; Market reached filter parity in Slice vi and free-text search + saved-preset parity in Slice vii, and once that functional parity was met, Slice viii deleted the Explorer outright (`PlayersSurface`, `PlayersTab`, `OutlookTab`, `NflStatsTab`, `PlayersDataTable`, `ComparisonTray`) and settled all five convergence debts by deletion — see master-plan §6a.

The secondary **League** group (`/league/:view`) covers Standings, Schedule, and Rosters. Desktop reaches these directly via the rail's LEAGUE group; mobile via a "League" link in the top bar (→ `/league/standings`) plus `LeagueView`'s own in-page sub-nav (the only mobile path to Schedule/Rosters).

A seasonal **Rookies** slot is reserved at the tail of the nav rail's MANAGE group and the tab bar's flat list, but both consumers gate it on `ROOKIES_ROUTE_LIVE` (`navItems.js`, `false`) as well as `showRookies`, so nothing renders until a `/rookies` route exists; once the constant is flipped, `isRookieSeason` still decides Jan–May.

### Roster surface (formerly My Team) — dormant since 1b Slice i

**Not reachable via routing** — `/roster` redirects to `/portfolio`; the section below documents the
`MyTeamView`/`PlayerCard`/`Sparkline` component files as they exist unrouted on disk, kept honest by
`shell/importIntegrity.test.jsx`. The `App.jsx` state and fetch effect that used to feed them were
removed as dead code, not preserved — re-wiring these components means writing a new fetch effect.

Shows current-week projections, last-week actuals, 4-week average, and a 4-bar trend sparkline per player.

**Roster enhancements:**
- **Sort toggle**: switch between _This Week_ (by current projection) and _Next Season_ (by `projectedPPG`).
- **Per-player next-season line**: "Next season: ~X.X PPG · ~N pts" with a confidence badge (`high` / `med` / `low` / `rookie`).
- **Roster total**: sum of all projected PPG for the upcoming season displayed at the top of the roster.

### League group

Standard dynasty views, reached via `/league/:view`:
- **Standings** — season record, points for/against, rank
- **Schedule** — weekly matchup grid with win/loss colouring
- **Rosters** — all-league rosters grouped by position with Starter/Bench/IR badges

---

## My Team (`src/components/portfolio/Portfolio.jsx`)

Portfolio Slice B replaced the aggregate-tile screen above with a lineup-first one: a header
(title, meta line, three lineup tiles), a Starting ten table and a Bench table.
Props-only, like Market — no `ProfileDataContext` read. **When `myTeamName` is null** (no roster
resolves for the user in this league), the whole screen renders a single explanatory empty state.

**Header.** `<h1>My Team</h1>`, then a meta line joining (non-null parts only, ` · `-separated):
the fantasy team name (`myTeamName`, as `/week`'s meta line shows it — never the Sleeper username), league name, `` `${teamCount}-team ${qbFormat}` `` (`superflex` if `rosterPositions`
carries `SUPER_FLEX`, else `2QB`/`1QB` by QB-slot count), and a scoring label derived from
`scoringSettings.rec` (`1`→PPR, `0.5`→half-PPR, `0`→standard, any other finite→`N-PPR`). Three
tiles sit beside the header: `LINEUP PPG · {dataSeason}`, `PROJECTED · {projSeason}` (with a
`± on last year` delta when both seasons are present), and `GAMES MISSED · {dataSeason}` (a sum
over the ten starters with a real games line, plus an inline injury-status clause — e.g.
`· 1 questionable now` — built from live `playerMap[id].injury_status`, never captured).
In-season (`seasonPhase` lead `current-plus-ros`) the tiles read `LINEUP PPG · {liveSeason} SO FAR` (each roster's best lineup by so-far PPG from the live season-totals rows — `buildLeagueLineups`'s `live` side — ranked with `lineupStanding`), `ROS · {liveSeason}` (the `proj` lineup total, which in-season is the rest-of-season projection, with a `± on {liveSeason} so far` delta) only where the Starting ten shows ROS (otherwise the `PROJECTED` tile above), and `GAMES MISSED · {liveSeason}` counted from the live rows' `weeklyStatus` (its `'D'` weeks; the store also marks `'D'` a week Sleeper omitted the player while the weekly roster listed him active, inactive or on reserve — CR-28); with no usable live file the first and third read `—`.

**Starting ten** (`data-testid="starting-ten"`) — one row per `rosterPositions` starting slot
(`buildLeagueLineups`'s `proj` side for the user's roster), in slot order; an empty slot renders
`empty` across every column. Columns: `PLAYER`, a stacked last-vs-projected PPG bar pair, `Δ`,
`POS RANK` (the rank by total league-scored points with the per-game rank beside it,
`utils/weeklyRanks.js`'s `rankDual` over `careerStats[dataSeason]`; the per-game rank has a 3-game floor,
lower until someone at the position has played 3 — the `/week` rank basis), a per-week games strip (`utils/availabilityGrid.js`'s codes drawn in the shared
`dp/WeekSlot` marks: a played week is a uniform bar above the baseline, `'D'` a red × below it, `'B'` a hollow
circle below it, `'X'` a dashed baseline — 'bye or no game recorded'), `SHARE` and `SNAP` (the `{dataSeason}`
games-played share from `utils/portfolioUsage.js`'s `buildInSeasonUsage` `prior` side, Market's
`buildWindowStats` — the same basis as the pop-up's share rows; `SNAP` `—` for a quarterback), `GAME SCRIPT` (`utils/gameScript.js`'s `describeGameScript`/`gameScriptFit` descriptor for the row's
team, position-coloured; renders `—` for a free agent, a team with no metrics, or an absent
teamContext), `ROLE` (raw `playerMap[id].depth_chart_position`+`depth_chart_order`,
display-only), `STATUS` (raw `playerMap[id].injury_status`, display-only — the ephemeral-inputs
invariant wants injury signals snapshotted, but this is a live *display*, never captured or scored),
and `KTC`. A rookie starter (`years_exp === 0`, no `dataSeason` line) gets a footnote naming them
instead of a fabricated PPG. In-season (`seasonPhase` lead `current-plus-ros`) the PPG pair, `Δ` and
`POS RANK` are replaced by `{dataSeason}` (PPG over the rank pair), `{liveSeason} so far` (PPG over the rank pair and
games), `ROS` (scored projection; this season's weight in a popover on the value) and `Δ` (ROS minus the prior), and the
`GAMES`/`SHARE`/`SNAP` headers carry `{liveSeason}`; without a usable live file or in-season records those
cells read `—` with a note.

*In-season usage.* `GAMES` becomes `{liveSeason} WEEKS`: `dp/WeeklyStrip` over `weeklySeasonGrid.js`'s
`buildStripsFromWeeklyResult` (App's live weekly loader result, /week's own cells), coloured from App's
`starterPercentiles` (`percentileBasis`), with the `{dataSeason}` played/total in grey beneath; it renders `—`
until that loader result is a `complete` load of the live season. `SHARE` and
`SNAP` show `/week`'s own usage: `utils/portfolioUsage.js`'s `buildLiveWeeklyUsage` over the same live weekly
loader result (`weeklyUsage.js`'s `playedWeeklyMapsFromResult`: weeks before the current one) and App's
`starterWeeks` — `SHARE` is targets ÷ team pass attempts (WR/TE) or carries ÷ team rush attempts (RB), none
for a quarterback; `SNAP` is offensive snaps ÷ his team's offensive snaps, every position. Each main value is
coloured by `utils/usagePercentiles.js`'s league-starter pool (`scaleCss`/`scaleInk`), uncoloured below
`USAGE_POOL_MIN_WEEKS` played weeks or `USAGE_POOL_MIN_PLAYERS` pool members, and reads `—` until that loader
result is a `complete` load of the live season. `SNAP` keeps the `{dataSeason}` value in grey beneath
(`buildInSeasonUsage`'s `prior` side); `SHARE` has no grey line. The live season's gamelogs are still
requested through App's `onNeedGameLogSeason` (the offences' QB column). Out of season `SHARE`/`SNAP` are the `{dataSeason}` games-played share — the line in season shows in grey, from `buildInSeasonUsage`'s `prior` side (Market's
`buildWindowStats`; the legend appends `Mid-season team changes are not split for {dataSeason}.` while that
season's gamelogs are not complete); `GAMES` reads the served `weeklyStatus` as before. The `ROS` cell is the bare number; the share of the estimate that comes
from this season's games opens in a per-cell `DefinitionPopover` (opening it does not open the player).

*Ladders, weakest slots, offences.* In season the ladders' first column is `{liveSeason} · SO FAR` (the
`live*` fields `buildPositionLadders` adds when every lineup carries a `live` side) left of `ROS`
(`{projSeason} · PROJECTED` when ROS is not shown), and `MOVE` is `liveMove`. Each ladder row stacks two strips, a dot per team on a points-per-game axis shared by both, with the user's dot highlighted, a density curve behind, and a hover readout. Weakest slots stack a
`{liveSeason} so far` line (`attachLiveSlotComparison`: the slot player's live PPG against the other teams'
live median at that slot) over the ROS loss, ranked by the ROS loss. The offences table reads the
live season's team context when `teamContextByYear[liveSeason].complete` (App loads `dataSeason + 1` into
that map) and its game logs for the QB column; otherwise it shows `{dataSeason}` under a
`No {liveSeason} team data loaded yet` caption. GAME SCRIPT follows the same season. PACE, between PROE and PLAYS/G in every phase, is seconds per neutral play, ranked with lower = faster. In season the table adds WEEK MARGIN, right of MARGIN: one game, each team's latest REG week before `nflState.week`, uncoloured; it renders `—` while the table shows `{dataSeason}` under the fallback caption. Out of season the table has 13 columns (no WEEK MARGIN). This week has no offences panel; it moved here.

*Defences ahead.* In season, from week 1, a card follows the offences table: one row per filled Starting-ten slot. Its first table is this week's opponent from the live season's schedule, with the points that defence allows to the row's whole position group — last season's rate, this season's so far, and the blend with its per-row weight and rank — plus pass and rush yards allowed per game and both seasons' records. Its second table runs from the week after this one to the last regular-season week: the opponent and the blended points it allows to that position group, BYE on a bye, — when the schedule cannot answer. Points allowed use ALLOWED / G's five rank bands; nothing else is coloured. Out of season the card is absent. This week has no defences panel; it moved here. The position group the points belong to is named in the This-week eyebrow; rows use the shared `PlayerCell`. Weakest slots rows also use `PlayerCell` (`teamOf` from Portfolio).

**Bench** (`data-testid="bench"`) — every owned player not in the Starting ten, same columns as Starting ten minus `Slot` plus `VS MEDIAN STARTER` (the gap to
`utils/lineup.js`'s `startingBar` — the lowest-median slot a player's position is eligible for
among ALL teams' league-median starters, mine included; positive means the player would start on a
typical team). Sorted: projected players descending, then unprojected players by `ktcValue`
descending; players who are out (`OUT_STATUSES` on `playerMap[id].injury_status`, or on my roster's
`reserve` list) follow, in the same order; collapses past `BENCH_COLLAPSED_ROWS` (10) behind a
`show all N →` toggle. The header counts players only.

**Draft picks** (`data-testid="bench-picks"`) — a separate block under the Bench, `PICK` and `KTC`
columns only, sorted by `ktcValue` descending; rendered only when the roster holds a pick.

**Draft-pick holdings.** Sleeper's `traded_picks` endpoint reassigns picks away from their original
roster; every roster otherwise holds its own pick in every round of every live season. Two traps
this avoids:
- **Live seasons are derived, never hard-coded.** `traded_picks` still returns rows for a season
  whose rookie draft has already been held — pricing those would double-count against players
  already on rosters from that draft. `utils/tradedPicks.js`'s `deriveFirstLiveSeason` reads the
  **current season's own draft** `season`/`status` fields directly — **not**
  `utils/rookieDraft.js`'s `selectRookieDraft`/`isRookieDraft`, which answer a different question
  ("which draft, among possibly several, is the rookie draft") via a rounds/roster-size heuristic
  irrelevant here. `deriveLiveSeasons` is then the **intersection** of "KTC prices this season" and
  "≥ first-live."
- **`traded_picks`' `owner_id`/`previous_owner_id` are roster_ids**, small ints — the field name
  collides with `rosters[].owner_id`, a user-id string, in a completely different Sleeper object.
  `reconstructPickOwnership` (same file) only ever reads/returns roster_ids, resolving a display
  name via `rosterTeams`' `rosterId → teamName` map.

Pick rows are enumerated to `league.settings.draft_rounds`, not KTC's priced ceiling of 4 — rounds
5+ are real assets, simply unpriced. Pricing is a **second, parallel parse path**
(`utils/ktcPicks.js`'s `parseKtcPickRows`/`pickPrice`) over the same raw KTC rows `ktcMap` is built
from — **not** a widening of `ktcMatch.js`'s `matchKTCToSleeper`, which exists to resolve players
and silently drops picks at its position guard (a pick's `position` is `null`, which never fails
that guard, so picks fall through to name+team matching and are dropped there as unmatched). The
pick rows are distinguished **only** by `name` (`<YYYY> <Early|Mid|Late> <1st|2nd|3rd|4th>`;
`position`/`team` are `null`/`"FA"` on every one and are ignored entirely) — an untraded pick prices
at **Mid**; the Early–Late spread is disclosed adjacent, never folded into the scalar. Round 5+ or
any live season KTC doesn't price renders a dashed **`—`**, `PROVISIONAL(no-data)`, **never `0`**.

Pick rows render via `PickCell` (the PLAYER-column analogue of `PlayerCell`: a `PICK` tag,
`<season> <round-ordinal>`, and a meta line — `own pick`, or `via <original owner>` when traded in)
and `PickValueCell` for `KTC`. Clicking a priced pick's `KTC` cell opens a `DefinitionPopover`
showing **all three KTC tiers** — `Early N · Mid N · Late N — priced at Mid` — carried in
`gloss`/`field`, **deliberately not** the `percentiles` prop (`{p10,p50,p90,subject}`, a league
percentile distribution; three tier prices for one asset is a different shape). **Every other
column on a pick row renders `—`**, and a pick row is a plain `<tr>`, **not** `dp/cells.jsx`'s
`ClickableRow` (which hard-codes `onOpen(row.player_id)`; a pick has no `player_id`).

Row click / Enter/Space on a focused player row → `onOpenPlayerDetail(row.player_id)`, reusing
`dp/cells.jsx`'s `ClickableRow`/`PlayerCell` — same mechanism as Market.

**Cut from the design, all deliberate:** the "Where you rank" ladder, weakest-slots and "offences"
blocks (later slices), the design's `ACTIVE`/`ROOKIE`/`NEW TEAM` STATUS inference (Sleeper's raw
`injury_status` renders instead), and a `was <slot>` clause on `ROLE` (no historical depth-chart
loader exists to derive it from).

`DEFAULT_ROUTE` stayed `/market` through this slice — whether My Team reclaims it is a product
call, not something this slice decided.

---

## Market (`src/components/market/Market.jsx`)

The redesign's data-display surface (1b Slice iii, `.claude/tasks/dynasty-portfolio-1b-iii-market.md`) — one table over `playerRowsWithProj`, dark-only `--color-dp-*`, no `ProfileDataContext` (gets `playerRows`/`loaded`/`careerStats`/`playerMap`/`seasonProjections`/`ktcHistory`/`gameLogsByYear`/`teamContextByYear`/`advStats`/`advStatsLive`/`liveSeason`/`myTeamName`/`onOpenPlayerDetail` as props from `App.jsx`; `ktcHistory` added dp-v2 Slice 5a for the Model view's KTC trend sparkline, the game-log and advstats props feed the Efficiency fact view's advanced columns). Row click (or Enter/Space on a focused row — rows are `role="button"`/`tabIndex={0}`) calls `onOpenPlayerDetail(player_id)`, opening the Slice ii detail pop-up. `dp/MarketTable.jsx` is the presentational shell (`PAGE_SIZE = 50`, own position-pill row and pager). Its cell components (`SortTh`, `PlayerCell`, `ClickableRow`, `CareerBars`, `DeltaCell`) moved to `dp/cells.jsx` in Slice iv so Portfolio could import rather than fork them — a pure relocation, Market's own rendering unchanged. Each row carries the player's Sleeper headshot before the position chip (a same-size neutral placeholder when the photo cannot load) and the team's logo beside the team code. In every view the player column's sub-line carries the depth label (`DAL · WR1 · 26 · 4yr`, read from `playerMap`; absent without a depth entry).

**Segmented view control** — FACTS [**Overview / Stats / Usage / Efficiency**] · [**Model**] (its own bordered group, level with the FACTS buttons), default **Overview**, persisted to `localStorage['market-column-set']`, validated on read. Retired values migrate on read and are written back once: `'volume'`/`'production'` → `'stats'`; `'value'`/`'outlook'`/`'inseason'` → `'model'` (which also removes `market-sort`, so a column Model shares with the retired view — Outlook's `projectedPPG` — cannot survive as the sort). An unrecognised value falls back to `'overview'`. `loadColumnSet` also removes the retired Volume season selector's key `market-production-season`. Position pills (All/QB/RB/WR/TE) sit below it, in the same row as the filter bar (1b Slice vi). Free-text search and saved presets landed in **1b Slice vii** — see the filter bar section below.

**KTC trend column (dp-v2 Slice 5a §4)** — Model's fifth column, rendering `dp/TrendCell` at `scale="cell"` through the `ktcTrend` custom cell. Delta/window/band are read straight off `seasonProjections[id].factors` (`ktcHistDelta`/`ktcHistWindowSpanDays`/`ktcHistConfidence`) — already merged onto rows upstream by `seasonProjection.js:307` — never recomputed in Market. The sparkline's raw series (`ktcHistory.series[id]`, entries `{date, value, …}`) is mapped to `.value` before reaching `dp/TrendCell`, which keeps only finite numbers. Delta is `ktcHistDelta` (the raw KTC point change, not the rounded `ktcHistDeltaPct` fraction) — chosen because `dp/TrendCell`'s glyph renders `delta` as a bare number with no unit suffix, and a point change on the same 0–10000 scale as the `KTC` column needs none; window is `ktcHistWindowSpanDays` converted to whole weeks (`13w`). The descriptor's `value` is `row._trend?.delta`, so FactTable sorts on the scalar, not the cell's object. View-only; never moves `projectedPPG`.

### Filter bar + panel (`market/FilterBar.jsx` + `market/FilterPanel.jsx`, 1b Slice vi)

Market reached **functional** parity with the Explorer's filter set (master-plan §6a — the union of the Explorer's ten dimensions plus the design's `Min projected games`, minus the design's `Risk` group, which stays cut per §4a.2 since its Low/Med/High thresholds are still undefined; the Explorer itself was deleted in 1b Slice viii once that parity was reached). Predicates live in `src/utils/marketFilters.js` — pure, no React — originally harvested from the Explorer's `PlayersTab.jsx`, now the single source since that file's deletion. `DYNASTY_GROUP_MAP` and `NFL_TEAMS` were `PlayersTab.jsx`-owned data, imported from there until Slice viii; they now live natively in `marketFilters.js`, since they're data whose labels must track `dynastyScore`'s label set.

- **Placement.** `dp/MarketTable.jsx` gained an optional `filterBar` render-prop, rendered in the SAME flex-wrap row as the position pills — additive, matching the design's one-row Filter-bar paragraph (position control → active pills → "+ Add filter" → right-aligned actions). The panel itself is a `w-full` child of that row, which is what pushes it onto its own line below the bar without a second render slot.
- **Eighteen dimensions** (dp-v2 Slice 5c, up from twelve; two Performance filters added with the Efficiency fact view), in six panel groups: Player (starters-only, rookies-only, age range, experience range) / Availability (all/my roster/available/NFL free agent) / Team (NFL team + fantasy team multi-selects) / **Performance** (`NEW` — `Min games played` and `Min snap %` over the active window; applied on the four fact views only, `windowStats` is passed to `applyMarketFilters` only there, so a stored value is inert on Value/Outlook/In-season and its sliders and pills render greyed with a note; the games slider's bound follows the window via `minGamesSliderMax`) / **Model** (four dynasty-group chips, market-signal radio, KTC range, min projected games) / **Environment** (`NEW`, dp-v2 Slice 5c — Team PROE / pace / off. EPA-play / RZ TD rate) / **Search** (free-text, 1b Slice vii, in the bar itself rather than the panel).
- **Sentinel gating** — the three range filters (age/experience/KTC) and `minProjectedGames` only filter when they differ from their default. A null-valued row (no age, no `years_exp`, no `ktcValue`, no `seasonProjections` entry) passes at rest and is dropped only once that control moves. The `FilterPanel`'s slider bounds are read directly from `marketFilters.DEFAULT_MARKET_FILTERS` rather than re-declared, so they cannot drift from the values the predicates gate on.
- **Live filtering.** `filters` is `Market.jsx` view-local state (like `columnSet`), persisted to `localStorage['market-filters']` and validated on read via `normalizeFilters` (per-key type/length/enum, not key presence — a stale `ageRange: ["18","45"]` would otherwise pass a presence check and read as active). Every change resets `page` to 1. Filters apply live; the panel's "Apply · N players" button only closes the panel, it never commits a draft.
- **Header count.** The subline now reads `${filtered} of ${total} players · N filters active` once any filter is active, replacing the unconditional "every asset in the league, owned or not" copy — so the header, the pager's "X–Y of Z", and the panel's Apply-button count always agree.

**Environment filters (dp-v2 Slice 5c)** — the first Market filters that join through teamcontext rather than reading a player-row field directly. Team PROE/pace/off. EPA-play/RZ TD rate each keep only players whose team's **league rank** for that metric is `<= N`, joined at **season grain** via `resolvePlayerTeam` (`careerStats[dataSeason][pid].team`; never week grain — no gamelogs needed for this join).
- **`32 = any` is the one dimension whose OFF state is a MAXIMUM**, not a minimum or a full span — every other filter is off at `0` or its range's full extent. The control's floor is `1` (`0` would mean "no team passes," a state the UI must never reach), and the pill/slider read `top N of 32` / `any` at the ceiling. `LEAGUE_TEAM_COUNT` (`marketFilters.js`) is `NFL_TEAMS.length`, not a second `32` literal.
- **A memoised rank table, not a per-row/per-call recompute.** `computeLeagueStanding` (the pop-up's helper) re-runs `computeTeamSeasonMetrics` for all 32 teams to return one rank — fine once per pop-up render, far too expensive inside a filter predicate over ~600 rows × 4 metrics on every keystroke. `environment.js`'s new `buildLeagueRankTable(loaded, metricIds)` computes every team's metrics once, then ranks each requested id from that single pass; `Market.jsx` memoises its result once per `dataSeason` (not the fact views' user-selectable window) and passes the **table**, not the loader, into `applyMarketFilters`. `computeLeagueStanding` itself is unchanged. **Gated on the season's `complete` flag, not key presence** — an incomplete load yields empty per-metric maps that the graceful-null rule below would otherwise read as "no team has a rank," dropping every row the moment a control moved; incomplete is treated exactly like absent, and all four filters go inert.
- **Metric ids are `environment.js`'s new `FILTER_METRICS`** (`proe`/`pace`/`epaPerPlay`/`rzTdRate`), a deliberately different list from the pop-up's `SERIES_METRICS` (which carries `successRate` instead of `epaPerPlay`) — both constants are commented as intentionally different sets, not reconciled.
- **Graceful nulls** — a player whose team doesn't resolve, or whose team has no rank for the metric being filtered, passes while every env filter is untouched and is **dropped once any of the four moves** — the same rule ageRange/ktcRange follow for a null age/KTC value, not a permanent pass. If `rankTable` is absent entirely (no teamcontext loaded for the season), all four filters are inert instead.
- **Presets: absent ≠ invalid.** `isRestorableFilters` treats the four `env*Top` keys as valid when **absent** (a pre-5c preset has none of them) but still rejects a **present-but-invalid** value, unlike every key before it, which is required either way. Requiring them the same strict way as the rest would have silently dropped every saved preset the moment this slice shipped.

**Free-text search (1b Slice vii §2)** — a text input in the bar itself, left of "+ Add filter", labeled "Filter by name…" (deliberately worded "Filter" rather than "Search" to stay visually/semantically distinct from `TopBar`'s global `⌘K` search, below — one narrows the table, the other navigates). Predicate: `(row.full_name ?? '').toLowerCase().includes(query.trim().toLowerCase())` inside `applyMarketFilters`, so it composes with every other dimension through the one pipeline. Counts toward `activeFilterCount`/renders a pill/clears via "Reset all" like any other dimension. **Never persisted**, at both ends: `Market.jsx`'s `setFilters` writes `{ ...next, search: '' }` to `localStorage` on every change (it fires on every keystroke, not just filter changes), and `marketFilters.normalizeFilters` unconditionally forces `search` back to `''` on read regardless of what a payload holds — the same reasoning the Explorer applies to its own (unpersisted) search state.

**Saved presets (1b Slice vii §3)** — a "Presets" control sharing one `ml-auto` wrapper with "Reset all" at the right edge of the bar (visible whenever presets exist or a filter is active; `FilterBar` has no other right-aligned slot, so this wrapper is new, not reused). Stored under **`market-filter-presets`** — a new `localStorage` key, distinct from the Explorer's `explorer-presets` (whose payloads are a different, ten-key shape and would silently misapply here). Cap of 5, name-replace on save; unlike the Explorer, **re-saving an existing name always works even at the cap** — the Explorer disables its save control at `presets.length >= 5` regardless of name, making its own name-replace branch unreachable once full. `marketFilters.isRestorableFilters(raw)` — a strict companion to `normalizeFilters` sharing its per-key validators — filters the stored preset list at mount, **dropping** (not salvaging) any entry that fails: a live filter payload is *salvaged* per-key (losing every dimension because one drifted is worse than repairing it), but a *named* preset is *dropped* instead, since silently applying a corrupted preset as "no filter on that dimension" under the name the user chose is a promise broken in a way they have no way to notice. Applying a preset routes through `normalizeFilters` (a no-op for anything that survived the strict check, but it keeps one code path) — which is also what forces `search` back to `''` even if the saved state happened to carry one.

### Global player search (`shell/TopBar.jsx`, 1b Slice vii §4)

`TopBar`'s search field — visual-only and disabled since Slice i — is now a live, global `⌘K`/`Ctrl+K` player *navigator*, distinct from Market's free-text *filter* above (see the task file's "two different features" framing: one narrows a table, the other jumps to a player from anywhere). Desktop/tablet only (`hidden sm:block`, unchanged) — Market's own text filter covers mobile.

- **Enabled** once `searchablePlayers` (a narrow `{player_id, full_name, position, age, nfl_team, score}` projection, memoised in `App.jsx` from `playerRowsWithProj` — never the full row array) is non-empty; disabled before then, same as before. Placeholder narrows to `"Search players"` (the mock's "Search players, teams, picks" is out of scope — picks aren't a modeled entity and teams have no detail surface to navigate to).
- **`⌘K`/`Ctrl+K`** focuses the field via a listener `TopBar` owns itself (not `App.jsx` — a boolean "focus signal" prop can't re-fire on a repeated keypress). **Inert while the player-detail pop-up is open** (`popupOpen` prop, `tabs.length > 0`) — avoids a second global key listener competing with the pop-up's own, and a search overlay stacking on top of an open modal. The pop-up's `z-40` scrim already blocks the click path over `TopBar`'s `z-30`; `popupOpen` closes the same gap for a keydown listener, which a scrim can't block.
- **≥2 characters** opens a results dropdown: up to 8 players whose `full_name` matches (same null-guarded substring test as Market's filter), ranked by `score` (`dynastyScore.score`) descending, nulls last. Fewer than 2 characters or zero matches renders no dropdown (never an empty panel). Escape closes it and blurs the field; clicking outside closes it.
- Picking a result calls `onOpenPlayerDetail(id)` (`App.jsx`'s `openPlayerDetail`, the same entry point Market/Portfolio use) and clears the query — it navigates, it never touches a table.
- **Chrome tokens, not `--color-dp-*`.** The dropdown uses `--color-surface`/`--color-border`/`--color-text-*`, matching the field it descends from — `TopBar` is the shared chrome, and that's the family it uses throughout (see the `--color-dp-*` note above). Rows are local markup, not `dp/cells.jsx`'s `PlayerCell` (which carries dp tokens) — deliberately, to avoid mixing token families in one component.
- Query clears on league switch, via a `TopBar`-local effect on `selectedLeague?.league_id` (`App.jsx`'s `handleSwitch` has no handle on this view-local state, and `AppShell` renders `TopBar` unconditionally, so it never unmounts on a switch).

- **Model** (market-model-view.md; replaces Value/Outlook/In-season) — one view with nine columns, the same on every position pill, default sort `dynastyScore` descending, rendered by `FactTable` from `factViews.js`'s `MODEL_COLUMNS` (value columns only; custom cells arrive as FactTable's `cells` prop, the age-caution marker as `playerMarker`). No Window select, no Totals/Per game toggle, and the Performance filters are inert (pills dim, title `Not applied on Model`). Rows are `modelRows` in `Market.jsx`: the player row plus `twoYearRank`, `ageCaution`, `_trend`, `_signals`, `_is` (`inSeasonEvidence.js`'s opportunity record) and `_post` (App's `scoringPosteriors` record). Columns: `DYNASTY SCORE` (score, 6px meter, label, the `2-yr WR14 · WR11/g` sub-line; `—` when the score is null) · `VS MARKET` (four states: `▲ N% under by rank` / `▼ N% over by rank` / `≈ aligned` / `—` with no KTC value; `divergencePct` is a rank-depth percentage, not a price delta) · `KTC` (`ktcValue.toLocaleString()`) · `KTC TREND` (above) · `NEXT` — `ROS` with a tooltip when `scoringPosteriors` is present — · `Δ PRESEASON` · `OPP SHIFT` · `SIGNALS` · `OWNER`. `Δ PRESEASON` is the rest-of-season estimate minus the preseason prior (first click ascending, biggest drops first); hovering a value shows `Prior p → ROS r · w% this season` (plus `· n starts` for a start-chain QB), and chips follow it: `live` when the prior is not frozen (title from the not-frozen reason), `rookie`/`short` for the measured-weight groups, `QB n%` for a QB who is not his team's week-1 starter (starter rate × his expected share of the remaining games). `OPP SHIFT` is the evidence-weighted opportunities-per-game rate (the in-season model's definition — carries + targets, QB pass attempts + carries; its tooltip says it is not the fact views' Looks/G) versus the baseline, as a percentage; a player with no real baseline shows the season's rate with a `new role` chip; hovering a value shows `Opp/G base (season) → now`; an ineligible row (basis mismatch) and a baselined player with no games this season read `—` with no hover. `SIGNALS` reuses `dynastySignalBadges.js` and re-applies the `0.95–1.05` age-curve dead-band locally (filtering the helper's output in Market — the pop-up shows every badge); the sort value is the number of badges rendered. The in-season columns read `—` when `scoringPosteriors` or a usable live season is absent. The caption states the season to date, the frozen-prior sentence (three branches), one early-season sentence whose hover carries the detail, and the scoring-basis sentence ("Scored on this league's settings." only when both the prior season and the live rows went through the rescoring seam); with no `inSeason` it reads the no-data sentence. `inSeasonEvidence.js`, the trend map, the two-year ranks and `modelRows` are computed only while Model is active. Ceiling/floor ranks, ±SD and the role label live in the player pop-up, not here. Sort keys are the columns' ids; a stored `market-sort` naming any other key (`dynastyScoreValue`, `_trend`, `delta`, …) falls back to `dynastyScore` descending.
- **Fact views** (market-window-stats Slice B) — Overview / Stats / Usage / Efficiency render through the descriptor-driven `market/factViews.js` (pure descriptors, `FACT_VIEW_COLUMNS[view][pos]`) and `market/FactTable.jsx`; there are no per-view branches in the table. A **Window** `<select>` (live `<season> so far` when `liveSeasonUsable`, each loaded season, Last 3 seasons, Career; persisted to `localStorage['market-window']`, a stored id not in the list resolves to the default without being rewritten) scopes `buildWindowStats` over the window; the window is shared with the player pop-up through `useMarketWindowId`; Prev rk ranks through `weeklyRanks.js`'s `rankDual` (total points, per-game rank with the 3-game floor), the other columns' ranks come from `rankWindow`, with a 32-game floor on Career (`CAREER_MIN_GAMES`) and the half-of-max-games floor on other windows. Stats adds a Totals / Per game toggle (`localStorage['market-stats-mode']`; per-game columns are the `PER_GAME_TWIN` metrics under the same column ids, so the sort column survives the toggle). Overview shows `G`, `FP`, `Prev rk` (the prior season's position rank by total points with the per-game rank beside it, `#3 · #1/g`; hidden on Last 3 and Career), `FP/G`, `Snap %` (RB/WR/TE and ALL), `Owner`, and muted `KTC`/`Dynasty` reference columns — those two appear on Overview only. Every metric cell renders `—` for a position the metric does not rank and appends `#rank` (title `#rank of N <pos>s`) when ranked. Every per-game column (after the Stats toggle) shows `average · median`, the median over the window's played weeks (`weeklyStatus 'P'`; a played week missing from `weeklyStats` reads 0; FP from the row's league-basis `weeklyPoints`); sort, rank and filters use the average; rates and shares have none; a player whose window rows lack `weeklyStats` shows the average alone; the caption adds `Per-game columns: average · median` while some player in the window has a median in the current columns. Prev rk and the pop-up's ceiling/floor line agree: both rank `careerStats[season]` through `weeklyRanks.js`'s `rankDual` (total points, with the per-game rank under the 3-game floor), per position over the same rows. One edge: a row with non-finite `fantasyPoints` counts as 0 points here (`buildWindowStats`'s `fpOf`) and is skipped by `seasonLinesFromCareer`. A caption under the subtitle states the window, the scoring basis (League scoring only when every windowed row is league-scored, else the Half-PPR line) and, on Overview and Usage, a note when snap coverage of the window is partial. The Model view renders through the same table (see its bullet). Two **Performance** filters (`Min games played`, `Min snap %`) read the window's `gp` / snap share on these four views only. **Usage** per pill (all start `G`, `GS`; WR and TE share one list): QB `Looks/G`/`Pass Att/G`/`Cmp/G`/`Carry Share`/`RZ Car Share`/`FP Share`/`TD Share`; RB `Snap%`/`Looks/G`/`Carry Share`/`Tgt Share`/`RZ Car Share`/`RZ Tgt Share`/`FP Share`/`TD Share`/`Scrim Yd Share`; WR/TE `Snap%`/`Looks/G`/`Tgt/G`/`Tgt Share`/`AY Share`/`RZ Tgt Share`/`FP Share`/`TD Share`/`Scrim Yd Share`; All `Snap%`/`Looks/G`/`FP Share`; default sort `Looks/G`. **Looks/G** = pass attempts + carries + targets per game for every position. **Every team share** (`Tgt`, `Carry`, `AY`, `RZ Tgt`, `RZ Car`, `FP`, `TD`, `Scrim Yd Share`) is a games-played share: Σ the player's weekly value ÷ Σ his team's weekly total, over the weeks he played (`weeklyStatus 'P'`), each week credited to the team he played for that week — his REG game's team in that season's nflverse gamelogs (era-accurate through `resolvePlayerTeam`'s week grain), else his season team. The team totals come from `marketWeekly.js`'s `buildTeamWeekTotals` over one offence gate — every row with a pass, carry or target, retired players included, known K/P/DEF excluded (deliberately not `buildTeamShareTotals`, whose `playerMap` gate drops retired ids — see the note at the usage card's red-zone paragraph); a QB's TD Share counts passing + rushing TDs against the team's rushing + receiving TDs. A season whose offence rows do not all carry `weeklyStats`, or whose weeks do not sum to the season stat a share reads, contributes no weeks to that share. While Usage is active Market requests the window's gamelogs (every window season except `dataSeason`, through `onNeedGameLogSeason`) and uses them once every window season has settled; the caption names the basis (`Shares: share of team, in games played`) and lists the window seasons whose logs are not in use (`Mid-season team changes not split for <seasons>`), omitted when the list is empty. **Stats** per pill: QB `Pass Yd`/`Pass TD`/`Cmp%`/`Sacks`/`Sack%`/`Car`/`Rush Yd`/`Rush TD`/`FP`; RB `Car`/`Rush Yd`/`Y/C`/`Rush TD`/`YBC/Att`/`YACo/Att`/`Brk Tkl`/`Tgt`/`Rec`/`Rec Yd`/`Y/Tgt`/`Rec TD`/`Scrim Yd`/`1st Dn`/`FP`; WR and TE one shared list `Tgt`/`Rec`/`Catch%`/`Drop%`/`Rec Yd`/`Y/R`/`Avg Dp`/`Rec TD`/`Rush Yd`/`1st Dn`/`FP`. `Sacks` and `Sacks/G` carry no rank (`rank: false`).
- **Metric copy and the `?` legend** — every Market header tooltip, every pop-up metric definition (the Usage/Environment rows and the overview-tile popovers) and every game-log production header title reads `utils/metricGlossary.js`; the average-depth metric is named `Avg depth` (`Avg Dp` as a Market header, `AVG DP` in the game log). Market renders a `?` trigger left of the view selector that opens a legend of the current view's columns (`legendEntries`), following the pill, window and Stats mode.
- **Efficiency** (a fact view, in the `FACTS` group) — renders through `factViews.js`/`FactTable` like Overview/Stats/Usage, so it follows the **Window** `<select>` and shows a position rank on every rate. Columns are per pill, all led by `G`: QB `Y/A`/`TD%`/`INT%`/`Rating`/`Avg Dp`/`Y/C`/`EPA/att`/`CPOE`/`Rush EPA`; RB `Brk Tkl%`/`Catch%`/`Y/R`/`Drop%`/`Rush EPA/att`; WR and TE `Y/Tgt`/`EPA/tgt`/`RACR`. No pill repeats a metric its Stats view shows (enforced in `factViews.test.js`). The **All** pill carries only per-game production every position has (`FP/G`, `Looks/G`, `Scrim Yd/G`) — no rate is meaningful across QB and skill players. The rates come from `marketWindowStats.js` over the window. The **advanced** columns (`EPA/att`, `CPOE`, `Rush EPA`, `Rush EPA/att`, `EPA/tgt`, `RACR`; `adv: true` in `marketMetrics.js`) are joined in by the view-only `utils/marketAdvanced.js` as `ws.adv`: the gamelog-derived ones (`seasonEfficiency.js`, no teamcontext) cover only the `dataSeason` window, and `RACR` (completed `advStats`, gated on `complete` and `year === dataSeason`) covers the `dataSeason` window and, via the live `advStats` load, the live window; on any other window the source does not cover, the column reads `—` and carries no rank. The source floors (`MIN_PASS_ATTEMPTS`/`MIN_CARRIES`/`MIN_TARGETS`, `liveRacrCell`'s weeks check) still null a value first, then `minVolume` and the half-max games floor gate ranking like the box-score rates. A caption clause (`advancedCaption`) names, per pill, which advanced columns apply to the window and which are fixed to another window or not loaded. Default sort is per pill (`factDefaultSort`: QB `Rating`, RB `Brk Tkl%`, WR/TE `Y/Tgt`, All `FP/G`); a stored `market-sort` naming a column the pill lacks falls back to it. Removed with the old branch: the TREND gutter, the share columns (they live on Usage) and the per-header metric tooltips other than the Looks/G, FP Share and TD Share definitions.

**Sort mechanics (§3.4a of the task file) — behaviours that don't come free from `usePlayersTable`:**
1. Switching views calls the hook's `setSortState` (added Slice iii, additive — see the `src/hooks/` table) to re-assert the *new* view's default through `factDefaultSort(view, posFilter)`, and resets `page`.
2. `usePlayersTable` is constructed with `defaultSort: factDefaultSort(columnSet, 'ALL')` — the **active** view's default — so a position-pill click (which resets sort to whatever `defaultSort` the hook was built with) resets to the currently active view's default; a single-position Efficiency pill then moves to that pill's default through the validity effect below.
3. On every view/pill/sort-column/window/stats-mode/`scoringPosteriors` change, Market validates the current sort column against `factSortableKeys(view, pos, { windowKind, statsMode, ros })` and falls back to `factDefaultSort(view, pos)` if the column isn't a member — covers a `market-sort` value restored from `localStorage` naming a column the active view has no column for. `market-sort` needs no migration for view renames — its payload is `{column, direction}` with no view key — except the one case `loadColumnSet` handles (a retired model view migrating to Model drops the stored sort).
4. FactTable sorts every column from `factCellValue`, i.e. the descriptor's `value` (Model's `ktcTrend` reads `row._trend?.delta`, `oppShift` reads `row._is?.oppShiftSort`); there is no per-view comparator in Market.

**Convergence debts — settled in 1b Slice viii.** The Explorer's hard-coded dynasty-score weight strings, inline signal-badge block, and two `/players`-scoped `ProfileDataContext` providers all disappeared with `PlayersTab.jsx` itself; `dynastyScore.components[*].weight`, `src/utils/dynastySignalBadges.js`, and the single App-level provider are now the sole sources.

---

## Teams (`src/components/teams/Teams.jsx`)

dp-v2 Slice 6a — the 32-team index (`/teams`, under `MANAGE` after Market in both the rail and the mobile tab bar). Slice 6 split on the data-dependency seam: this half needs **zero new fetching** — it reads `teamContextByYear[dataSeason]` (already loaded across a five-season window since Slice 4c) plus `playerRows`. **Rows became clickable in dp-v2 Slice 6b**, which added team detail (`/teams/:abbr` — see its own section below) — whole-row + keyboard. **6b navigated via a plain `window.location.hash` write to avoid wrapping `teams/Teams.test.jsx`'s renders in a Router; dp-v2 Slice 7 §8 reversed that** (tests should follow production shape, not set it, and a raw hash write is invisible to the router) — navigation is now `useNavigate()` via a component-scoped callback, and the test file's 14 renders are wrapped in `MemoryRouter` instead.

**Columns**, in order — `TEAM · PROE ↓ · PACE · SUCC% · OFF EPA/PL · RZ TD% · DEF EPA ALL · PTS/G · YOUR EXPOSURE`, default sort PROE descending. Every column except `TEAM` and `YOUR EXPOSURE` comes straight off `src/utils/environment.js`'s `computeTeamSeasonMetrics` via the new `buildTeamMetricsTable(loaded)` export — one pass over all 32 teams, an additive sibling to `buildLeagueRankTable` (5c) that returns metric **values** rather than ranks, since this index renders and sorts on values and consumes no ranks at all. **The 32 rows are driven by the loaded season's own `teams` keys** (era-accurate domain — `LA`, `LAC`, `LV`), not `marketFilters.NFL_TEAMS` (the Sleeper domain, which carries `LAR`) — so the row set and the exposure join below share one domain by construction.

**`DEF EPA ALL` is the one inverted column.** `usePlayersTable`'s `handleSort` hard-codes which columns sort ascending on their first click (`full_name`, `ceilingRank`, `floorRank`); this slice added `defEpaPerPlay` to that set, since it's a lower-is-better number and the first click should surface the best defences. Colour is inverted too — **negative renders blue (up), positive renders amber (down)**, the reverse of `OFF EPA/PL`'s rule. Neither piece touches `environment.js`'s `LOWER_IS_BETTER` set (still exactly `{'pace'}`) — that set's only consumers are `computeLeagueStanding`/`buildLeagueRankTable`, and this index calls neither, so extending it would be a no-op with no effect on what's actually rendered here.

**`YOUR EXPOSURE`** — the column the surface exists for. Scoped to rows where `ownerTeamName === myTeamName`, grouped by **`normalizeTeamForSchedule(nfl_team)`**, never raw `nfl_team`. `nfl_team` is `playerMap[id].team` — the **Sleeper** domain (`LAR`) — while the row set above is the **era-accurate** domain (`LA`); ungated, every Rams player lands in an unmatched bucket and the `LA` row silently reads `none` with nothing else on screen looking wrong (`normalizeTeamForSchedule`, `nflStats.js` — CR-16's app-side boundary). `nfl_team` is also the literal string `'FA'` for a free agent, not null — a real asset that belongs in the roster-value **denominator** but has no team bucket, so shares sum to **≤100%** and are **never rescaled to 100%** (rescaling would silently redistribute value the user holds in unrostered players into the teams they *do* have exposure to). A team with nobody owned renders `none` / `—`, muted — not `0 players` / `0%`; a null `ktcValue` is skipped in both the share numerator and denominator, never treated as a measured zero (a bucket whose players are *all* null-valued renders `—` for the share, not a computed `0.0%`, since that would falsely claim a known-zero contribution rather than an unknown one). `myTeamName` null renders the whole column `—` throughout, matching Portfolio's own precedent for a rosterless account. `resolvePlayerTeam` is deliberately **not** used here — exposure is a question about *now* (which NFL team a player is currently on), and that helper answers a historical per-season question.

**Distribution strip** — beneath the header, `dp/SeriesBars.jsx` (a 32-team distribution is exactly its shape: an arbitrary-length number array, no time axis implied), redrawn for whichever column is currently sorted, in the same row order as the table. **Passes `colour="neutral"` since dp-v2 Slice 6b** — `SeriesBars`' `signed` mode otherwise colours by raw sign, which used to contradict `DEF EPA ALL`'s own inverted cell colours right above it in the table (a follow-up 6a itself flagged); `colour="neutral"` is a no-op for the `scaled`-mode columns, which were already neutral.

**No coverage pips** — same reasoning as the table body elsewhere in this family: `computeTeamSeasonMetrics` has no null-coverage story worth pipping here.

**Degraded state** — two distinct states, per the same `DegradedBlock` vocabulary used elsewhere: `loaded===false` (career load in progress, like Market/Portfolio) renders the plain loading line, not a `DegradedBlock` — the data is not missing, it hasn't arrived. `loaded===true` but `teamContextByYear[dataSeason]` absent or `complete!==true` renders one whole-surface `DegradedBlock` (`kind="not-yet-accruing"`, named explicitly — an unrecognised `kind` falls through to `DegradedBlock`'s own empty-label case) — there is nothing else on this screen to show, unlike the pop-up's per-section degradation.

**`dataSeason`** comes from a new shared helper, `environment.js`'s `deriveDataSeason(careerStats)` — `Market.jsx` had only ever computed "most recent season with data" locally (`completedSeasons[0]`); this is the second consumer, not a third copy.

### FPA QB/RB/WR/TE columns (fpa-defense-ranking.md, 2026-08-25)

Four sortable columns appended after `PTS/G`: **`FPA QB`, `FPA RB`, `FPA WR`, `FPA TE`** — blended per-game fantasy points a defense has allowed to that position group, one decimal, rank 1 = toughest (lowest points allowed). Derivation lives in the pure util `src/utils/opponentStrength.js` (`FPA_POSITIONS`, `PRIOR_WEIGHT_GAMES`, `FPA_PRIOR_DROP_GAMES`, `defenceLoadPlan`, `buildDefenceSeasonAllowed`, `computeFpaPerGame`, `computeYardsPerGame`, `buildFpaTable`, `rankFpaTable`) — see that file's own header and its `docs/nav/utils.md` row for the math and the join.

**The blend is shrinkage, not a switch:** `fpaPerGame = (gCur·rateCur + K·ratePrior) / (gCur+K)`, `K = PRIOR_WEIGHT_GAMES = 3` pseudo-games. `gCur = 0` (no current-season games, including the week-1 bye case) is guarded explicitly — `computeFpaPerGame` returns `null` for `gp <= 0` and the caller drops the term, rather than computing `pts/0` (`Infinity`, and `0 * Infinity === NaN` in JS). `K = 3` is derived from measured year-over-year stability of points-allowed; the study is not reproduced in-repo. Once a defense has played `FPA_PRIOR_DROP_GAMES` (9) or more current-season games, the prior is dropped entirely and the blend reads 100% current — the current-season term does not merely approach a ceiling, it reaches one.

**Which seasons:** prior = `environment.js`'s `deriveDataSeason(careerStats)` (same helper the rest of this page uses). Current = the live season, `nflState.season`, through its completed weeks (`defenceLoadPlan`: `week − 1` in the regular season, the whole season once `season_type` is `post`, nothing before week 2 or in the offseason). `nflState.season` is a string and `dataSeason` is a number; the two are deliberately different derivations (`dataSeason` = most-recent season *with data*; `nflState.season` = the live NFL season) — conflating them would make the current-season term either never populate or populate against weeks that do not exist.

**The `DefinitionPopover`** on each column states the field expression, which season(s) are actually in play (never implying a running blend while the current-season term is absent), the `K`-weight caveat, the rank, and the basis below.

**Basis — this league's scoring:** points allowed are built from Sleeper's weekly stat rows. Every QB/RB/WR/TE row names the defence it faced, so its stat line is scored with `calculateFantasyPoints(stats, scoringSettings)` and credited to that defence; the season total is divided by the defence's games. The data store's served per-defence points-allowed keys are not read: they are full-PPR (`pts_ppr`), not the half-PPR the earlier copy stated (`docs/signal-registry.md` records them).

**No colour on the cells** — a soft defense is good for your own starter and bad for your own DST, so polarity can't be encoded as a verdict; it is stated in text in the popover only, following `EnvironmentSection`'s own-defense-EPA precedent. Ascending-first on the first click (`usePlayersTable`'s `ascByDefault`, alongside `defEpaPerPlay`).

**Weekly-row crediting and the CR-16 join:** `TEAM_<abbr>` rows (one per team that played) name the defence their offence faced in `opponent`; the weeks they name are that defence's games (`gp`), and their `pass_yd − pass_sack_yds` and `rush_yd` are the yards it allowed (pass net of sacks, so pass + rush is total yards allowed). Player rows name the defence in `opponent` too and supply the points, positions taken from `playerMap`. `opponent` is the **Sleeper domain** (`LAR`); this table's rows are **era-accurate** (`LA`) — `buildDefenceSeasonAllowed` applies `normalizeTeamForSchedule` to every `opponent`, so `Teams.jsx` and My Team's Defences ahead (`utils/defencesAhead.js`) join directly on the era key with no extra hop.

**Empty table:** when last season's weekly stats have not loaded (still loading, or the load failed), the built FPA table is empty; `Teams.jsx` detects that and renders a stated muted note above the table instead of a silent blank column.

---

## Team detail (`src/components/teams/TeamDetail.jsx`)

dp-v2 Slice 6b — `/teams/:abbr`, completing Slice 6. Reads `:abbr` itself via `useParams` — `App.jsx` is route-unaware (no `useLocation`/`useNavigate` anywhere in it), and `LeagueView.jsx` is the existing precedent for a route-aware surface reading its own param. `App.jsx` passes data only; it does not know the current team.

**The 14-season window loads on demand.** The index needs one season; only this surface needs the full window (teamcontext has exactly 14 seasons, 2012–2025). At ~1 MB/season that's ~9 MB beyond the five seasons Slice 4c already loads eagerly — too much to pay on every app load for a surface many users never open. `TeamDetail` calls the `onNeedTeamHistory` prop once on mount; `App.jsx` threads it from `src/hooks/useTeamHistoryLoader.js` (see that file's own `src/hooks/` table row), which widens `teamContextByYear` through the *same* year-keyed setter the eager 5-season effect already uses — additive, that effect is untouched. The card renders whatever is loaded and lets `SeriesBars` void-slot the rest; it never gates behind a complete window, and never shows a spinner over a chart that already has real seasons.

**Four metric cards** — `PROE` · `PACE` · `SUCCESS RATE` · `OFF EPA / PLAY`. Each: the current-season value, the league median + rank (`computeLeagueStanding(loaded, metricId, team)`, `Nth of N` — `N` is teams with a **non-null** value for that metric, not guaranteed 32), a percentile bar derived from the real `rank`/`n` (`(n-rank)/(n-1)` — `computeLeagueStanding` returns no p10/p90, so none are fabricated), a 14-season `SeriesBars` chart, a direction label (`VOLUME SIGNAL · NOT A QUALITY READ` for PROE; `LOWER IS BETTER` for pace; `HIGHER IS BETTER` for success rate and off EPA/play), an axis label, and the field expression. `scaled` cards **state their floor** in the axis label (`SUCCESS RATE` → `AXIS 0–100%`, an explicit `[0,1]` domain; `PACE` → `AXIS <lo>–<hi>s`, computed from that team's own 14-season min/max since pace has no natural fixed bound); `signed` cards (`PROE`, `OFF EPA / PLAY`) read `ZERO BASELINE` instead and pass `colour="neutral"` (`SeriesBars`' Slice 6b addition — see its own row) since a metric whose sign isn't a verdict must not editorialise. Every value comes straight off `computeTeamSeasonMetrics` (4c) — none of the four field expressions are re-derived.

**The 14-season lookup resolves every season through `eraTeam(abbr, season)`** (`utils/playerTeam.js`) — the single highest-stakes correctness point in this slice. teamcontext is keyed **era-accurately**, so a franchise's key changes partway through the window: `/teams/LA` looked up as a fixed `'LA'` finds **nothing for 2012–2015** (the real key is `STL`) and renders four void slots as though the data were missing, with nothing else on screen looking broken. Same for `/teams/LAC` (`SD` ≤2016) and `/teams/LV` (`OAK` ≤2019). The route param itself is a **current** code, matching what the Teams index links — a historical code typed directly (`/teams/STL`) is not accepted and renders the unknown-team degraded state below, rather than doubling the surface's identity across two domains.

**Holdings ("Rostered & tracked")** — the skill players `playerRows` carries for this team, explicitly **not** framed as a full depth chart: `playerRows` is relevance-gated (`isRelevantPlayer` drops un-rostered non-rookies with no play in the last two seasons and no KTC row), so this list is real but partial. Filtered on `normalizeTeamForSchedule(nfl_team) === abbr` — the same domain hop the Teams index's `YOUR EXPOSURE` column established, since the route param is a current code — sorted by `ktcValue` descending, nulls last. Per-row meta: the user's own players read `N% of roster` (`dp-up-text`, that player's `ktcValue` ÷ the user's whole roster value — the denominator reuses `teamExposure.js`'s `buildExposure`, not a second sum); another manager's read `owned by <manager>` (muted); unowned read `not owned` (muted). A team with no matching rows renders one muted line, not an empty table and not a `DegradedBlock` — a real, correctly-computed emptiness.

**Coaching** resolves two silent traps, both of which would otherwise render an empty block with nothing looking wrong:
- **Domain.** `enrichment/coaching.json` keys the **Sleeper** domain (`LAR`), while the route param is era-accurate (`LA`) — `getCoaching(payload, 'LA', …)` finds nothing for the Rams. `nflStats.js`'s new `denormalizeTeamForSchedule` (the additive reverse of `normalizeTeamForSchedule`, derived from the same `SCHEDULE_TEAM_ALIAS` constant so the two can't drift) maps the route param back before the lookup — the mirror image of the exact bug 6a caught in its own exposure join.
- **Year.** Every coaching entry is a fixed future year, not `dataSeason` — querying the charted season returns `{HC:null,OC:null,DC:null}` for every team. The surface derives the enrichment's **own** year locally (the max `year` among that team's entries, falling back to the max across all entries) and **labels the block with it**, so the reader knows coaching is a "now" fact, not an attribute of the charted season. `utils/enrichmentLookup.js` stays unedited — a year-resolving helper there would widen a CR-03 definition site for no gain.

`enrichmentMap.coaching` (not the full `enrichmentMap`) is threaded to this surface as an **explicit prop** from `App.jsx`, the same way Teams receives `playerRows` — this surface does not read `ProfileDataContext` (Market/Portfolio/Teams are all props-only; team detail follows the same pattern). An empty coaching payload for the resolved year — a real, realistic state, since the overlay is hand-authored and `scheme`/`injuries`/`notes` are 0-entry scaffolds — renders `DegradedBlock` (`kind="no-baseline"`).

**Tabs and the Depth chart view.** `/teams/:abbr` carries an `Overview` / `Depth chart` tab strip under the title in every state; the active tab lives in the URL (`?view=depth`, anything else = Overview) and the pop-up's team name/logo deep-links to it (`teamLink.js`). The depth view does not wait on `careerStats` or `teamContextByYear`: it renders for any current team code, with `playersMap == null` as its only loading state. The body is `teams/DepthChart.jsx`, the same component the pop-up's Team tab renders. It opens with a `Usage` block above a `Depth chart` block. **Usage** (`teams/UsageSplit.jsx`) is a ranked list of games-played team shares, switched between `Targets` / `Carries` / `RZ targets` / `Fantasy points`: up to eight players at 2% or more, each with a position-coloured bar scaled to the top share and the share (plus the window count for targets, carries and RZ targets), then `· N g`, the games played in the window (fantasy points shows share and games), `Others` last without a bar; names open the pop-up. It is shown under every unit, is omitted without a window and reads `DegradedBlock(no-baseline)` when nobody has a share. The metric's definition and the window are in the `Usage` title's popover. In the depth chart block an `Offense` / `Defense` / `Special teams` switch shows one view at a time (default Offense). **Offense** is a formation (`teams/OffenceFormation.jsx`): LWR, SWR inside it, the five linemen on a dashed line of scrimmage, TE, RWR, then QB and RB; the field layout starts at 1180px (below it the same blocks stack as a list by position), and a field wider than its container scrolls inside the card. Each QB/RB/WR/TE slot shows its starter as a tile on a raised ground: headshot, name and injury code; then, on a row of its own under them (backups and injured tiles too), a position-rank chip in the top-12 / 13–24 / 25+ tier colour and season points; then `Age` · `Snaps` · `Dyn` columns (a QB has no `Snaps` column) and an owner footer. Backups are tiles of the same width with headshot, `#n` depth number, rank chip, points and owner (`Free agent` included); two are visible, then `+n more` expands the rest. The expander is collapsed on mount, except when the pop-up's subject is behind it. The subject is ringed wherever he sits. A name too long for its tile is clipped inside it, the full name on hover. The owner footer reads `Your team` (accent), the owner's name, or `Free agent`, and is absent while rosters are not loaded. In the field layout the outside columns (LWR, SWR, TE, RWR) and the line sit over two rows: LWR, TE and RWR span both, and QB and RB sit side by side under the line. A lineman is a small card — photo from Sleeper when his id resolves to a Sleeper player, else his ESPN photo by the oline `espnId`, else a neutral placeholder (his name then opens nothing) — with last name and slot, the rank-1 entry only; the line is a centred row, not spread across the field. Under the linemen sits a team line rank on the depth chart's window: `Pass pro` (team sacks ÷ dropbacks from Sleeper's team totals, lowest = 1st) and `Run block` (team yards before contact per carry, highest = 1st), each `<ordinal>` (`of <N>` on hover) with its value, `—` under 100 dropbacks / 75 carries or without team totals; both are proxies, as their popovers say, and neither takes a tier colour. **Defense** and **Special teams** are fixed-width slot cards (DL, LB, DB rows; K, P, LS) that wrap at phone width. Every number reads one window, named with the sources (Sleeper depth order; OL via nflverse with its date) in the `Depth chart` title's popover (no caption): Market's default (the live season when usable, else the newest completed season), with points and ranks on the pop-up rank rail's bases (live Sleeper weekly rows, or `careerStats`); an absent value reads `—`. Through the NFL postseason, until `careerStats` carries the season just played, the chart keeps that season while the rail shows the one before. A slot's starter is the first entry by `depth_chart_order` (null last). The slot is Sleeper's `depth_chart_position` code, not `position`; generic `DL`/`LB`/`DB` and unknown codes get their own labelled cards and nothing is dropped. Under the formation, inside its card, an `Injured` row shows dimmed tiles for the team's QB/RB/WR/TE who have no Sleeper depth slot and carry an injury tag (IR, Out, PUP …; status is not consulted, since Sleeper marks IR players Inactive): position and injury code at full contrast, then headshot, name, rank chip, points and owner, each name opening the pop-up. The row is absent when there are none. Sleeper's generic `OL` is not rendered — linemen come from `nflverse/oline` (latest state per team); an OL entry links to the pop-up only when its gsis/espn id resolves to a Sleeper player with an agreeing surname. A K card keeps the card fantasy layer (name opens the pop-up, owner or `Your team`, injury chip). The OL area renders `Loading…` while pending, `DegradedBlock(not-yet-accruing)` for an incomplete load, `DegradedBlock(no-baseline)` for a team absent from a complete one. A team with no depth entries at all renders one `DegradedBlock(no-baseline)`.

**Three states**, matching the Teams index's own gate exactly (`loaded` first, or a valid team flashes degraded before the eager effect resolves): `loaded===false` → the loading line; `loaded===true` with the current season's teamContext load absent or incomplete → `DegradedBlock` (`not-yet-accruing`); `loaded===true` and the season is complete but the abbr is absent from its `teams` → `DegradedBlock` (`never-available`) — an unknown or historical `:abbr` lands here, never a crash or a redirect.

---

## Player detail pop-up (`src/components/dp/PlayerDetailTabs.jsx` + `PlayerDetailModal.jsx`)

Opens from a row click (or Enter/Space on a focused row) on Market or Portfolio, via `onOpenPlayerDetail(player_id)` → `App.jsx`'s `openPlayerDetail(id)`. Mountable from any surface — the state lives in `App.jsx`, not in either table.

**Shell (`PlayerDetailTabs.jsx`, 1b Slice v)** — scrim (`z-40`) + panel (`z-50`, so it renders above the mobile `BottomTabBar`'s `z-40`), a tab strip, the compare matrix, and the body. The panel is full-screen below `md` (no border or radius); from `md` it is 96% × 96% of the viewport, centred, at most 1920px wide. `Escape` and a scrim click both close the whole pop-up.

**Body (`PlayerDetailModal.jsx`)** — facts first: a header over five tabs, performance, usage and environment leading and model output last. No route, no hash. Takes `{ playerId, myTeamName, onCompare, onNavigateAway, onOpenPlayerDetail, bodyTab, onBodyTabChange }`; the scrim, close `×` and Escape belong to the shell. The selected body tab is the shell's state, so it carries across player switches (a teammate opened from Team lands on Team) and each opening of the pop-up starts on Overview. **Layout:** from `md` the header and tab row stay put and the selected panel scrolls; below `md` the whole body, header included, scrolls as one and the tab row scrolls sideways. Only the selected panel is mounted.

**Header** (on every tab) — the identity row: Sleeper headshot with the position as a corner badge (the position chip when the photo cannot load), name, and the meta line `team · Age · Year · owner` (team logo and code, linked to the team's depth chart when `teamLink.js` resolves a current team; `Unowned` / `Owned by you` / `Owned by <team>`); on the right a **Window** select and **Compare**. Under it the **fact strip** (`dp/FactStrip.jsx`, items from `src/utils/factStrip.js`), two columns on a phone and five from `md`: QB `FP/G · FP · Pass Att/G · Carry Share · Looks/G`; RB `FP/G · FP · Snap% · Carry Share · Tgt Share`; WR/TE `FP/G · FP · Snap% · Tgt Share · Looks/G`; other positions have none. Values, formats and position ranks are Market's own — `buildWindowStats` and `rankWindow` over the selected window with the same games floors (32 on Career) — so a figure equals Market's for that player. A ranked item shows `<POS><rank>`, a track filled from last place to first with ticks at the 12th and 24th place (only those inside the ranked pool), and the track fill and rank text take the tier colour of the rank: top 12, 13–24, 25+ (`dp/tierScale.js`); an unranked one has neither, and a missing value reads `—`. The pop-up requests no gamelogs: shares split a traded player's weeks by team only once every window season's logs are already loaded, so they can differ from Market's Usage view (`PROVISIONAL(heuristic)`). The window list, default and setting are Market's (`localStorage['market-window']` through `useMarketWindowId`): changing it in either place changes both, and a stored id that is not offered falls back to the default without being rewritten. The window does not scope the tabs' own content (the depth chart keeps Market's default window).

**Tabs:**
- **Overview** — a main column of three facts-over-time cards and a rail. The cards always show the player's history across seasons; the header's Window select does not scope them (it scopes the fact strip only). Season axes: Performance uses the player's axis seasons plus the live season when the rank rail shows it, Usage the axis seasons plus the live column when `usableLiveSeason` holds, Environment the loaded league seasons (completed only). The rail: in-season the `{liveSeason} SO FAR` block (PPG, rank pair, games; `No games yet` / `Weekly stats not loaded`), the rank rail (`RANK · {season}`, or `RANK · {liveSeason} SO FAR` in-season: the top five at the position by total points plus the player, `TOT` · `/G` · `PPG`), the games-played grid, and a link to Model. At ≥1180px (the `dpwide:` token, `--breakpoint-dpwide` in `src/index.css`) the rail is a 300px column with its own scroll (360px from `2xl`, 1536px); below, the cards stack above it. From `2xl` the Performance card puts the season chart beside the by-week strip, and Usage and Environment sit side by side (Environment spans the row when there is no Usage card). From `dpwide` the season chart stops growing at 760px. The season chart, weekly strip and heatmap scroll sideways inside their own cards; the usage minis wrap.
  - **Performance** (`dp/OverviewPerformance.jsx`, `src/utils/overviewPerformance.js`) — points per game per season as a line over that season's position tiers, with season total points as faint bars behind it. The left axis (points per game) and right axis (total points) both start at 0 with rounded ticks and share gridlines: the 12th, 24th and 36th best points per game among the players `rankDual` ranks per game at the position (so its games floor applies; a tier with too few players is absent). The bands are labelled at the left edge (`WR1`/`WR2`/`WR3`; a band too thin to hold its label goes unlabelled). Under each column the season, points per game, the total-points rank (`WR5`) and the per-game rank (`WR7/g`, none under the floor), each coloured by its tier. Hovering a column shows games, total points, points per game and both ranks. A season with no finite points is a gap and a `—`, never 0. The live column (QB/RB/WR/TE, `'{yy} so far`, or the bare year once the live season is complete) is fed by the rank rail's own weekly rows and ranks — present when the phase leads with this season and those rows are loaded for it. Below, one season **by week**: in-season the live season (`No {season} weekly stats loaded.` without the rows), otherwise the latest season on his axis; positions other than QB/RB/WR/TE get one line saying so. Each played week is a bar coloured by his finish among the position that week (top 12 / 13–24 / 25+). One tier legend (top 12 / 13–24 / 25+) sits in the card head; the chart bands, rank labels and week bars all use it (`dp/tierScale.js`). Other slots never show a number: `bye`, `out` (did not play), `—` (no recorded game) or a dashed future stub; a season before 2021 has 17 slots. Live week kinds are My Team's strip's own (`buildSeasonGrid`, byes from the schedule); a completed season reads `weeklyStatus`, where served files record byes as no recorded game. A completed season draws finishes only when every row at the position carries exact league weeks (`weeklyPointsMethod 'exact'`); otherwise a `NOT MEASURED THEN` block counts the rows that do not.
  - **Usage** (`dp/OverviewUsage.jsx`) — one small chart per row of the Usage tab's grid (the same `buildUsageGrid` call, so values and ranks match), only for positions that have rows: the latest value with his rank (or the grid's `<N g` / `low vol` marker, and the season when it is not the newest column), the player's line (broken at a season with no value), the range from the best to the 12th best at the position (shaded) and the position median (dashed). Sack rate is drawn inverted so better is up; each rank takes its tier colour (top 12 / 13–24 / 25+, `dp/tierScale.js`) and the shading the top-12 tier colour; average depth has a median but no band and a neutral rank.
  - **Environment** (`dp/OverviewEnvironment.jsx`, `src/utils/overviewEnvironment.js`) — a metric × season heatmap of his team's PROE, pace, success rate and red-zone TD rate, each cell the value and league rank, shaded by rank (brighter is better; pace ranks lower seconds first, from `computeLeagueStanding`). A traded player gets a team line under the season headers. A season with no resolved team or no complete teamcontext load is a void cell; with no resolved team at all the card is a `NOT YET — ACCRUING` block.
- **Game log** — the game log and Distribution cards (below).
- **Usage** — the usage & efficiency grid and the In-season Opp/G line (below).
- **Team** — the Usage, Depth chart and Environment cards (below).
- **Model** — in order: a `Model` card with Dynasty score / Market value / Next season / Floor risk, values only (the `next` figure's three labels `NEXT SEASON` / `PROJECTED · {projSeason}` / `REST OF SEASON`, `PROVISIONAL(no-data)` on the Market value's omitted 30-day Δ); the season-lag note when `seasonPhase`'s `lastCompleteSeason` is past `mostRecentSeason`; the Career PPG chart with the projection bar; "What drives the score" (the five weighted `dynastyScore.components`); SIGNALS badges (`src/utils/dynastySignalBadges.js`), when there are any; "Why next season" (projection adjustment chips + closest career comps); and POSITION IN PORTFOLIO.

**Empty states** are explicit throughout. With no `dynastyScore` at all (no `playerRows` row) the pop-up shows the header — identity row without an owner, and the fact strip, which needs no model — and one line, with no tabs. Null `.components`, `.signals`, `projection`, `ktcValue`, a `computeConsistency` of `null` or with a null `sd`, an empty `comps` list and each card's own degraded paths below are handled in place — see `PlayerDetailModal.test.jsx` and its `.tabs`, `.factStrip`, `.seasonPhase`, `.gameLogDistribution`, `.usageAvailability`, `.environment` and `.depth` siblings.

### Game log and Distribution (dp-v2 Slice 4a)

**Game log card** (Game log tab; `dp/GameLogSection.jsx`, helpers in `src/utils/gameLog.js`) — one row per game the player's team played in the season picked in the card header — every season the player has played plus the live season (newest first, default the newest); older seasons load on demand; the live season is built from Sleeper's weekly rows (no EPA column) — REG weeks 1–18 then POST, each row a context block from `nflScheduleByYear` (`WK · OPP · RESULT · SPREAD · TOTAL · ROOF · WEATHER`) plus a **per-position** production block from `gameLogsByYear` and a right-aligned `PTS`.

- **Byes vs did-not-play** come from `careerStats[season][playerId].weeklyStatus` (18-slot, `week-1`-indexed, `'P'`/`'B'`/`'D'`) — **never** a schedule scan (that derivation is circular: the week-grain team join reads the very gamelogs row that's absent on a bye). A `'B'` week renders a labelled full-width row (`WK n · BYE — no row exists in the source. Not a zero.`); a `'D'` week renders the real schedule context with `—` across the production block and `PTS`.
- **`RESULT` is derived**, not printed — `schedule.games[].result` is the home margin (`null` for every unplayed game, `0` a tie); `deriveGameResult()` orients it to the player's own team via `homeTeam`/`awayTeam` and both scores.
- **`PTS` reads the display series from `outlookConsistency.resolveDisplayWeeklyPoints`** (object, 1-based key), not `gamelogs`' nflverse `fantasyPoints`/`fantasyPointsPpr` — for a store season whose row has `weeklyPointsMethod 'exact'` (served `weeklyStats` scored week by week, D-47) the exact league-scored week with no caption, and otherwise the served half-PPR week (`sourceWeeklyPoints`), labelled half-PPR under the table; for a live-API season the league-scored week, labelled as league scoring; `—` when the row's basis is unknown. It is REG-only, so every POST row's `PTS` is `—` by design.
- **Production is per position** (`GAME_LOG_COLUMNS` in `gameLog.js`, `TE` aliases `WR`): QB gets `CMP/ATT · YDS · TD · INT · EPA/ATT`; RB gets `CAR · YDS · TD · TGT · REC · EPA/CAR`; WR/TE get `TGT · REC · YDS · TD · AVG DP · EPA/TGT`. Every rate is recomputed from its game-level counting components; a zero/null denominator renders `—`, never `0`.
- Team resolution for the schedule join is `resolvePlayerTeam` (week grain first — era-remapped from the gamelogs row's own `team` field — season grain as fallback for weeks with no gamelogs row).
- Degrades to `DegradedBlock` (heading still renders) when `gameLogsByYear`/`nflScheduleByYear` aren't `complete` for the season, or when the player has no `games[]` in an otherwise-complete family (rookie → `NOT YET — ACCRUING`, otherwise `NOT MEASURED THEN`).

**Distribution card** (Game log tab; `dp/DistributionSection.jsx`, bucket helpers in `src/utils/distribution.js`) — a histogram of per-game fantasy points, over `computeConsistency`'s **own** `seasons` window (the 3-qualifying-season pool — reused, never re-derived); every value — histogram, mean/SD/CV, counts, ±1 SD markers, pips — is computed over the display series via `extractDisplayGamePoints`/`summarizeGamePoints`, so its SD equals the Model tab's Floor-risk `±SD` for exact and live-API league rows; a caption states the basis (or the per-season mix). Buckets are 5-point (`0–5 … 30–35`, `35+`) **plus an explicit `<0` bucket** (per-game league points do go negative). An empty bucket renders a void slot (dashed baseline), never a zero-height fill. A shape block alongside gives pooled mean/SD/CV and `X of N` counts over 20 and under 10, `N` always the pooled game count; coverage pips read the pooled **game** count via `coverageBand`, not the season count (`coverageBand(≤3)` would read `'low'` for every player if seasons were used, since `computeConsistency` caps its window at 3 seasons). `consistency === null` renders `NOT YET — ACCRUING`; a non-null consistency with a null `sd` (pooled games under `MIN_POOLED_GAMES`) still draws the histogram and shape block, with the SD row and the ±1 SD dashed markers omitted.

### Usage & efficiency and Availability & role (dp-v2 Slice 4b)

Both are view-only: they add no stat key and no `App.jsx` state.

**Usage & efficiency card** (Usage tab; `dp/UsageEfficiencySection.jsx`, derivation in `src/utils/usageEfficiency.js`) — a season
grid: rows are the position's metrics (`USAGE_GRID_ROWS`), columns the player's axis seasons
(`PlayerDetailModal.jsx`'s `axisSeasons`, oldest → newest, shared with the games-played grid) and, when
`usableLiveSeason(currentSeasonTotals, dataSeason)` holds, a rightmost live column headed
`{season} so far` (the bare year once `phase.liveSeasonComplete`). QB rows are `cmpPct`, `passerRating` and
`sackPct` (sack rate, `pass_sack ÷ (pass_att + pass_sack)`, per dropback, lower is better). RB rows are
`rushShare`, `rbTargetShare`, `yardsPerCarry`, `snapShare`, `rushRzShare`; WR/TE rows are `targetShare`,
`airYardsShare`, `aDOT`, `snapShare`, `recRzShare`. QB has no snap-share or red-zone row: QB snap share is
near-constant (~0.95) and would wrongly penalise injury-fill starters (`usageMetrics.js`'s
`SNAP_POSITIONS`), and his own-team share of red-zone pass attempts is ≈1.0.

**Sources.** `buildUsageGrid` makes one `marketWindowStats.buildWindowStats` call per column; every row, the
player's value and the pool's values read that one Map, so the numbers are Market's. Red-zone share is on the
games-played basis (`usage.rzRushShare`/`rzTgtShare`) like the other shares: Σ player ÷ Σ his team's weekly
totals over the weeks he played, each week credited to the team he played for where that season's game logs
are loaded, otherwise to his season team (so a column's shares and ranks can update when the game-log picker
loads that season). Retired ids stay in that denominator (`isOffenceRow` passes ids absent from
`playerMap`).

**Cells.** Each cell is the value over his rank at the position (`WR22 of 104`; competition ranking, ties
share). **Pool:** every player in the column's season rows whose `playerMap` position is the card's position
with at least 8 games that season — not filtered by roster, starter status or `playerRows`; a `careerStats`
id absent from `playerMap` has no position and is not in the pool. The live column's gate is pro-rated:
`max(1, ceil(8 / 17 × T))`, T = the most played-or-did-not-play weeks on any live row (the team games
played). The QB rows also require Market's 14 pass attempts a game (`METRIC_BY_ID` `minVolume`). `of N` counts
the players actually ranked on that row (in the pool, over any floor, with a value). The cell background is
the percentile among the same values on the `/week` colour scale (inverted for sack rate, so the lowest rate
is brightest); average depth is ranked but off the scale. A player under the games gate shows the value with a
`<N g` marker; a QB under the floor shows `low vol`; neither is ranked or coloured; those cells (and average
depth) take the neutral `dp-chip` fill, which the legend labels `not ranked`. A cell with no value (an
untracked key such as pre-2020 `off_snp`, a season without weekly coverage, no live row) is a void cell with a
dashed bottom border, never `0`; a window reaching before 2020 on a card with a snap-share row also carries a
`NOT MEASURED THEN` note under the grid. A legend states the colour scale, the rank basis (league scoring not
involved; `/week`'s colours rank league starters instead) and the live threshold (the bare `{season}: {N}+ games`
once the season is complete). The first column is frozen
inside `FrozenScroll` for narrow screens; a row's definition opens with `DefinitionPopover`'s
`strategy="fixed"`, so the card does not grow while it is open. A `DISPLAY ONLY` badge sits at the top of the section.

`EPA per opportunity` is **cut permanently** (`fb8c2dd`) — gamelogs is 8.2 MB/season,
so a five-season series would cost ~33 MB to draw five bars, and `advStats`, the only cheap
season-aggregated alternative, carries no EPA.
The Floor-risk figure's note (Model tab) also carries a `ceiling-floor` line (two entries of two lines each, `Best · 2023` over `WR1 · WR1/g` and `Worst · 2022` over `WR3 · WR3/g`: the best and worst single-season positional finish by total points, with the per-game rank beside it, `seasonRanks.js`'s `buildSeasonPositionRanks`/`computeCeilingFloor`, memoised per open; ranks and season only), and the usage card shows a role chip (`usage-role`) in its DISPLAY ONLY header row for RB/WR/TE — `outlookUsage.classifyRole` over the latest season's share (and snap share for the top band), banded against `buildRoleCohort` over `playerRows` (the same array Market receives); its popover states the share, snap share and band cutoffs it used (a season-team basis, which can differ from the grid's); it renders nothing for a QB or a thin cohort.

**Games-played grid** (Overview rail; `dp/AvailabilityRoleSection.jsx`, `src/utils/availabilityGrid.js`) — two of the
design's three blocks. A games-played grid (the same `axisSeasons` × 18 weeks) reads
`careerStats[season][pid].weeklyStatus` and renders **all four** codes: `P` played, `D` did not
play, `B` bye, `X` "no game recorded". `B` is real but is currently only ever seen in **API-only
mode** (`VITE_DATA_STORE_URL` unset) — the served `nfl/season-totals` files never emit it (verified
across every player in the 2025 file; real byes land in `X` there), so `X`'s legend/caption says so
explicitly when the rendered window has any. The legend lists `B` only when the window actually has
one. Byes are **never** reconstructed from the schedule — season-grain team is a single dominant
team per season (CR-02's `aggregateWeeks` rule), so a traded player would get phantom byes for his
old team's weeks. The design's third block, a weekly status strip sourced from Sleeper players-state
snapshots, is **omitted outright** — the app has no loader for that family (capture-only in the data
repo) — and gets **no `DegradedBlock`** standing in for it: the degraded kinds describe states of
data, and dressing an unwired capability as `NOT YET — ACCRUING` would say something false.
`roleRank`/`usageShare` (also dark since 1b Slice viii) were judged not to fit and were left dark
rather than given an invented third block.

**Depth chart card** (Team tab; `dp/DepthSection.jsx`) — the team page's `teams/DepthChart.jsx`
for the subject's current team (see *Tabs and the Depth chart view* above: usage list, formation, window rule,
owner lines, unit switch and its degraded states). The pop-up shows the usage block as its own card above
the Depth chart card (`blockClassName`). The subject's tile (starter, backup
or injured) carries a ring, and the subject's usage row is highlighted. Clicking
any player opens or activates that player's tab. The wrapper is props-only: rosters and the
offensive-line load reach the modal through `ProfileDataContext` (`rosterTeams`, `oline`,
`onNeedOline`), and mounting the chart requests the same one-shot oline load as the team page; with
no oline value the OL area reads as loading and the rest renders. A player on no current NFL team
reads `DegradedBlock(no-baseline)`.

**In-season Opp/G line** (popup-opp-before-after) — below the usage grid, inside the same card, for QB/RB/WR/TE
only (`usage-opp-live`). It reads `currentSeasonTotals` from `ProfileDataContext` and runs `buildInSeasonPosteriors`
over the one player's row, so it shows the same string as Market's Opp shift hover: `oppBeforeAfter` text
(`19.4 (2025 season) → 21.0 this season`) where a relative shift exists; `{rate} this season` with a `new role` chip
for a player with no baseline; a bare `—` otherwise (no games yet, or a scoring-basis mismatch); and `—` with
"No in-progress season loaded" when `usableLiveSeason` is false. It sits outside `UsageEfficiencySection`, so it renders
when that section shows its no-qualifying-seasons block.

### Environment (dp-v2 Slice 4c)

**Environment card** (Team tab; `dp/EnvironmentSection.jsx`, helpers in `src/utils/environment.js`) — the last
piece of Slice 4, and the family's first rendering consumer anywhere in `src/` of teamcontext's
`off.*`/`def.*` shape (previously loader-only). `App.jsx`'s existing `teamContext` effect (Slice 2)
was widened in this slice from `dataSeason`-only to a **five-season window**
(`Promise.allSettled`-batched, one merged setter write). The section's inputs are `careerStats`,
`teamContextByYear`, the open player's id and `envAxisSeasons`.

Four series metrics, each a REG-only season aggregate — `computeTeamSeasonMetrics` filters to
`seasonType === 'REG'`, sums the counting components across a team's games that season, then
divides (never sums a stored rate, CR-10's rule):
- **PROE** — `(off.passPlays ÷ off.plays) − (off.proeXpassSum ÷ off.proePlays)`, a **difference**,
  `signed` mode. The denominator is `proePlays`, not the also-present `proePassPlays` — verified
  against real `nflverse/teamcontext/2025.json` (ARI week 1: `37/61 − 36.561/61 = +0.0072`, matching
  the stored `proe` of `0.007`; pairing with `proePassPlays` gives `−0.3816`, nonsense).
  `src/api/teamContext.js`'s header comment paired the fields wrongly until this slice fixed it —
  it was the only in-repo record of the pairing.
- **Pace** — `Σ off.neutralSeconds ÷ Σ off.neutralGaps`, `scaled` mode, **lower is better** — its
  league rank is computed in the opposite direction from the other three metrics here.
- **Success rate** — `off.successes ÷ off.successPlays` (NOT `÷ off.plays`, which returns ≈1.0 for
  every team), `scaled` mode.
- **Red-zone TD rate** — `off.rzTdTrips ÷ off.rzTrips`, `scaled` mode.

**Its own axis, not 4b's** — `envAxisSeasons` (computed once in `PlayerDetailModal.jsx`) is
`Object.keys(careerStats).sort().slice(-5)`, the last five **league** seasons — the same window
`App.jsx`'s loader effect requests — not `axisSeasons` (4b's `careerHistory.slice(-5)`, the
player's last five seasons *with data*). For an older player those two sets can be entirely
disjoint, which would make every Environment bar a void slot if the section reused 4b's axis.
Per season, the player's team is resolved via `resolvePlayerTeam`. The "Team by season" line was
removed: that axis is the league window, not the player's seasons; a per-season team display returns on
Overview in a later slice. A season with no resolved
team, or with `teamContextByYear[season]` absent or `complete !== true`, is a per-metric void slot.
If the player's team resolves in **none** of the loaded seasons, the whole section renders a
`DegradedBlock` (`not-yet-accruing`) instead of five empty splits, mirroring 4b's
`UsageEfficiencySection` empty-axis precedent.

**League median and rank** (`computeLeagueStanding`) come from the *same loaded season's* full
32-team `teams` object — no extra fetch, and always the same season as the value being ranked.
The rank column reads `<ordinal>`, with `of <N>` on hover.

A **splits block** beneath the series (current season only, not a trend): `off.epaSum÷epaPlays`
with a pass/rush split (`passEpaSum÷passEpaPlays` / `rushEpaSum÷rushEpaPlays`), `Σ plays ÷ games`,
`Σ pointsScored ÷ games`, and the player's own defense's `def.epaSum÷epaPlays` — captioned with its
polarity (negative = the defense playing well, which is *bad* for the player's own offensive
volume) rather than coloured by the offensive rows' up/down convention, since the sign means the
opposite thing here.

No badge: the display-only wording is in the `Environment` title's popover. Guarded by `teamContextViewOnly.test.js` (unedited, still
green) — none of this reaches projection or scoring.

### Tab strip and multi-open (1b Slice v)

Up to `TAB_CAP` (4) players open at once, `App.jsx`'s `tabs[]` (oldest first) + `activeTab`. `openPlayerDetail(id)`'s signature is unchanged from Slice ii — activates an already-open tab rather than duplicating it; otherwise appends and activates. **At the cap, the OLDEST tab is evicted (FIFO)** — replacing the *active* tab was rejected during planning because it silently removes what the user is currently reading; FIFO applies identically whether the new tab came from a row click or the dropdown. Closing a tab activates its left neighbour (or `null`, closing the whole pop-up, when it was the last one). The FIFO-eviction and neighbour-activation rules are pure functions in `src/utils/tabState.js` (`addTab`/`removeTab`), extracted out of `App.jsx` specifically so they're unit-testable without mounting the whole app.

### Compare matrix (1b Slice v)

Renders only with ≥2 tabs open, seven rows, facts first: Age, PPG now, Consistency, then under a `Model` divider PPG next, Games proj., Market value, Dynasty score (the mock's eighth row, `Risk`, is cut: this program has no Low/Med/High thresholds anywhere, and `Consistency` already carries the same underlying `±sd`). **Colours the winner relative to the currently open tabs** (the design doc's reading), not the mock's absolute per-player thresholds (`dyn >= 70`, `age <= 25`, etc.) — a matrix exists to compare, and an absolute threshold can mark a cell green in a comparison where that player is clearly the worse of the two. Missing values render `—` in muted and are excluded from the min/max entirely (a player with no KTC value must not "win" Market value by being null); an all-tie row (including the degenerate one-real-value case) renders every cell neutral.

All per-tab data is sourced through `useProfileData()` in one `useMemo`, never through `usePlayerProfile` — that hook is bound to a single `playerId` and cannot be called once per open tab. Two fields need care: `Games proj.` reads `seasonProjections[id]?.projectedGames` (not a `playerRowsWithProj` field — that memo never merges it), and `PPG now` reads the row's `currentSeasonPPG` guarded `> 0` (the row field is `0`, never `null`, for a player with no most-recent season; an unguarded `0` would render as real and could lose a comparison it was never actually part of).

### "+ Add player to compare" dropdown (1b Slice v)

No text input — the design specifies a static top-5 list, not a search field, so none was built. Suggestions are the top 5 open (non-open) players by `dynastyScore.score`, reusing `dp/cells.jsx`'s `PlayerCell` per row. Stays visible at the 4-tab cap (picking one just triggers the same FIFO eviction a row click would). The identity row's "Compare" button (dead in Slice ii — there was nothing to point it at yet) now opens this dropdown. `Escape` is handled by **one** `window` listener in the shell that branches on the dropdown's own open/closed flag — closing the dropdown if it's open, otherwise closing the whole pop-up — rather than two separate listeners, which can't express "close the dropdown only" (a second listener's `stopPropagation` against the first is a no-op on the same target). Each suggestion carries the Sleeper headshot and team logo through `PlayerCell`.

### Convergence debts, settled

The tab strip above was meant to eventually retire the Explorer's own `ComparisonTray` and (with
its last consumer gone) `SpiderChart.jsx`, but neither could happen while `/players` was still
live. Both retired by deletion in 1b Slice viii, along with the rest of the five convergence debts
— see master-plan §6a.

---

## Team depth chart (`buildTeamDepthChart`)

`buildTeamDepthChart(nflTeam, playersMap, playerRows)` in `teamContext.js`.

Groups all skill-position players on `nflTeam` by position (QB/RB/WR/TE), sorts each group by `depth_chart_order` then by current-season PPG, and returns:

```js
{
  QB: [{ player_id, full_name, age, depthOrder, dynastyLabel, dynastyScore, dynastyConf, ktcValue, currentSeasonPPG }],
  RB: [...],
  WR: [...],
  TE: [...],
}
```

`usePlayerProfile.js` still computes this, returned under the key **`teamDepthChart`** (not
`depthChart` — that name appears nowhere in the hook; corrected 2026-08-17). The Explorer's Player
Profile panel, its original consumer, was deleted with that surface in 1b Slice viii, leaving it
dark; no surface renders it. The pop-up's Team tab and the team page's depth view read
`utils/depthChart.js` (Sleeper slot codes) instead.

---

## Systems (`src/components/dp/*`, `src/utils/coverageBand.js`)

dp-v2 Slice 1 landed five shared primitives and one pure util, all shipped unused at the time —
exercised only by their own tests — pending real consumers with real data behind them. `CoveragePips`
and `DegradedBlock` gained their first consumer in dp-v2 Slice 4a (Distribution's pooled-game-count
pips; both new sections' degraded states). `DefinitionPopover` gained its first in
dp-v2 Slice 4b (the Usage tab's grid); `SeriesBars` is consumed by `dp/EnvironmentSection.jsx` and the
teams surfaces. `TrendCell` remains unused,
reserved for a later slice. This section documents the vocabulary so later slices wire into it
rather than reinvent it.

**Coverage bands** (`coverageBand.js`) — the single source of the "how much do we know" vocabulary:
`coverageBand(n)` maps an observation count to `'none' | 'low' | 'medium' | 'high'`
(`0` / `1-3` / `4-6` / `≥7`), `pipCount(band)` maps a band to a pip count (`0-3`). Mirrors
`ktcHistory.js`'s confidence thresholds but diverges at `n=1`: `computeKtcSignals` floors at
`n < 2` → `'none'` because every signal it emits is a *trend*, and a trend needs two observations;
`coverageBand` describes whether a value is *readable*, which takes one. `dp/CoveragePips.jsx`
renders the band as three ascending-height spans (`bg-dp-text-5` filled / `bg-dp-pip-off` unfilled)
— no colour under any prop, ever; decorative (`aria-hidden`), the caller carries the label in text.

**The one trend treatment** (`dp/TrendCell.jsx`) — series → signed delta (glyph first, colour
second: `▲`/`▼`/`→`) → window label, fixed order, three geometries (`cell`/`tile`/`section`) via a
lookup, not three components. Band-gated: `high`/`medium` show the series, `low` suppresses it
(delta + window survive), `none` renders `—` only; an absent or unrecognised band is treated as
`none` — this repo's direction on unknown input is to show less, not assert more. A band never
implies a delta exists (`coverageBand`'s `n=1` `'low'` can have `delta == null`); the caller passes
the delta, `TrendCell` never computes one. `projectedIndex` marks one bar dashed and excludes it
from nothing — it is the caller's job to keep it out of the delta calculation upstream.
Market's Model view renders it as the KTC trend column.

**Definitions** (`dp/DefinitionPopover.jsx`) — click-triggered, never hover (must work by keyboard:
the trigger is a `<button>`, `Escape` closes and returns focus). Content order: term + scope → one-
sentence gloss → percentile strip (league 10th/50th/90th with the subject marked — no colour, no
verdict; further right is good for a receiver and bad for a runner) → coverage pips + span → field
expression (mono, wraps on any character). One popover open at a time via local state + a
click-outside handler — no context/provider. The optional `strategy="fixed"` (default `'absolute'`)
positions the panel against the viewport below the trigger, flipping above near the bottom, left clamped to
8 px from either edge, and closes on any scroll or resize — used by the usage grid's row labels inside
`FrozenScroll`.

**The five degraded kinds** (`dp/DegradedBlock.jsx`) — `not-yet-accruing` (capability real, history
hasn't happened), `not-measured-then` (hard coverage cliff at a date), `undefined-here` (no
denominator for this player-game), `never-available` (no source exists, none coming —
the only kind with the amber border/label pair, `dp-down-border`/`dp-down-text`; the other four are
neutral), `no-baseline` (value is real, no prior snapshot to diff against). Never a call to action —
no "check back soon", no retry, no link; the app is a static client over a CDN and cannot fetch what
is missing. An unrecognised kind degrades to the neutral border with the slug uppercased rather than
throwing.

**The two normalisation regimes** — `dp/cells.jsx`'s `CareerBars` is **zero-based** (`max` over
positive values; a `0.0` season must look like nothing but stay visible as a small stub).
`dp/SeriesBars.jsx` and `dp/TrendCell.jsx` are **min–max normalised** instead — a market-value
series like `9781 → 9989` is flat under zero-based scaling, so only min–max shows the movement the
column exists to show. Never render a value series with `CareerBars`, and never render a PPG series
with `SeriesBars`/`TrendCell` in `'scaled'` mode without a stated `domain`; both files carry this
rule as a header comment. A void slot (`null`/`undefined`/non-finite — only `Number.isFinite` counts
as measured) renders identically across both: no fill, a 1px dashed `border-top` in `dp-slate-2` at
the baseline, never a filled stub. `SeriesBars` never pads to a fixed length and never substitutes
`0` for a null; `'signed'` mode draws a real zero axis (positives above / negatives below a 1px
`dp-muted-2` rule) — required for series like PROE/EPA where a floored negative would render as the
same small positive stub that means *measured zero*, the exact confusion void slots exist to
prevent. `'signed'` mode's first real consumer is dp-v2 Slice 4c's PROE row
(`dp/EnvironmentSection.jsx`) — every dp-v2 Slice 4b series before it used `'scaled'` only.

---

**Pop-up type scale** (`dp/typeScale.js`) — four steps: 11px for decorative mono labels only
(`MICRO_LABEL`, `MICRO_CHIP`: section and column heads, state labels, repeated position chips, whose
meaning the adjacent value or heading carries), 12px (`text-xs`) as the floor for every reader-facing
line, 13px (`RANK_TEXT`) for position ranks and rank-rail values, 14px (`text-sm`) for the fact-strip
ranks; larger sizes are unchanged. One exception: `dp/cells.jsx`'s `PlayerCell`, the shared table cell
(the compare dropdown shows it), keeps its own smaller sizes. `popupTypeFloor.test.js` guards the floor.

### Season order (app-wide convention)

Time runs left → right wherever seasons sit side by side: oldest first, then the current season, then
the projection (My Team: `2025 | 2026 so far | ROS`). In one stacked cell the current season is the
main value and the prior season the grey sub-line, which names its season (SNAP: `61%` over grey
`2025 · 58%`). Inline text pairs run oldest first (rank line: `2025 QB34 · QB30/g · 2026 QB20 · QB18/g`). New surfaces
follow it. Market's `Prev rk` (prior-season rank: total points · per game) sits immediately left of the current FP/G.

Frozen columns: tables with a player column freeze slot + player through `dp/FrozenScroll` and
`dp/frozen.js` (the lineup, Starting ten and Bench) so the player stays in view when the table scrolls.
Market freezes its player column alone (`dp/MarketTable` wraps its table in `FrozenScroll`; `FactTable` freezes the first column). A sticky cell is a stacking context, so `FROZEN_POPOVER_LIFT` raises a player cell while an age-caution popover is open inside it (Market, Starting ten, Bench).

Shared player cell: every player cell (This week, Market, My Team including Defences ahead and Weakest slots, team detail, the pop-up compare) is `PlayerCell` in `dp/cells.jsx` — photo 28px below `md` and 40px from `md` up, a position chip (off on This week), the name, then one grey sub-line that starts with the team abbreviation (`KC · 25 · 3yr`) and a team-logo watermark at 0.3 opacity in a right gutter the text column reserves (`md:pr-(--wm-gutter)`, logo width + 4px), hidden below `md`. The surface supplies content through three slots: `sub` (sub-line text after the abbreviation), `marker` (nodes after the name, never truncated) and `footer` (lines under the sub-line). The sub-line is `text-dp-text-4`, which keeps 4.5:1 on the card grounds; no text renders over the logo. The name truncates with the full name as its `title`; frozen-column callers on a phone pass `photoFromMd` and `PLAYER_CELL_PHONE_CAP` (`dp/frozen.js`).

---

## Theming & tokens

All color is defined in `src/index.css` `@theme` as CSS custom properties and consumed via Tailwind's arbitrary-value syntax (`bg-[var(--token)]`). When adding a new surface or component, choose an existing token — never a raw Tailwind palette class. The app is dark-only (dp-v2 Slice 0): a new token now takes a single value. The existing `.dark` block and its overrides stay (the CSS is not retokenised) — but the block is not to be extended.

**Surfaces & elevation (1e).** The page is painted with `--color-canvas` (a distinct ground), and `--color-surface…--color-surface-5` are the cards/panels/fills that layer above it — a cool-tinted near-black canvas with standard lighter-as-higher elevation. The tint is fully contained in the canvas/surface/border block of `src/index.css` — re-tint there in one edit (shift hue, keep the step spacing). Text and semantic tokens remain AA on these surfaces.

## Color token system (`src/index.css`)

All UI color is expressed through CSS custom properties defined in `@theme` inside `src/index.css`. Components use Tailwind's arbitrary-value syntax — `bg-[var(--token)]`, `text-[var(--token)]` — instead of Tailwind's built-in color scale.

### Two-tier architecture

**Tier 1 — chromatic primitives** (`--c-{hue}-{shade}`): exact Tailwind palette hex values. Example: `--c-indigo-500: #6366f1`. Primitives are used directly when a specific shade is needed (badges, chart fills, focus states).

**Tier 2 — semantic role tokens**: reference primitives by role. Light values are the exact hex in use today; dark-mode values are defined in the `.dark` block but not yet applied.

Key semantic groups:

| Group | Tokens |
|---|---|
| Surface | `--color-surface` … `--color-surface-5` |
| Border | `--color-border`, `--color-border-strong` |
| Text | `--color-text`, `--color-text-strong`, `--color-text-secondary`, `--color-text-semi-muted`, `--color-text-muted`, `--color-text-faint`, `--color-text-faintest`, `--color-text-disabled` |
| Accent (indigo) | `--color-accent`, `--color-accent-text`, `--color-accent-hover`, `--color-accent-subtle-bg`, `--color-on-accent` |
| Semantic | `--color-positive-text`, `--color-negative-text`, `--color-scrim`, `--color-tooltip-bg/fg` |
| Chart | `--color-chart-grid`, `--color-chart-axis`, `--color-chart-label`, `--color-chart-recent`, `--color-chart-above`, `--color-chart-below` |
| Compare / sparkline | `--color-compare-1`, `--color-compare-2`, `--color-sparkline` |
| Toast / inverse surface | `--color-toast-bg`, `--color-toast-track` (dark surface even in light mode) |
| Confidence dots | `--color-conf-dot-high`, `--color-conf-dot-moderate`, `--color-conf-dot-default` |
| Market / phase | `--color-market-up/down/neutral`, `--color-phase-*` |

The `.dark` block in `index.css` does not contain overrides for every token — 29 semantic tokens have one and 35 deliberately do not (both verified AA on both grounds in 1b Slice 1e). It is activated via the class variant `@custom-variant dark (&:where(.dark, .dark *))`; class `dark` on `<html>` is now unconditional (dp-v2 Slice 0 — the app is dark-only).

### Injury chip (W2b-1q)

`StatusChip` colours Questionable with `--color-dp-caution-text` / `--color-dp-caution-border` (outlined amber) and every severe designation with `--color-dp-severe-text` / `--color-dp-severe-bg` (filled red, the family of the missed-week cell). Outline-vs-fill is the second channel beside hue.

### Percentile scale (W2b-1)

`--color-dp-scale-0…5` are the six stops of the `/week` season-grid scale (bottom of league starters → top); `percentileColour.js` interpolates linearly between them in sRGB and picks pure black or white ink (`--color-dp-scale-ink-dark/-light`) by contrast, ≥ 4.5:1 across the scale. `--color-dp-missed` (solid red) marks a missed week and `--color-dp-bye` / `--color-dp-bye-stripe` (the `bg-dp-bye-hatch` utility) a bye; both carry no text and are labelled. The scale is a *rank among league starters at the player's position*, not a verdict: a position whose live pool is below `MIN_POOL_SAMPLES` reads the prior league's pool, and one with no usable pool renders a neutral chip.
