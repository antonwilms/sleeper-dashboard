# D2a — Facts-first tabbed pop-up: header, fact strip, five body tabs, Model last

Review depth: full — the shared modal every surface opens, new shell state (body tab), a window setting shared with Market, and heavy churn across five pop-up test files.

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. The change is visual: run the app from `.claude/launch.json` for the smoke check (done-definition step 6), then stop it. App repo only, view-only: no scoring change, no new data family, no cross-repo contract. Base: `8a6e066`.

## Binding (Anton, verbatim)

- 2026-12-03: the pop-up is facts first. Performance, usage and environment lead and are shown over time and against the league; computed / abstract data (dynasty score, market value, projections, floor risk, drivers, signals, comps) must not be the first thing seen. "Shop this asset" is removed. Signals must not gain prominence. The boxed top-row tiles go.
- 2026-12-03: proceed now, knowingly overriding the 2026-11-29 strategy memo's "no new pop-up polish until the playoffs end".
- 2026-12-04 (D1 open items): the K card's "yours" becomes "Your team"; a "Not on the depth chart" line under the formation lists the team's rostered QB/RB/WR/TE players who have no Sleeper depth slot (injured reserve etc.), each clickable like the field; OL backups stay off the field.

Mockup: `popup-overview-R4.png` (planning chat; sample data). In scope: player tab strip (unchanged), identity row, Window select, fact strip, tab row. Its Overview body charts are D2b.

## Out of scope

The new Overview charts (D2b); new metrics; Market behaviour (the only Market edit is the storage swap in §3); the compare matrix and the "+ Add player to compare" dropdown (both still show dynasty score / KTC; waived — see Plan review); projection/scoring; `usePlayerProfile`; the depth chart's window (Open question 2).

## Facts checked at planning time (2026-12-04, live source at 8a6e066)

- `dp/PlayerDetailModal.jsx`: `SECTIONS` :42-52; scroll-spy :300-352; empty state `if (!dynastyScore)` :358-380 (headshot, name, no-data line); meta :382-392; `tiles` :394-477 (`dynasty`, `market` with `PROVISIONAL(no-data)` :417, in-season `sofar`, `next`, `floor`); **Shop this asset** + its `PROVISIONAL(no-data)` :544-552; `season-lag-note` :579-583; career chart :586-614 (`chartBars` :245-266, `PROVISIONAL(mock-copy)` :589); right rail :620-694 (portfolio, SIGNALS, rank rail); sections :698-934. `liveUsable` :194-197 equals App's `liveSeasonUsable` (`App.jsx:254-256`).
- `PlayerDetailTabs.jsx` renders `<PlayerDetailModal key={activeTab}>` (remount per player) and mounts only while `tabs.length > 0 && careerStats` (`App.jsx:1688`): shell state resets per open. `SectionIndex.jsx`'s sole consumer is the modal.
- Market (`market/Market.jsx`): `loadWindowId` :68-73 reads `localStorage['market-window']` once at mount (:283); `setWindowId` :284-288 writes it + `setPage(1)`; `windows` :295-298; `activeWindow = windows.find(w => w.id === windowId) ?? defaultWindow(windows)` :301-304 (stale id not written back — `Market.factViews.test.jsx` test 11); Usage-only `shareLogs` :307-311 (gamelogs once every window season is `dataSeason` or present in `gameLogsByYear`) + request effect :314-319; `windowStats` :325-330; FP/G median :332-339; `rankWindow(factStats, MARKET_METRICS, rankOptionsFor(activeWindow))` :350-353.
- `factViews.js`: `CAREER_MIN_GAMES = 32` :29, `rankOptionsFor` :204-206. `FactTable.jsx:100-112`: cell = `metric.format(v)` + ` · median` + `#rank`.
- `marketMetrics.js` `rankWindow` :124-156: floor `minGames` else `ceil(0.5 × max gp)` on non-`total` metrics; `{ rank, of }`, competition ranking; `fp` is `total`. Positions: `snapPct`/`tgtShare` RB/WR/TE, `carryShare` QB/RB, `passAttPerG` QB, `looksPerG`/`fp`/`fpPerG` all.
- `marketWindowStats.js`: `availableWindows` :26, `defaultWindow` :40, `buildWindowStats` :71; only `usage.<share>` reads `gameLogsByYear`. `metricGlossary.js` shorts `FP/G`, `FP`, `Snap%`, `Tgt Share`, `Carry Share`, `Looks/G`, `Pass Att/G`; `headerLabel` :114.
- `currentSeasonTotalsIsolation.test.js:419-433`: among `useProfileData(` consumers only `PlayerDetailModal.jsx` may mention `currentSeasonTotals` → every new component is props-only, and all window math lives in the modal.
- `teams/DepthChart.jsx:55` `FantasyEntry` renders `mine ? 'yours' : owner` (only the K card reaches it). `utils/depthChart.js:68` `buildDepthChart` skips players whose `depth_chart_position` is not a non-empty string. Sleeper `status` values seen in the data repo's captured players: `Active`, `Inactive`, `Injured Reserve`, `Practice Squad` (counted by grep). `playersMap` is the full `getAllPlayers()` map, so practice-squad players carry a `team`.

## Design decisions (fixed)

