# Sortable tables — This Week lineup, My Team (Starting ten, Bench, Team offences, Defences ahead), Standings

Review depth: full — adds a hook that owns (view-local) state (`src/hooks/useTableSort.js`), a `full` trigger
("add a hook or module that owns state"). Otherwise display-only: no `projectedPPG`/dynasty/`factors`/scoring
input, no `playerRows` step, no snapshot capture, no TTL, no dependency, no domain state moved.
`docs/cross-repo-registry.md` cites none of the touched files (grep 2026-11-29: `LineupTable`, `Portfolio.jsx`,
`TeamOffences`, `DefencesAhead`, `StandingsTable`, `cells.jsx`, `sortUtils` — no hits).

Approved by Anton 2026-11-29 — as written; plan-review (full, three rounds): all flags resolved in the task file
(round 3's single flag fixed after review, not re-reviewed). Header-definition behaviour (D1) and centred My Team
headers (`align="inherit"`) chosen by Anton.

Model for Session 2: **sonnet**, effort medium.

## Goal

Every record table's columns sort by clicking the header, as Market and Teams already do. Lineup-type tables
open in their natural order (slot order) and that order is always one click-cycle away. "—" rows sit at the
bottom in both directions.

## 0. Pre-checks done in planning (Session 1, 2026-11-29, HEAD `85b57f8`)

Anchors re-verified against live source:

- `src/components/dp/cells.jsx:45` — `SortTh({ label, col, sortKey, sortAsc, onSort, tooltip, align = 'left', className = '' })`.
  Base classes (`:52`): `px-3 py-[9px] first:pl-[18px] last:pr-[18px] font-dp-mono text-[10px] tracking-[0.08em]
  font-medium uppercase cursor-pointer select-none whitespace-nowrap`, then align, then tone
  `text-dp-text` (active) / `text-dp-muted` (inactive). Arrow ` ↑`/` ↓` only when `sortKey === col`. `tooltip` → `title`.
- `src/utils/sortUtils.js` — `compareNullsLast(va, vb, dir)`; nullish = `null`/`undefined`/`NaN`; strings via
  `localeCompare`. Note: `''` is **not** nullish (sorts first ascending) — getters below map blank strings to `null`.
- `src/hooks/usePlayersTable.js` — two-state toggle, `localStorage` persistence, hard-coded `ascByDefault` list.
  Not reused here: lineup tables need a third "natural order" state and must not persist (they open in slot
  order every visit). Untouched by this slice.
- Tables without `SortTh` (grep `<table` minus `SortTh`, excl. tests): `league/StandingsTable.jsx`,
  `week/LineupTable.jsx`, `portfolio/Portfolio.jsx` (Starting ten `:1113`, Bench `:1321`, Draft picks `:1425`),
  `portfolio/TeamOffences.jsx`, `portfolio/DefencesAhead.jsx` (two tables), plus the out-of-scope
  `ScheduleGrid`, `SeasonGrid`, `GameLogSection`, `UsageEfficiencySection`, `PlayerDetailTabs`.
- `LineupTable.jsx:524` — `starters.map((r, i) => <LineupRow … i={i} flag={flagsBySlot.get(i)} …/>)`; start/sit
  flags are keyed by the **original** starter index (`flagsBySlot`, `:450`). BENCH divider row `:525–531`.
- `Portfolio.jsx:1157` — `myLineup.slots.map((slot, i) => …)`, `data-testid={`starter-${i}`}` on empty slots;
  Bench renders `visibleBenchRows` (`:839`, `benchRows` sliced to `BENCH_COLLAPSED_ROWS = 10` unless expanded).
- Header popovers: `Portfolio.jsx:1123` (ROS, `DefinitionPopover`), `:1143`/`:1352` (GAME SCRIPT);
  `TeamOffences.jsx:86` `th(label, { divider, popover })` (WEEK MARGIN, PROE, PACE, RZ TRIPS/G, DEF EPA ALL,
  QB, SOS). `DefinitionPopover` opens on click (`DefinitionPopover.jsx:73`); existing cells stop propagation
  with `onClick={stop}` (`Portfolio.jsx:219–220`, `TwoYearRank.jsx:7`).

## 1. Decisions

- **D1 Header-with-definition (Anton, 2026-11-29: "Word opens definition").** Where a header word opens a
  `DefinitionPopover` today, it keeps doing so: the popover is wrapped in
  `<span onClick={stop} onKeyDown={stopActivate}>` so the click does not reach the `<th>`. `stop`/`stopActivate`
  get one exported home, new `src/components/dp/stopEvents.js` (`export const stop = e => e.stopPropagation()`,
  `export const stopActivate = e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation() }` — the
  `Portfolio.jsx:220–221` bodies verbatim). `Portfolio.jsx` deletes its two local consts and imports them;
  `dp/TwoYearRank.jsx:5` deletes its local `stop` and imports it; `TeamOffences.jsx` imports both. A move, not
  a copy: after this slice `grep -rn "e => e.stopPropagation()" src/components` hits only `stopEvents.js`. Every sortable
  header in this slice shows a faint idle `↕` when it is not the active sort; clicking the `↕` or anywhere else
  in the header cell sorts. Market and Teams are unchanged (opt-in prop, D3).
- **D2 Natural order restore.** Lineup-type tables (This Week lineup, Starting ten, Bench) and the two whose
  natural order is not a column (Team offences, Defences ahead) cycle **default dir → flipped → natural order**
  on repeated clicks of the same header. Clicking a different header starts that column at its default dir.
  No sort state is persisted; each visit opens in natural order. Standings opens sorted by `#` ascending and
  toggles two-state (its natural order *is* the `#` column). The slot column header stays blank and inert.
- **D3 SortTh extension (no new comparator).** `SortTh` gains optional props; with none of them passed the
  rendered `<th>` and its children are byte-identical to today for Market/Teams/FactTable:
  - `baseClass` (string, default `undefined`). Exact class template:
    ```js
    const DEFAULT_BASE = 'px-3 py-[9px] first:pl-[18px] last:pr-[18px] font-dp-mono text-[10px] tracking-[0.08em] font-medium uppercase cursor-pointer select-none whitespace-nowrap'
    const base = baseClass === undefined ? DEFAULT_BASE : `${baseClass} cursor-pointer select-none`
    const alignCls = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : align === 'inherit' ? '' : 'text-left'
    className={`${base}${alignCls ? ` ${alignCls}` : ''} ${active ? 'text-dp-text' : 'text-dp-muted'}${className ? ` ${className}` : ''}`}
    ```
    `DEFAULT_BASE` is today's `:52` literal verbatim, so the default string is unchanged. A caller's
    `baseClass` carries padding/type only: **no colour (`text-dp-*`, `text-[var(--…)]`) and no alignment
    (`text-left|right|center`) utility**; alignment always goes through `align`, never `baseClass`/`className`.
  - `align` also accepts `'center'` (→ `text-center`) and `'inherit'` (emits no align utility, so the `<th>`
    keeps the browser default — centred — exactly as Portfolio/TeamOffences headers render today).
  - `sub` (node, default `undefined`) — a second header line. When given, children are
    `<div>{label}{arrow-or-hint}</div><div className="text-dp-muted-2 text-[9px]">{sub}</div>`, so the arrow and
    `↕` stay on the label's line; when absent, children are exactly today's `{label}{arrow}` (+ hint).
  - `idleHint` (bool, default `false`) — when true and the column is not active, renders
    `<span aria-hidden="true" className="text-dp-muted-2"> ↕</span>` after the label.
  Accepted visual change: in Portfolio/TeamOffences the inactive tint moves from `text-dp-muted-2` to
  `text-dp-muted`; headers that today carry emphasis `text-dp-text` (LineupTable PROJ, Portfolio's
  `{dataSeason}` / PPG header) lose it except when active. Standings moves from `--color-text-muted` to dp tones.
- **D4 Grouping.** This Week lineup sorts starters and bench **separately**; the BENCH divider stays between
  them. My Team's Starting ten and Bench are separate tables with separate sort state. Bench sorts the full
  `benchRows` before the collapse slice, so collapsed Bench shows the top 10 by the active sort.
- **D5 Defences ahead.** One sort state drives both of its tables: rows are sorted once and the rest-of-season
  week grid renders the same order, so a player's two rows stay aligned. Only the This-week table's headers
  sort; the week grid's headers stay plain (a grid, like SeasonGrid).
- **D6 Out of scope.** `ScheduleGrid`, `SeasonGrid`, the player pop-up sections (per brief), and My Team's
  **Draft picks** table (two columns, already ordered by KTC; pick order has no single comparable value
  without new logic) — open item for Anton.
- **D8 Copy that names the opening order stays.** The lineup card's "{n} slots as set in Sleeper, then the bench"
  (`LineupTable.jsx:458`) and the Bench subtitle "same columns, sorted by rest-of-season projection / projected
  points · the top of this list is who steps in" (`Portfolio.jsx:1304–1306`) are unchanged: they describe the
  order each table opens in, which D2 keeps one click-cycle away.
- **D7 Value, not display.** Every getter returns the underlying number/string the cell's main line renders,
  and `null` exactly where the cell renders `—` (or a blank). A getter must mirror the cell's own empty
  branch (e.g. `empty` rows in Defences ahead, bye rows in the lineup), never read a field the cell hides.

## 2. New modules

### `src/utils/tableSort.js` (pure)

```js
// dir: 'asc' | 'desc'. state: { column, direction } | null (null = natural order)
export function nextSortState(prev, col, defaultDir, { restoreNatural = false } = {})
//  prev?.column !== col            → { column: col, direction: defaultDir }
//  prev.direction === defaultDir   → { column: col, direction: flip(defaultDir) }
//  otherwise                       → restoreNatural ? null : { column: col, direction: defaultDir }
export function sortRowsBy(rows, state, columns)
//  columns: { [col]: { dir: 'asc'|'desc', value: row => any } }
//  state == null or columns[state.column] missing → rows (same array, untouched)
//  else [...rows].sort((a, b) => compareNullsLast(value(a), value(b), state.direction === 'asc' ? 1 : -1))
//  (Array.prototype.sort is stable: ties keep natural order.)
```

Imports `compareNullsLast` from `./sortUtils`; no other comparator logic.

### `src/hooks/useTableSort.js`

```js
export function useTableSort({ columns, initial = null, restoreNatural = false })
// const [state, setState] = useState(initial)
// onSort(col) → setState(prev => nextSortState(prev, col, columns[col]?.dir ?? 'desc', { restoreNatural }))
// returns { sortState: state,
//           sortProps: { sortKey: state?.column ?? null, sortAsc: state?.direction === 'asc', onSort, idleHint: true },
//           sortRows: rows => sortRowsBy(rows, state, columns) }
```

View-local UI state only; no `localStorage`. `columns` is passed every render (getters close over render
values). `onSort` is a plain function recreated each render (no `useCallback`), so it always reads the current
`columns[col].dir`.
Each table defines its `columns` object next to the table; `SortTh` gets `col` = the key and `{...sortProps}`.

## 3. Column specs

Format: header — key — default dir — value getter (`null` cases). "Not sortable" columns keep a plain `<th>`.

### 3a. This Week lineup — `src/components/week/LineupTable.jsx`

Sort state lives in `LineupTableBody` (`useTableSort({ columns, restoreNatural: true })`). Build
`starterEntries = starters.map((r, i) => ({ r, i }))` and `benchEntries` likewise; sort each with the same
`sortRows` (getters read `e.r`); render `<LineupRow r={e.r} i={e.i} flag={flagsBySlot.get(e.i) ?? null} …/>`
and keep the existing `key` expressions using `e.i`. `baseClass` = the local `TH` string minus `text-dp-muted`.
Frozen classes stay on the PLAYER `SortTh` via `className` (as `FactTable.jsx:65` does). `baseClass` also drops
the `text-left`/`text-right` each header carries today (`:466–517`); pass `align="right"` for PROJ, OURS,
IMPLIED, SPREAD, YDS ALLOWED, PACE, PROE and the seven usage columns, `align` left (default) for PLAYER and
ALLOWED / G. PROJ's `px-3` goes via `className` (the `TH` base has `px-2.5`; Session 2 drops `px-2.5` from PROJ's
`baseClass` rather than stacking both).