- **DD1 Body tab state in the shell.** `PlayerDetailTabs` owns `const [bodyTab, setBodyTab] = useState('overview')` and passes `bodyTab` / `onBodyTabChange={setBodyTab}` to the modal. The modal accepts them optionally: `const [localTab, setLocalTab] = useState('overview'); const tab = bodyTab ?? localTab; const setTab = onBodyTabChange ?? setLocalTab` (so modal-only tests run uncontrolled). The shell outlives player switches (tab kept, teammate opened from Team lands on Team) and unmounts on close (each open starts on Overview).
- **DD2 Tabs.** `BODY_TABS = [{ id: 'overview', label: 'Overview' }, { id: 'game-log', label: 'Game log' }, { id: 'usage', label: 'Usage' }, { id: 'team', label: 'Team' }, { id: 'model', label: 'Model' }]` (module const in the modal; Model last). Row: `role="tablist"` `aria-label="Player detail"`, `flex gap-6 px-7 border-b border-dp-border overflow-x-auto shrink-0`; buttons `role="tab"` `aria-selected`, testid `body-tab-<id>`, `text-[13px] py-2.5 whitespace-nowrap`, active `text-dp-text font-semibold border-b-2 border-dp-text`, else `text-dp-muted`. Only the active panel mounts (`role="tabpanel"`, testid `body-panel-<id>`). Unmounting is fine: the game-log season pick lives in the modal; DepthChart's unit switch resets (accepted).
- **DD3 Layout.** The modal root: `flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-hidden`. Header block (`data-testid="popup-header"`: identity row + fact strip) and the tab row are `shrink-0`. Panels other than Overview: `md:flex-1 md:min-h-0 md:overflow-y-auto pt-5`. Below md the whole body (header included) scrolls as one; from md the header and tab row stay put. Overview panel: `md:flex-1 md:min-h-0 md:overflow-y-auto dpwide:overflow-hidden flex flex-col dpwide:flex-row`; its main column `data-testid="overview-main"` `flex-1 min-w-0 dpwide:overflow-y-auto pt-5`; its rail `data-testid="overview-rail"` a **sibling** of the main column (never inside it): `w-full dpwide:w-[300px] shrink-0 dpwide:border-l border-dp-border bg-dp-chrome px-5 py-[22px] flex flex-col gap-[18px] dpwide:overflow-y-auto`. From 1180px the rail has its own column and does not scroll away; below it stacks under the main column. Keep the `dpwide:` token rule (header comment :39-41).
- **DD4 Window select reads and writes Market's setting through one hook.** New `src/hooks/useMarketWindowId.js`:
  ```js
  export const MARKET_WINDOW_KEY = 'market-window'
  export const MARKET_WINDOW_EVENT = 'market-window-change'
  export function readMarketWindowId()            // localStorage.getItem, try/catch → null
  export function useMarketWindowId()             // → [id, setId]
  ```
  `useState(readMarketWindowId)`; an effect subscribes to `window` `MARKET_WINDOW_EVENT` and re-reads; `setId(next)` (stable `useCallback`) writes storage (try/catch), sets state, then `window.dispatchEvent(new Event(MARKET_WINDOW_EVENT))`. Market: delete `loadWindowId`, use `const [windowId, saveWindowId] = useMarketWindowId()` and `setWindowId = useCallback(id => { saveWindowId(id); setPage(1) }, [saveWindowId, setPage])`. Nothing else in Market changes (no page reset on an external change). Why: Market stays mounted under the pop-up holding its mount-time value.