| Header | key | dir | value |
|---|---|---|---|
| (slot) | — | — | not sortable: it is the natural order (D2) |
| PLAYER | `name` | asc | `r.player_id == null ? null : (r.name || null)` |
| PROJ | `proj` | desc | `r.points ?? null` |
| OURS | `ours` | desc | `oursPending ? null : (ownByPlayer[r.player_id]?.value ?? null)` (OUT/— rows null) |
| VS | — | — | not sortable: an opponent name has no order; ALLOWED / G is the matchup's strength |
| IMPLIED | `implied` | desc | `matchupCols[id]?.implied ?? null` |
| SPREAD | `spread` | asc | `matchupCols[id]?.spread ?? null` (most favoured first) |
| ALLOWED / G | `allows` | desc | `r.player_id == null \|\| r.bye ? null : (r.allows ?? null)` — main number, not the rank line |
| YDS ALLOWED | `yds` | desc | `matchupCols[id]?.yards?.current ?? null` — main line, not the grey prior |
| PACE | `pace` | asc | `matchupCols[id]?.pace?.value ?? null` (seconds/play; lower = faster) |
| PROE | `proe` | desc | `matchupCols[id]?.proe?.value ?? null` |
| RUSH, TARGET, TOUCH, RZ RUSH, RZ TGT | `rush`,`target`,`touch`,`rzRush`,`rzTarget` | desc | `r.usage?.<k> ?? null` — the **share** (the coloured chip), not the count |
| TD | `td` | desc | `r.counts?.td ?? null` — the **count** (a QB's TD is count-only, so share would sink every QB) |
| SNAP | `snap` | desc | `r.usage?.snap ?? null` — this season's share, not the grey prior line |
| WEEKS | — | — | not sortable: a strip of weeks has no single value |

Empty slots (`player_id == null`) read `null` everywhere and sink within the starters group.
Update the header comment's "Nothing on this table ranks or selects players" to say rows open in slot order
and a header click re-orders the view only.

### 3b. My Team Starting ten and Bench — `src/components/portfolio/Portfolio.jsx`

Placement: both `useTableSort` calls sit with the other hooks, after `factsFor` (`:562`) and **before**
`visibleBenchRows` (`:839`) and the early return at `:902` (`if (myTeamName == null) return …`) — rules of hooks.
`:839` becomes `const sortedBenchRows = benchSort.sortRows(benchRows)` and `visibleBenchRows` slices
`sortedBenchRows`. The Starting-ten entries are built null-safe — `(myLineup?.slots ?? []).map((slot, i) => ({ slot, i }))`
— because `myLineup` is null until the lineup loads (the JSX guards it at `:1108`); `sortRows` over them may sit
anywhere before the JSX (it is not a hook).
Two hook instances: `startersSort` (entries as above, render with the
original `i` for keys/test ids) and `benchSort` (over `benchRows`; `visibleBenchRows` slices the **sorted**
list). Both `restoreNatural: true`. Starter getters resolve `row = rowById.get(slot.player_id) ?? { player_id: slot.player_id, full_name: slot.name, ktcValue: null }`
(the same fallback the render builds at `:1188–1191`, so PLAYER sorts by the `slot.name` the cell shows and KTC/2-YR
RANK never read `undefined`) and
`f = factsFor(slot.player_id)`; an empty slot (`slot.player_id === null`) returns `null` for every key. Bench
getters read `entry.row`, `entry.proj`, `entry.bar`, `factsFor(entry.row.player_id)`.
`baseClass` = `TH_CLASS` minus `text-dp-muted-2` — export it from `portfolio/tableClasses.js` as
`TH_SORT_BASE` (derived from the same string, no second literal); `DIVIDER` and frozen classes go via `className`.
`TH_CLASS` carries no align utility today (headers render centred, the `<th>` default), so every Portfolio
`SortTh` passes `align="inherit"` — headers stay centred (Anton, 2026-11-29: "keep centred"). ROS keeps its `DefinitionPopover` per D1.

| Header | key | dir | value (S = Starting ten, B = Bench) |
|---|---|---|---|
| (slot, S only) | — | — | not sortable (D2) |
| PLAYER | `name` | asc | `row.full_name \|\| null` |
| STATUS | — | — | not sortable: injury designations are categorical and most rows are `—` |
| `{dataSeason}` (in-season) | `last` | desc | `f.last` |
| `{season} so far` (in-season) | `soFar` | desc | `f.soFar?.ppg ?? null` — PPG line, not the rank/games sub-line |
| ROS (in-season) | `ros` | desc | `f.ros?.value ?? null` |
| Δ (in-season) | `delta` | desc | `f.ros?.delta ?? null` |
| VS MEDIAN STARTER (B, both layouts) | `vsMedian` | desc | `entry.proj != null && entry.bar != null ? entry.proj - entry.bar.median : null` |
| `{dataSeason} → {projSeason} PPG` (offseason) | `proj` | desc | S: `slot.points ?? null`; B: `entry.proj` — the bold projected line, not the grey last-season line |
| Δ (offseason) | `delta` | desc | S: `f.last != null && slot.points != null ? slot.points - f.last : null`; B: same with `entry.proj` |
| POS RANK (offseason) | `posRank` | asc | `f.posRank?.rank ?? null` — total-points rank, not the dimmer /g rank |
| `{season} WEEKS` (in-season) | — | — | not sortable: a strip of weeks |
| GAMES `{dataSeason}` (offseason) | `games` | desc | `f.weeks == null ? null : f.played` — the played count |
| SHARE | `share` | desc | in-season `f.liveUsage?.share ?? null`; offseason `f.share` |
| SNAP | `snap` | desc | in-season `f.liveUsage?.snap ?? null` (not the grey prior); offseason `f.snap` |
| GAME SCRIPT | — | — | not sortable: a categorical label |
| ROLE | — | — | not sortable: a categorical depth label |
| KTC | `ktc` | desc | `row.ktcValue ?? null` (S: `null` when `rowById` misses — the fallback row has `ktcValue: null`) |
| 2-YR RANK | `twoYr` | asc | `twoYearRanks.get(row.player_id)?.rank ?? null` |

Keys that change meaning by layout (`delta`) are defined from `inSeasonLayout` when `columns` is built.

### 3c. Team offences — `src/components/portfolio/TeamOffences.jsx`

`useTableSort({ columns, restoreNatural: true })`; sort `visible` (after the `hasStarter` filter). The local
`th()` helper gains an optional `col`; with `col` it renders `SortTh` with `align="inherit"` (centred, as today, same
reason as 3b) and
`baseClass={TH_SORT_BASE}`, else today's `<th>`. Popover labels follow D1.

| Header | key | dir | value |
|---|---|---|---|
| TEAM | `team` | asc | `r.team` |
| YOUR PLAYERS | — | — | not sortable: a list of names |
| PTS/G | `pts` | desc | `r.pointsPerGame` |
| PTS ALLOWED | `allowed` | desc | `r.pointsAllowedPerGame` |
| MARGIN | `margin` | desc | `r.marginPerGame` |
| WEEK MARGIN (in-season) | `weekMargin` | desc | `r.weekMargin?.margin ?? null` |
| OFF EPA/PL | `epa` | desc | `r.epaPerPlay` |
| PROE | `proe` | desc | `r.proe` |
| PACE | `pace` | asc | `r.pace` (lower = faster) |
| PLAYS/G | `plays` | desc | `r.playsPerGame` |
| RZ TRIPS/G | `rz` | desc | `r.rzTripsPerGame` |
| DEF EPA ALL | `defEpa` | asc | `r.defEpaPerPlay` (matches Teams' ascending-first) |
| QB · EPA/ATT | `qb` | desc | `r.qb?.epaPerAtt ?? null` — the number, not the name |
| SOS | — | — | not sortable: one rank per position, no single row value |

### 3d. Defences ahead — `src/components/portfolio/DefencesAhead.jsx`

`useTableSort({ columns, restoreNatural: true })`; `const sorted = sortRows(rows)` feeds **both** tables (D5).
`empty = r.bye || r.opponent == null` as today. `baseClass` = each header's current class minus `text-dp-muted` **and** minus its `text-left`/`text-right`;
pass `align` instead (DEF, VS left; PTS/G, SO FAR, BLENDED, RANK, PASS, RUSH, RECORD right — as `:116–124` today).
`TwoLineTh` gains optional `col`/`sortProps`; with them it renders `SortTh` with `label={label}`,
`sub={currentSeason ?? '—'}`, `align="right"`, `tooltip` = today's `title`, so the arrow/`↕` sit on the label line.

| Header | key | dir | value |
|---|---|---|---|
| DEF | `name` | asc | `r.name \|\| null` |
| VS | — | — | not sortable (as 3a) |
| `{priorSeason} PTS/G` | `prior` | desc | `empty ? null : r.prior` |
| `{currentSeason} SO FAR` | `current` | desc | `empty ? null : r.current` |
| BLENDED | `blended` | desc | `empty ? null : r.allows` |
| RANK | `rank` | asc | `empty ? null : r.allowsRank` |
| PASS YD/G | `pass` | desc | `r.yardsCurrent?.pass ?? null` — main line (current season) |
| RUSH YD/G | `rush` | desc | `r.yardsCurrent?.rush ?? null` |
| RECORD | `record` | desc | `recordText(r.recCurrent) == null ? null : (w + t / 2) / (w + l + t)` of `r.recCurrent` |
| WK n (grid) | — | — | not sortable: week grid (D5) |

### 3e. Standings — `src/components/league/StandingsTable.jsx`

`useTableSort({ columns, initial: { column: 'rank', direction: 'asc' } })` (two-state). `baseClass` = local `TH`
minus `text-[var(--color-text-muted)]`; `pl-4 w-10` and `pr-4` via `className`. W/L/T use a new
`align="center"` on `SortTh` (adds `text-center` instead of `text-left`; part of D3, covered by T3).

| Header | key | dir | value |
|---|---|---|---|
| # | `rank` | asc | `row.rank` |
| Team | `team` | asc | `row.teamName \|\| null` |
| Manager | `manager` | asc | `row.managerName \|\| null` (App.jsx:1009 falls back to `''`) |
| W | `wins` | desc | `row.wins` |
| L | `losses` | asc | `row.losses` |
| T | `ties` | desc | `row.ties` |
| PF | `pf` | desc | `row.pointsFor` |
| PA | `pa` | desc | `row.pointsAgainst` |

## 4. Touch list

- `src/utils/tableSort.js` (new), `src/utils/tableSort.test.js` (new)
- `src/hooks/useTableSort.js` (new), `src/hooks/useTableSort.test.js` (new)
- `src/components/dp/cells.jsx` (`SortTh` props), `src/components/dp/cells.test.jsx`
- `src/components/dp/stopEvents.js` (new; D1), `src/components/dp/TwoYearRank.jsx` (import `stop`)
- `src/components/week/LineupTable.jsx`, `LineupTable.test.jsx`
- `src/components/portfolio/Portfolio.jsx`, `tableClasses.js`, `Portfolio.test.jsx`
- `src/components/portfolio/TeamOffences.jsx`, `TeamOffences.test.jsx`
- `src/components/portfolio/DefencesAhead.jsx`, `DefencesAhead.test.jsx`
- `src/components/league/StandingsTable.jsx`, `src/components/league/StandingsTable.test.jsx` (new)
- Docs: `docs/navigation.md` (hooks row for `useTableSort.js`), `docs/nav/utils.md` (`tableSort.js` row;
  `sortUtils.js` row's consumer list), `docs/nav/components.md` (rows for `dp/cells.jsx` SortTh props and each
  touched table: "headers sort; opens in slot/natural order; third click restores"), `CLAUDE.md` *App.jsx owns
  all domain/pipeline state* parenthetical: add "or `useTableSort` (header sort, no persistence)" beside
  `usePlayersTable` (CLAUDE.md is 20,368 bytes; ceiling 25,000).
- Docs: a `docs/nav/components.md` row for `dp/stopEvents.js` (`stop`/`stopActivate`; consumers Portfolio,
  TwoYearRank, TeamOffences).

Not touched: `usePlayersTable.js`, `sortUtils.js`, `Market`, `Teams`, `FactTable`, App.jsx, any util feeding
rows. No copied definitions are created (`stop`/`stopActivate` move to one home, D1).

## 5. Tests to add

Each names the defect it catches and its red step. Null rows are built with the existing fixtures
(`LineupTable.test.jsx` `row()`/`emptyRow()`, `Portfolio.test.jsx` `baseRow()` + `commonProps`/`inSeasonProps`,
`TeamOffences.test.jsx` `baseRow()`/`nullRow()`, `DefencesAhead.test.jsx` `aheadRow()`). How order is read
(filled `ClickableRow`s carry no row test id, and none is added):
LineupTable, Portfolio Starting ten / Bench — `col-player` cells' `textContent` in DOM order, scoped with
`within(...)` to the table (Bench: `within(getByTestId('bench'))`); the lineup's starter/bench split is read
against the `BENCH ·` divider row's position. TeamOffences — `offence-${team}` row ids in DOM order.
DefencesAhead — `ahead-row-${id}` and `ahead-sched-${id}` in DOM order. Standings — each `tbody` row's
second cell (team name) in DOM order.

**T1 `tableSort.test.js` — `nextSortState` cycle.** Asserts, for `defaultDir 'desc'`: new col → desc; same col →
asc; again → `null` with `restoreNatural`, desc without; a different col after any state → that col's default.
Fails if the third click does not restore natural order (or restores it when `restoreNatural` is false).
Red: return `{ column: col, direction: defaultDir }` unconditionally in the third branch.

**T2 `tableSort.test.js` — `sortRowsBy` nulls last both ways and natural passthrough.** Rows `[5, null, 9, NaN, 1]`
via `value: r => r.v`: desc → `9,5,1,null,NaN` (nulls in input order), asc → `1,5,9,null,NaN`; `state null`
returns the same array reference. Fails if nulls lead in either direction. Red steps (both named; each turns one direction red):
**R-desc** — in `sortRowsBy`'s comparator, before `compareNullsLast`, add `if (va == null) return d; if (vb == null) return -d`
(`d` = the ±1 dir; the null branch multiplied by dir, the `sortUtils.js` design-note bug) → nulls lead on desc.
**R-asc** — same with signs swapped (`return -d` / `return d`) → nulls lead on asc.

**T3 `cells.test.jsx` — `SortTh` idle hint and base class.** Default props render no `↕` and today's class
string (regression: Market/Teams unchanged); `idleHint` renders `↕` only while inactive; `baseClass` replaces
`px-3 py-[9px]` and still gets `cursor-pointer select-none`; `align="center"` → `text-center` and no
`text-left`; `align="inherit"` → no `text-left|right|center` at all; with `sub`, the arrow is inside the first child `div`. Asserts the default `className` equals the
literal `${DEFAULT_BASE} text-left text-dp-muted` exactly. Fails if the hint leaks into Market's headers, shows
beside an active arrow, or the default string is reordered. Red: render
the hint whenever `idleHint` is truthy regardless of `active`.

**T4 `useTableSort.test.js` — header click drives `sortRows`.** `renderHook`; `onSort('a')` ×3 with
`restoreNatural` → desc, asc, natural (input order). Fails if `onSort` reads a stale `columns` (rerender with a
changed `dir` for `a`, then a first click must use the new dir). Red: capture `columns` in a `useCallback([])`.

For each table below, three tests (suffix **-a** desc null last, **-b** asc null last, **-c** natural order):

**T5 LineupTable.** Starters: three players, one with `points: null`; one empty slot.
-a click PROJ once → null-PROJ player and the empty slot are the last two starter rows; bench unchanged and
below the divider. Fails if nulls lead on desc, or if bench rows mix into starters.
-b click PROJ twice → nulls still last. Fails if the null sink flips with direction.
-c click PROJ a third time → slot order; and with a start/sit flag on starter index 1, after a PROJ sort the
flag renders on the same player. Fails if order is not restorable or flags follow the visual index.
Red: -a R-desc, -b R-asc (T2); -c drop `e.i` and pass the visual index.

**T6 Portfolio Starting ten (offseason and in-season).** Offseason: a starter whose proj is null; click the
PPG header → that row last (-a), twice → last (-b), thrice → slot order by `col-player` text (-c). In-season
(`inSeasonProps`): click ROS's `↕` (not the word) → sorts; click the word ROS → popover opens and the order does
not change. The fixture's ROS-desc order must differ from slot order (assert that precondition), and the test
also asserts the ROS header shows no ↑/↓ after the word click. Fails if the popover click sorts (D1), or if nulls
lead. Red: remove the `stop` wrapper (popover test); -a R-desc, -b R-asc (T2).

**T7 Portfolio Bench.** 12 bench players, one with `ktcValue: null` and the highest proj; click KTC → that row
is last of the expanded list and absent from the collapsed top 10 (-a); twice → last (-b); thrice → today's
`benchRows` order (-c). Fails if the sort is applied after the collapse slice (collapsed list would be the
natural top 10 re-ordered) or nulls lead. Red: sort `visibleBenchRows` instead of `benchRows`; -a R-desc, -b R-asc.

**T8 TeamOffences.** Two `baseRow`s and one `nullRow`; click PTS/G -a/-b null row last; -c rows back in prop order.
Click the PROE word → popover, no re-order; the fixture's PROE-desc order must differ from prop order (asserted),
and the header shows no ↑/↓. Fails as T6. Red: as T6.

**T9 DefencesAhead.** One bye row (`empty`) with a non-null `prior` in the fixture; click `{prior} PTS/G` → bye
row last (-a), twice → last (-b), thrice → prop order (-c); after -a the rest-of-season grid's row order equals
the this-week table's. Fails if the getter ignores `empty` (bye row would sort by its hidden `prior`) or the
grid keeps natural order. Red: getter `r.prior` without the `empty` guard; render the grid from `rows`.

**T10 StandingsTable.** Rows with one `managerName: ''`; default order is rank ascending; click Manager → the
blank-manager row last (-b asc, the column's default), again → still last (-a desc); click `#` → rank order
restored (-c, Standings' natural order is its `#` column). Fails if `''` sorts first ascending (not mapped to
`null`). Red: getter `row.managerName`.

## 6. Done-definition notes

- `npm test`, `npm run lint`, `npm run build` clean. No contract tests affected.
- Smoke (`.claude/launch.json` preview): /week — click PROJ ×3 and SNAP; /portfolio — Starting ten PPG/ROS ×3,
  ROS word opens its card, Bench KTC with collapsed list, Team offences PACE, Defences ahead BLENDED (both tables
  move together); /league standings — PF, Manager. Report "—" rows at the bottom both ways and slot order restored.
- `grep -rn "PROVISIONAL(" src/` output in the hand-back (no tag should be added or removed).

## Open items for Anton

- My Team's Draft picks table left unsorted (D6) — say if you want it in.
- Accepted header tint/emphasis changes (D3).

## Verification

Session 1, 2026-12-03. Implementation: `74b91ca` (parent `c7fc10f`), Session 2 on sonnet.

- **implementation-reviewer (full, opus/high)** on `git diff c7fc10f 74b91ca` — log
  `.claude/reviews/sortable-tables.implementation-reviewer.md`; §2–§4 no flags. One flag:
  - `FLAG [fidelity]`: D1's post-condition "`grep -rn "e => e.stopPropagation()" src/components` hits only
    `stopEvents.js`" is false — `teams/Teams.jsx:317–318` keeps inline `e => e.stopPropagation()` handlers
    (pre-existing). **Accepted, no change:** Teams is on this task's "Not touched" list and the diff correctly
    leaves it; the planning pre-check missed that site. The D1 grep is therefore not clean repo-wide; it is clean
    for the files this slice moved (`Portfolio.jsx`, `TwoYearRank.jsx`, `TeamOffences.jsx`).
- Fix pass: none needed. Fix-pass re-review: none needed.
- Session 2 deviations checked by Session 1:
  - `src/__tests__/twoYearBaselineViewOnly.test.js` (outside the touch list) — the `TwoYearRank.jsx` import
    allow-list gains `./stopEvents`, a direct consequence of D1's move; the guard is otherwise unchanged. Accepted.
  - `npm run build` prints a >500 kB chunk-size warning; reproduced identically on `c7fc10f` (pre-change), so
    pre-existing, not introduced here. Accepted for this slice; the done-definition's "no warnings" is unmet on
    both sides.
  - Header-text assertions route through a `headText` helper stripping the idle ` ↕`; `useTableSort` added to
    CLAUDE.md's `src/hooks/` row; `docs/nav/utils.md` `sortUtils.js` consumers rebuilt from live grep; extra test
    cases beyond §5. All accepted.
- Checks re-run by Session 1 at `74b91ca`: `npm test` 207 files / 3883 passed; `npm run lint` 0 problems;
  `npm run build` succeeds with the pre-existing warning above.
- `PROVISIONAL(` inventory: 53 tags before and after; none added or removed.
- Smoke (Session 2): /week, /portfolio, /league/standings sorted as specified; "—" rows seen sinking live only on
  This Week's PROJ — My Team and Standings null-sink covered by tests only.

Signed off by Anton 2026-12-03