- **DD5 Pop-up window resolution = Market's.** In the modal, before the empty-state return: `windows = careerStats ? availableWindows({ careerStats, currentSeasonTotals, liveUsable }) : []`; `activeWindow = windows.find(w => w.id === windowId) ?? defaultWindow(windows)`. The select renders only when `windows.length > 0`: `<label className="flex items-center gap-1.5 text-xs text-dp-muted">Window <select data-testid="popup-window" aria-label="Window" value={activeWindow.id} onChange={e => setWindowId(e.target.value)} …>` with Market's option list (`w.label`). Mount never writes (a stale stored id stays stored, as in Market).
- **DD6 Window stats and ranks = Market's.** In the modal:
  - `dataSeason = deriveDataSeason(careerStats)` (already imported; equals Market's `completedSeasons[0]`).
  - `stripLogs = activeWindow && activeWindow.seasons.every(y => y === dataSeason || gameLogsByYear?.[y] !== undefined) ? (gameLogsByYear ?? null) : null` — Market Usage's settled rule; **no load requests** from the pop-up (the §usage and §depth precedent: loading 8.2 MB per window season on an open is not acceptable). Tag it (see Provisional tags). Only the shares can differ from Market's Usage view (traded player, unloaded season).
  - `windowStats = activeWindow ? buildWindowStats({ window: activeWindow, careerStats, currentSeasonTotals, playerMap: playersMap, gameLogsByYear: stripLogs }) : null`.
  - `windowRanks = windowStats ? rankWindow(windowStats, MARKET_METRICS, rankOptionsFor(activeWindow)) : null` — `rankOptionsFor` imported from `../market/factViews` (no copy of `CAREER_MIN_GAMES`).
  - `stripMedian`: when `windowStats?.get(playerId)`: `weeklyMedians(buildWindowWeeks({ window: activeWindow, careerStats, currentSeasonTotals, pids: [playerId] }).get(playerId), MARKET_METRICS.filter(m => m.kind === 'perGame')).fpPerG ?? null`, else `null`.
  - `factItems = buildFactStrip({ position: player.position, ws: windowStats?.get(playerId) ?? null, rank: windowRanks?.[playerId] ?? null, fpPerGMedian: stripMedian })`.
  All are `useMemo`s placed above `if (!dynastyScore)`.
- **DD7 `src/utils/factStrip.js` (new, pure, view-only).** Imports `METRIC_BY_ID` (`marketMetrics`) and `GLOSSARY`, `headerLabel` (`metricGlossary`) only.
  ```js
  export const FACT_STRIP_IDS = {
    QB: ['fpPerG', 'fp', 'passAttPerG', 'carryShare', 'looksPerG'],
    RB: ['fpPerG', 'fp', 'snapPct', 'carryShare', 'looksPerG'],
    WR: ['fpPerG', 'fp', 'snapPct', 'tgtShare', 'looksPerG'],
    TE: ['fpPerG', 'fp', 'snapPct', 'tgtShare', 'looksPerG'],
  }
  export const FACT_TICKS = [12, 24]
  export function trackFill(rank, of)   // of <= 1 → 1; else 1 − (rank − 1) / (of − 1)
  export function buildFactStrip({ position, ws, rank, fpPerGMedian })
  ```
  `buildFactStrip` → `null` when `position` is not a key; else one item per id: `{ id, label: headerLabel(id), term: GLOSSARY[id].label, gloss: GLOSSARY[id].definition, value, rank, fill, ticks, note }`.
  - `value`: `v = ws && metric.positions.includes(ws.position) ? metric.value(ws) : null`; finite → `metric.format(v)` (Market's own cell format), else `'—'`.
  - `rank`: `rank?.[id]` when `v` is finite, else `null` (`{ rank, of }` from `rankWindow`). `fill = rank ? trackFill(rank.rank, rank.of) : null`; `ticks = rank ? FACT_TICKS.filter(k => k < rank.of).map(k => ({ k, at: trackFill(k, rank.of) })) : []`.
  - `note` (null when `v` is not finite): `fpPerG` → `` `median ${fpPerGMedian.toFixed(1)} · ${gp} game(s)` `` (drop the median part when `fpPerGMedian` is null; `game` when `gp === 1`); `fp` → `ws.leagueScored ? 'league scoring' : 'half-PPR basis'`; `snapPct` → `'of team offensive snaps'`; `tgtShare` → `'of team targets, games played'`; `carryShare` → `'of team carries, games played'`; `passAttPerG` → `'per game played'`; `looksPerG` → `'attempts + carries + targets'`.
- **DD8 `src/components/dp/FactStrip.jsx` (new, props-only).** `FactStrip({ items, position })`; renders nothing for `items == null`. Container `data-testid="fact-strip"`, `grid grid-cols-2 md:grid-cols-5 gap-x-6 gap-y-4 px-7 pb-5`. Per item `data-testid="fact-<id>"`: label line `<DefinitionPopover term={item.term} gloss={item.gloss}><span className="text-[11px] text-dp-muted">{item.label}</span></DefinitionPopover>`; value line `fact-<id>-value` (`font-dp-mono text-[21px] font-semibold text-dp-text`) and, when `rank`, `fact-<id>-rank` `${position}${rank.rank}` (`font-dp-mono text-xs font-semibold text-dp-up-text`, `title={`#${rank.rank} of ${rank.of} ${position}s`}`); track only when `rank`: `fact-<id>-track` `relative h-1 mt-1.5 rounded-full bg-dp-border-row` with `data-fill={fill.toFixed(4)}`, fill div `bg-dp-up h-1 rounded-full` width `fill×100%`, ticks `fact-<id>-tick-<k>` `absolute top-[-2px] w-px h-2 bg-dp-muted-2` at `left: at×100%`; note `text-[11px] text-dp-muted mt-1.5` when non-null. No boxes, no borders per item.
- **DD9 Identity row** (shared by the normal and empty-state renders; a local `IdentityRow` function component in the modal file, or inline JSX built once — Session 2's choice, one source either way). Headshot + position badge unchanged; name unchanged; meta line in the mockup's order: team (logo + `<Link>` exactly as today, `popup-team-link`, `onNavigateAway`) · `Age ${age}` (omitted when null) · `Year ${years_exp + 1}` (omitted when null) · owner (`Unowned` / `Owned by you` / `Owned by ${ownership}` as today). Right side, `flex items-center gap-2 shrink-0`: the Window select (DD5) then Compare (unchanged). **Shop this asset is deleted with its `PROVISIONAL(no-data)` comment.** Empty state: the owner segment is omitted (no `playerRows` row → owner unknown, never a false "Unowned").
- **DD10 Overview panel (interim until D2b).** Main column: the career chart **without** the projection bar — `overviewBars = chartBars.filter(b => b.kind !== 'projection')`, title `Career PPG`, right caption `career avg {careerAvgPPG.toFixed(1)}` only (no projection, no ±SD). Factor the chart into a local `CareerPpgChart({ testId, title, caption, bars })` used by Overview (`testId="career-chart"`) and Model (`testId="career-chart-model"`, today's title, caption and `PROVISIONAL(mock-copy)` comment unchanged); each bar column gets `data-testid={`chart-bar-${b.key}`}`; `maxBarValue` is computed per chart from its own bars. Rail, in order: (1) in-season only, `rail-sofar` — today's `sofar` tile content moved verbatim (label `{liveSeason} SO FAR` in its `DefinitionPopover` with `TILE_GLOSSARY_IDS.sofar`, value, note incl. `RankPair`, `No games yet` / `Weekly stats not loaded`); (2) the rank rail unchanged (wrapper `data-testid="rank-rail"`); (3) divider + `<AvailabilityRoleSection careerStats playerId axisSeasons />` (renders its own "Games played" heading; the "Availability & role" card title is retired); (4) divider + `<button data-testid="overview-model-link" onClick={() => setTab('model')} className="text-left text-xs text-dp-muted hover:text-dp-text-2">Model view → dynasty score, projection, drivers and signals</button>`.
- **DD11 Game log panel**: the §game-log card then the §distribution card, unchanged. **Usage panel**: the §usage card incl. `usage-opp-live`, unchanged. **Team panel**: the `DepthSection` card then the Environment card, unchanged props. Remove every `<section id … data-section-id … ref={setSectionRef}>` wrapper (cards stay, `px-7 pb-6` on a plain div).
- **DD12 Model panel** (single column), in order: (1) a card `data-testid="model-figures"`, title `Model` (`text-[13px] font-semibold text-dp-text mb-3.5`), body `grid grid-cols-2 md:grid-cols-4 gap-5` of the four former tiles **unboxed** (`tiles` minus `sofar`; each keeps `data-testid="tile-<key>"` and all its content and tags); then `season-lag-note` (copy unchanged); (2) `CareerPpgChart` with the projection bar; (3) What drives the score; (4) signals — when `badges.length > 0`, a card `data-testid="model-signals"` with today's `SIGNALS` heading and badge rows, same 12/11px type (no larger than the drivers card); (5) Why next season + comps; (6) a card with POSITION IN PORTFOLIO (today's markup). Delete `seasonsOfData`'s `indexSections` use; keep `seasonsOfData` for the dynasty note.
- **DD13 Delete**: `SectionIndex.jsx`, `SectionIndex.test.jsx`, `SECTIONS`, `indexSections`, `activeSectionId`, `sectionRefs`, `intersectingRef`, `scrollColRef`, the observer effect, `selectSection`, `setSectionRef`, the `SectionIndex` import. `CoveragePips` stays (DefinitionPopover, DistributionSection use it). Test stubs for `IntersectionObserver`/`scrollIntoView` may go where nothing else needs them.
- **DD14 Empty state (`!dynastyScore`)**: the identity row (DD9), then `<FactStrip>` (DD6 still computed — facts do not depend on the model), then today's `No dynasty data available for this player.` line. No tab row, no panels (as today: no body).
- **DD15 Header placement**: `popup-header` = identity row (`px-7 pt-5 pb-4`) + `FactStrip`; the tab row follows. Fact strip renders on every tab.
- **DD16 "Not on the depth chart"** — `utils/depthChart.js` gains:
  ```js
  export const OFF_CHART_POSITIONS = ['QB', 'RB', 'WR', 'TE']
  export const OFF_CHART_EXCLUDED_STATUS = new Set(['Practice Squad', 'Inactive'])
  // The team's QB/RB/WR/TE with no Sleeper depth slot (IR, PUP …); practice squad and inactive excluded.
  export function buildOffChartSkill({ playersMap, abbr })
  ```
  Entry when `normalizeTeamForSchedule(p.team) === abbr`, `p.position` in `OFF_CHART_POSITIONS`, `depth_chart_position` not a non-empty string, `!OFF_CHART_EXCLUDED_STATUS.has(p.status)`; entry `{ id, name: entryName(p, sid), position, injuryStatus, injuryBodyPart }` (same field rules as `buildDepthChart`); sorted by `OFF_CHART_POSITIONS` index, then name, then id. `DepthChart.jsx` memoises it and, in the Offense view directly after `<OffenceFormation>`, when non-empty renders `<p data-testid="dc-offchart" className="text-[11.5px] text-dp-muted">Not on the depth chart: {…}</p>` — per entry a `<button data-testid={`dc-offchart-${e.id}`} onClick={() => onOpenPlayerDetail?.(e.id)} className="text-dp-text-2 hover:underline">{e.name}</button>` + ` ${e.position}` (mono 10px) + the `injuryShort` chip (`dc-offchart-injury-<id>`, same classes/title as `FantasyEntry`'s), separated by `, `. Both surfaces get it (one component, D1 DD1). The status set is a starting point; Anton judges it in the visual check.
- **DD17 K card**: `DepthChart.jsx:55` text `'yours'` → `'Your team'`; classes unchanged.

## Files

New: `src/hooks/useMarketWindowId.js` (DD4), `src/utils/factStrip.js` (DD7), `src/components/dp/FactStrip.jsx` (DD8). Edited: `market/Market.jsx` (DD4 only); `CLAUDE.md` (Docs); `dp/PlayerDetailModal.jsx` (DD1–3, 5, 6, 9–15; signature adds `bodyTab`, `onBodyTabChange`; header comment :28-41 rewritten for tabs); `dp/PlayerDetailTabs.jsx` (DD1; header comment :7-10 — no longer "state-free except the dropdown's own open/closed flag": it also holds `bodyTab`); `utils/depthChart.js` (DD16); `teams/DepthChart.jsx` (DD16, DD17; header comment :16 says `"Your team"`, not `"yours"`); `dp/DepthSection.jsx`, `dp/AvailabilityRoleSection.jsx` (header comments only: Team tab / Overview rail). Deleted: `dp/SectionIndex.jsx`, `dp/SectionIndex.test.jsx`.

## Provisional tags

- New, `PlayerDetailModal.jsx` at `stripLogs` and `FactStrip.jsx` at the value render: `// PROVISIONAL(heuristic): fact-strip shares credit a traded player's weeks to his season team when a window season's gamelogs are not loaded · the pop-up requests no gamelogs · complete gamelogs for every window season`.
- New, `PlayerDetailModal.jsx` at `stripMedian` and `FactStrip.jsx` at the `fpPerG` note render (the same caveat as `FactTable.jsx:101`): `// PROVISIONAL(heuristic): an FP/G median can rest on ratio-scaled weekly points · the row has no served weeklyStats, or they did not sum to the season · weeklyStats on every played row (D-47)`.
- Moved unchanged: Market-value `no-data` (with the tile, Model); career chart `mock-copy` (Model chart only); consistency `heuristic` (:105, stays).
- Deleted with its element: Shop button `no-data`.
- Paste `grep -rn "PROVISIONAL(" src/` into the hand-back.

## Tests

Each: assertion · defect it catches · red step. Modal tests render through `ProfileDataContext.Provider` + `MemoryRouter` as today; add a helper `openTab(id) = fireEvent.click(screen.getByTestId(`body-tab-${id}`))`.

New `src/components/dp/PlayerDetailModal.tabs.test.jsx` (WR fixture with a dynasty score, KTC `7654`, projection, comps, adjustment chips, ≥1 signal badge, careerStats over three seasons, rosterTeams):
1. **Nothing dropped in the move** — asserts, opening each tab in turn, that every former section and figure is present in exactly the named tab: Overview `career-chart`, `rank-rail`, `Games played`, `overview-model-link`; Game log `Game log` card + `Distribution` card; Usage `Usage & efficiency` + `usage-opp-live`; Team `Depth chart` + `Environment`; Model `tile-dynasty`, `tile-market`, `tile-next`, `tile-floor`, `ceiling-floor`, `career-chart-model` with `chart-bar-proj`, `What drives the score`, `model-signals`, `Why next season`, `Closest career comps`, `POSITION IN PORTFOLIO`. Fails if a section or figure was dropped or landed in the wrong tab. Red: delete the Distribution card from the Game log panel.
2. **Shop is gone** — `queryByText('Shop this asset')` is null on every tab and in the empty state. Fails if the button survives. Red: restore the button.
3. **Order and default** — tab labels read exactly `['Overview', 'Game log', 'Usage', 'Team', 'Model']`, `body-tab-overview` has `aria-selected="true"` on mount and `body-panel-overview` is the only panel. Fails if Model is not last or the pop-up opens elsewhere. Red: initial state `'model'`.
4. **No model figure leaks forward** — on mount, within `popup-header` and `body-panel-overview`: no `tile-*`, no `model-signals`, no `chart-bar-proj`, and no text `7,654`, `DYNASTY SCORE`, `MARKET VALUE`, `FLOOR RISK`, the projection value, or the badge's label. Fails if a model figure renders on Overview or in the fact strip. Red: pass the unfiltered `chartBars` to the Overview chart.
5. **Model link** — clicking `overview-model-link` selects Model (`body-panel-model` present). Fails if the link is dead. Red: make its `onClick` a no-op.
6. **Rail does not scroll away** — `overview-rail` is not a descendant of `overview-main`; after `fireEvent.scroll(overview-main, { target: { scrollTop: 800 } })` `rank-rail` is still in the document. Fails if the rail is moved back inside the scrolling column. Red: render the rail inside `overview-main`.
7. **Empty state keeps facts** — with no `playerRows` row for the id (null `dynastyScore`) but careerStats for him: identity row, `fact-strip` with his `fact-fpPerG-value`, the no-data line; no `role="tablist"`; no `Owned by`/`Unowned`. Fails if the empty branch returns before the strip or shows a guessed owner. Red: render the strip only after the `dynastyScore` check.

New `src/components/dp/PlayerDetailModal.factStrip.test.jsx` (reuse `Market.factViews.test.jsx`'s fixture shape: `careerStats` 2023–2024 + `currentSeasonTotals`, `playerMap`, `playerRows`; render Market via props and the modal via context, same data). **Market's live input must equal the modal's:** pass Market `liveSeasonUsable={usableLiveSeason(currentSeasonTotals, deriveDataSeason(careerStats))}` (the modal derives it the same way, :194-197; `renderMarket` defaults it to false). The not-live case is made by giving both the same `currentSeasonTotals` with `complete: false`, never by the Market prop alone:
8. **FP/G parity with Market Overview** — for one WR in the default window: Market's FP/G cell value text (before ` · `) equals `fact-fpPerG-value`, and Market's `#n` equals the number in `fact-fpPerG-rank` (`WRn`). Second case, Career window (`localStorage['market-window'] = 'career'` before both renders): a WR with `ceil(0.5 × max gp) ≤ gp < 32` has no `#` in Market and no `fact-fpPerG-rank`/`-track` in the strip; a WR with `gp ≥ 32` has equal ranks. Fails on a different basis or floor. Red: call `rankWindow(windowStats, MARKET_METRICS)` without `rankOptionsFor`.
9. **Window shared with Market** — render Market and `PlayerDetailTabs` in one tree; change `popup-window` to `'2023'`: `localStorage['market-window'] === '2023'` and Market's Window select (queried `within` Market's container) has value `'2023'` without remount. Then: stored `'2024'` before mount → `popup-window` shows `2024`; stored `'live'` with `currentSeasonTotals.complete: false` in both (so neither offers a live window) → `popup-window` shows the default (`2024`), the same as Market's select, and storage still reads `'live'`. Fails if the pop-up ignores or fails to propagate the setting, or rewrites a stale id. Red: in the modal, write `localStorage` directly instead of through the hook's setter.
10. **Position sets and rankless metrics** — QB fixture: `fact-*` ids are exactly `fpPerG, fp, passAttPerG, carryShare, looksPerG` (no `fact-snapPct`); an RB has `carryShare`, no `tgtShare`; a WR under the games floor shows `fact-fpPerG-value` but no rank/track, and a stat with no value shows `—`. Fails if the wrong set renders or an unrankable metric shows a rank. Red: map QB to the WR id list.

`src/utils/factStrip.test.js` (new):
11. `trackFill(1, 50) === 1`, `trackFill(50, 50) === 0`, `trackFill(1, 1) === 1`, `trackFill(13, 25) === 0.5`; `buildFactStrip` with `rank.of = 20` gives ticks `[12]` only; with `of = 12` gives no ticks; null `ws` → every value `'—'`, every `rank`/`fill`/`note` null; `fpPerG` note `median 18.0 · 12 games` and without a median `12 games`. Fails on an off-by-one fill or a tick past N. Red: `fill = 1 − rank / of`.

`src/components/dp/PlayerDetailTabs.test.jsx` (add):
12. **Body tab survives a player switch** — two tabs; click `body-tab-team`; rerender with `activeTab` = the other id: `body-tab-team` `aria-selected="true"`. Fails if the state resets per player. Red: hold the state in the modal (`useState` there, ignore the props).

`src/utils/depthChart.test.js` (add) and `src/components/teams/DepthChart.test.jsx` (add):
13. **Off-chart list** — `buildOffChartSkill`: a `KC` WR with `depth_chart_position: null`, `status: 'Injured Reserve'` is listed; a slotted WR, a `Practice Squad` WR, an `OL`-coded tackle and a `KC` LB are not; order QB→RB→WR→TE. In `DepthChart`: `dc-offchart` contains his name; clicking `dc-offchart-<id>` calls `onOpenPlayerDetail` with the id; no `dc-offchart` when the list is empty. Fails if slotted or practice-squad players are listed or the name is dead. Red: drop the depth-code filter; then (second red) make the `onClick` a no-op.
14. **K card** — a K owned by `myTeamName` reads `Your team` on the Special teams view, never `yours`. Red: revert the string.

Existing tests to update (keep each assertion's intent; reach the figure through its new tab):
- `PlayerDetailModal.test.jsx`: model-figure, SIGNALS, portfolio, drivers, why-next tests open Model; rank-rail tests stay on Overview; empty-state test asserts DD14; `getAllByText('Why next season')` length 1.
- `.seasonPhase.test.jsx`: `tile-sofar` → `rail-sofar`; `tileCount` becomes 4 Model tiles in both phases + `rail-sofar` present in season only; lag-note/`tile-next` tests open Model.
- `.gameLogDistribution`, `.usageAvailability`, `.environment`, `.depth`: open their tab; delete the three section-id list assertions (test 1 replaces them); the SD comparison reads Model then Game log; games-played assertions read Overview. `PlayerDetailTabs.test.jsx`: `tile-dynasty` opens Model.
- `Market.factViews.test.jsx` stays green unchanged.

## Docs (same change)

- `docs/ui.md` → *Player detail pop-up*: rewrite the Shell/Body paragraphs for: header (identity row, Window select shared with Market, Compare), fact strip (sets, basis = Market's window stats and ranks, track/ticks, the share heuristic), the five tabs and what each holds, the Overview rail, the Model tab order, the empty state. Replace `§overview`/`§availability`/`§depth` wording in the sub-sections with the tab names; drop the index/scroll-spy text. Market's window paragraph: one sentence that the window is shared with the pop-up through `useMarketWindowId`. *Team depth chart* text: the "Not on the depth chart" line and "Your team" on the K card.
- `docs/nav/components.md`: rewrite the `dp/PlayerDetailModal.jsx` row (tabs, header, no index; keep it shorter than today), delete the `dp/SectionIndex.jsx` row, add `dp/FactStrip.jsx`, update `dp/PlayerDetailTabs.jsx` (body-tab state), `dp/AvailabilityRoleSection.jsx` (Overview rail), `dp/DepthSection.jsx` (Team tab), `teams/DepthChart.jsx` (off-chart line), `market/Market.jsx` if it names `loadWindowId`.
- `docs/nav/utils.md`: add `factStrip.js`; `depthChart.js` gains `buildOffChartSkill`.
- `docs/navigation.md` `src/hooks/`: add `useMarketWindowId.js`. `CLAUDE.md` directory table `src/hooks/` row: add `useMarketWindowId`; and the *App.jsx owns all domain/pipeline state* invariant's parenthetical gains one clause: the Market window id may live in `useMarketWindowId` (persisted to `market-window`, shared by Market and the pop-up; view state, not domain state). Stay under the 25,000-byte ceiling (20,447 now).
- Mechanism wording only (`docsAvailabilityClaims.test.js`).

## Copied definitions

None. `rankOptionsFor`, `availableWindows`, `defaultWindow`, `buildWindowStats`, `rankWindow`, `buildWindowWeeks`, `weeklyMedians` are imported, not copied. `buildOffChartSkill` reuses `depthChart.js`'s own `entryName`/`normalizeTeamForSchedule`.

## Done-definition notes

`npm test`, `npm run lint`, `npm run build` (the >500 kB chunk warning is pre-existing). Each new test shown red with its named red step, then restored. Smoke (preview): open a WR from Market in 2025 → pop-up Window reads 2025; switch to live, close → Market shows live; strip ranks match Market's Overview/Usage for that player; rail stays while the main column scrolls at ≥1180px; Team shows the off-chart line for a team with an IR skill player; 375 px: tab row scrolls sideways, strip in two columns, body scrolls as one. Commit on `main`, not pushed. Hand back per CLAUDE.md.

## Open questions for Anton (not blocking)

1. (Settled — Plan review flag 5: waived for D2a.)
2. The depth chart keeps Market's default window (D1 DD2), not the pop-up's Window select. Follow the select?
3. Excluded statuses for the off-chart line: Practice Squad and Inactive. Adjust after the visual check?

## Later slices

- **D2b** (depends on D2a verified and signed off; plan only then). Overview gains, replacing the interim career PPG chart: (1) **Performance** — FP/G by season against that season's position tier cutoffs (12th / 24th / 36th per-game rank, from `rankDual` on each season's lines) with the per-game rank per season, plus the current season by week coloured by weekly position finish (top 12 / 13–24 / 25+) and "N of M games as a top-12 <pos>"; check whether weekly position ranks exist (`weeklyRanks.js`) before assuming; (2) **Usage small multiples** — the position's `USAGE_GRID_ROWS` by season, each with the top-12 range and the position median from the same qualifying pool, latest value + rank; (3) **Environment heatmap** — `SERIES_METRICS` by season (`envAxisSeasons`), cell = value + league rank of 32 (`computeLeagueStanding`), shaded by rank. New derivations from existing rank tables only. Carried in by Anton at D2a sign-off (2026-12-04): (4) reorder the compare matrix facts first (Age, PPG now before the model rows); (5) fix the stale `§depth`/`§usage` section names in the five comments listed under Verification.

## Plan review (2026-12-04, full, opus high)

Five flags (log: `.claude/reviews/popup-tabs-d2a.plan-reviewer.md`). Anton approved the triage 2026-12-04.
- 1 [edge-case] Tests 8/9 compared different default windows (Market `liveSeasonUsable` prop vs the modal's derived `liveUsable`) → fixed: tests 8/9 give Market the modal's derived value and make the not-live case through `currentSeasonTotals.complete: false` in both.
- 2 [edge-case] FP/G median caveat untagged in the pop-up → fixed: second Provisional tag (derivation + render).
- 3 [mechanical] Stale header comments in `PlayerDetailTabs.jsx:7-10` and `DepthChart.jsx:16` → added to Files.
- 4 [invariant] CLAUDE.md's App-state invariant must name `useMarketWindowId` → added to Docs.
- 5 [strategy] The compare matrix (≥2 tabs, above the header) leads with dynasty score and market value → **waived for D2a by Anton 2026-12-04 (Option A)**: it shows only when he deliberately compares players, and his D2a brief put the compare matrix out of scope. Revisit with D2b or later.

No fix adds a `full` trigger; depth unchanged (full).

## Fix pass 1

From implementation-reviewer (full, opus high, on `967e655..805681d`; log `.claude/reviews/popup-tabs-d2a.implementation-reviewer.md`) and Session 2's data finding on DD16. Session 1 triage: items 1–2 fixed here; the reviewer's test-honesty flag (tabs test 2 asserts only the Shop absence, as the task file specified — the hand-back overstated it) needs no code change and is recorded in Verification. Touch only the files named; leave everything else in `805681d` as is.

1. **DD16 rule replaced — Anton chose option A 2026-12-04.** Live Sleeper data: injured-reserve players carry `status: 'Inactive'` with `injury_status: 'IR'` (no `'Injured Reserve'` status observed), so excluding `Inactive` hid all 23 slot-less IR skill players, while 228 slot-less `Active` players (many stale/unsigned) were listed. New rule: list the team's slot-less QB/RB/WR/TE **who carry any injury tag**, whatever their `status`.
   - `src/utils/depthChart.js`: delete `OFF_CHART_EXCLUDED_STATUS`; in `buildOffChartSkill` replace the status check with `if (typeof p.injury_status !== 'string' || p.injury_status.trim() === '') continue`. Comment above the function: `// The team's QB/RB/WR/TE with no Sleeper depth slot who carry an injury tag (IR, Out, PUP …). Sleeper marks IR players status 'Inactive', so status is not consulted.` Entry shape, team/position/slot checks and sort unchanged.
   - `src/utils/depthChart.test.js` test 13 rewritten (fixture players get `status` values as Sleeper sends them): listed — a slot-less WR `{ status: 'Inactive', injury_status: 'IR' }`, a slot-less RB `{ status: 'Active', injury_status: 'Out' }`, a slot-less QB `{ status: 'Active', injury_status: 'Questionable' }`; not listed — a slot-less WR `{ status: 'Active', injury_status: null }`, one with `injury_status: ''`, a slotted WR with `injury_status: 'IR'`, an `OL`-coded tackle, a KC LB with `injury_status: 'IR'`, an SF WR with `injury_status: 'IR'`; order QB→RB→WR. Asserts the IR player is listed and the healthy slot-less player is not; fails if status still filters (IR player hidden) or untagged players are listed. Red: restore the old status filter (IR player drops out); second red: drop the injury check (healthy player listed).
   - `src/components/teams/DepthChart.test.jsx` test 13: change the `hurt` fixture to `status: 'Inactive', injury_status: 'IR'` and add a slot-less KC WR with `injury_status: null` that must not appear in `dc-offchart`. Red: restore the old status filter.
   - Docs: `docs/nav/utils.md` `depthChart.js` row — the `buildOffChartSkill` clause becomes "lists the team's slot-less QB/RB/WR/TE carrying an injury tag (any `injury_status`; `status` is not consulted — Sleeper marks IR players `Inactive`), sorted by position then name" and drops `OFF_CHART_EXCLUDED_STATUS`. `docs/ui.md` / `docs/nav/components.md`: fix any sentence that states the old status rule.

2. **Window choice survives a failed write (reviewer FLAG [fidelity]).** `src/hooks/useMarketWindowId.js`: `setId` dispatches `new CustomEvent(MARKET_WINDOW_EVENT, { detail: next })`; the listener sets state from `e.detail` (never re-reads storage). Header comment: readers take the announced id, so a choice holds for the session even when `localStorage.setItem` throws. `docs/navigation.md` hook row: "announced with a `window` event carrying the new id" instead of "so a mounted reader re-reads it".
   - New `src/hooks/useMarketWindowId.test.jsx`: (a) two components using the hook; `setId('2023')` from one → both read `'2023'` and storage holds `'2023'`; (b) with `localStorage.setItem` stubbed to throw (`vi.spyOn(Storage.prototype, 'setItem')`) and `'2024'` stored, `setId('2023')` → both read `'2023'`. Fails if a reader re-reads storage after a failed write (the choice snaps back). Red: make the listener `() => setIdState(readMarketWindowId())` — (b) fails.

Done-definition: `npm test`, `npm run lint`, `npm run build` (chunk warning pre-existing). Each new/changed test shown red with its named red step, then restored. No app smoke needed beyond confirming on `/teams/WAS?view=depth` (preview) that the off-chart line names a slot-less IR player if one exists, or noting that none does. Commit on `main` as one commit, not pushed. Hand back the SHA, files touched, deviations, and per test: assertion / defect / red step / seen red.

## Fix pass 2

From the fix-pass re-review (light, sonnet, on `805681d..791cb9d`; log `.claude/reviews/popup-tabs-d2a.fixpass1.implementation-reviewer.md`): one surviving flag, routed to Anton, who chose to fix it (2026-12-04). Docs only; no re-review (Anton's call, no code touched).

1. `docs/ui.md:301` (Teams, "Tabs and the Depth chart view"): replace `who have no Sleeper depth slot (injured reserve and the like; practice-squad and inactive players are left out)` with `who have no Sleeper depth slot and carry an injury tag (IR, Out, PUP …; status is not consulted, since Sleeper marks IR players Inactive)`. Nothing else in the file changes.

Done-definition: `npm test` (the docs tests, `docsAvailabilityClaims.test.js` among them, must stay green), `npm run lint`. One commit on `main`, not pushed; do not commit the task file. Hand back the SHA and the one-line diff.

## Verification

- Implementation: `805681d` (Session 2, sonnet). Fix pass 1: `791cb9d` (fix-applier). Fix pass 2: `08afcca` (fix-applier, docs only).
- implementation-reviewer, full (opus, high) on `967e655..805681d`: 2 flags — [fidelity] a failed `localStorage` write snapped the Window choice back (plan flaw in DD4) → fixed (FP1.2); [test-honesty] tabs test 2 asserts only the Shop absence, as specified — the hand-back's description overstated it → no code change, recorded here. Session 2 data finding: DD16's status filter hid IR players (Sleeper marks them `Inactive`) and listed stale `Active` names → rule replaced by Anton's option A, injury-tagged slot-less players (FP1.1).
- Fix-pass re-review, light (sonnet) on `805681d..791cb9d`: 1 flag — stale old-rule sentence at `docs/ui.md:301` → routed to Anton, who chose to fix it → FP2 (`08afcca`), docs only, not re-reviewed by Anton's call. Logs: `.claude/reviews/popup-tabs-d2a.implementation-reviewer.md`, `.claude/reviews/popup-tabs-d2a.fixpass1.implementation-reviewer.md`.
- Checks at `08afcca` (Session 1 ran them): npm test 214 files / 3922 pass · lint 0 problems · build clean apart from the pre-existing >500 kB chunk warning.
- Session 2 deviations, accepted: identity row wraps below md (class-only, browser-checked at 375 px; unplanned but needed — the name was hidden); `overview-main` inner padding div; tests 8 and 11 split into cases plus one extra `factStrip` case; factStrip modal fixture is a Market-fixture variant; depth test 17 rewritten rather than deleted; extra doc wording fixes; substitute red steps for retargeted tests (blank each panel / swap meta order / inject forbidden elements). Not shown red (bodies unchanged, only tab-opening steps added): the environment no-crash smoke, two headshot tests, team-link tests 21/22. FP1 deviations accepted: jsdom docblock + `cleanup()` in the hook test; the test Reader registers its setter in an effect (lint); hook test (a) has no red step of its own (the section named one, for (b)).
- Smoke (Session 2, preview, at `805681d`): Market window 2025 → pop-up reads 2025; strip equals Market (Nacua FP/G 21.3 WR1, FP 340.0 WR1, Snap 68.2% WR49); switch to live and close → Market shows live; 1280×600 the main column scrolls and the rail stays; 375×812 tab row scrolls sideways, strip in two columns, body scrolls as one; all five tabs render; no console errors. Not smoked after FP1: which teams now show an off-chart name (none checked in the app).
- Noted, not defects: at ≥1180 px `body-panel-overview` computes `overflow-y: auto` (harmless, the panel never overflows); stale `§depth`/`§usage` wording in comments outside the touch list (`ProfileDataContext.jsx:7`, `App.jsx:873`, `utils/usageEfficiency.js:1`, `UsageEfficiencySection.jsx:12`, `__tests__/depthChartShared.test.js:5`); compare matrix waived (Plan review flag 5).

## Sign-off decisions (Anton 2026-12-04)

- Open items → D2b's plan: the stale section-name comments and a facts-first reorder of the compare matrix (Later slices, items 4–5).
- The depth chart keeps its own window (the current season by Market's default), not the pop-up's Window picker (Open question 2 closed).

Signed off by Anton 2026-12-04
