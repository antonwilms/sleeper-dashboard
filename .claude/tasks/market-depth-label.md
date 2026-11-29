# Market — depth label (WR2) in the player column, every view

Review depth: light — display-only: one optional slot on the shared `PlayerCell`, one new prop on
`market/FactTable.jsx`, one callback in `market/Market.jsx`, and a string constant moved into
`utils/depthLabel.js`. No `projectedPPG`/dynasty/`factors`/scoring input, no `playerRows` step (the label is
read from `playerMap` at render, not added to rows), no snapshot capture, no TTL, no dependency, no state moved
or added (a `useCallback`, not state). `docs/cross-repo-registry.md` cites none of `FactTable.jsx`,
`Market.jsx`, `LineupTable.jsx`, `depthLabel.js`, `dp/cells.jsx` (grep, 2026-11-29).

Approved by Anton 2026-11-29 — as written, after plan-review note 1 (new tests labelled DL1–DL4; `cells.test.jsx` already uses T1–T9).

## Goal

Show This Week's depth label (fantasy position + Sleeper depth order, e.g. `WR2`) in Market's player column in
every view (Overview / Stats / Usage / Efficiency / Model) and on every position pill, so backups and
handcuffs stand out while screening. Nothing renders for a player without a depth entry.

## 0. Pre-checks done in planning (Session 1, 2026-11-29, HEAD `d7c23d7`)

Anchors from the brief (2026-11-28) re-verified:

- `src/components/market/FactTable.jsx:75` — the player `<td>` renders
  `<PlayerCell row={row} marker={playerMarker?.(row)} />`. FactTable serves all five views (header comment
  `:1-4`); it builds no data — "Window stats, ranks and cell renderers arrive as props".
- `src/components/market/Market.jsx:646` — `playerMarker={isModel ? modelPlayerMarker : undefined}`;
  `modelPlayerMarker` (`:222`) renders `AgeCautionMarker` (`dp/TwoYearRank.jsx:31`, an `aria-label`led span)
  on the **name line** (`marker` slot, `dp/cells.jsx:97`). The depth label goes on the **sub-line** — no
  collision.
- `src/utils/depthLabel.js:5` — `depthLabel(position, depthChartPosition, depthChartOrder)`; `null` unless all
  three are present (order `0` is a value).
- `src/components/week/LineupTable.jsx:125` — `DEPTH_LABEL_TITLE` (the tooltip) is defined and exported here;
  its only other importer is `LineupTable.test.jsx:8` (used at `:988`).
- `src/components/week/LineupTable.jsx:326` — `const depth = depthLabel(r.position, r.depth?.position, r.depth?.order)`;
  `:356` renders it through PlayerCell's `sub` slot:
  `sub={depth != null ? <span data-testid="depth-label" title={DEPTH_LABEL_TITLE}>{depth}</span> : null}`,
  so This Week's sub-line reads `KC · WR2` (pinned by `LineupTable.test.jsx` T5a, `:983-991`).
- **The depth fields do NOT reach Market's rows.** `playerRows` rows are built at `App.jsx:532-549` with
  `player_id, full_name, position, nfl_team, age, years_exp, …` — no `depth_chart_*`. Model rows (`Market.jsx:459`)
  spread `...r` and add none either. Market already receives `playerMap` (`Market.jsx:245`) and
  `marketFilters.js:140` reads `playerMap?.[id]?.depth_chart_order` the same way. This Week takes them from
  `playerMap` (`utils/weeklyLineup.js:119-122`); Portfolio does too (`Portfolio.jsx:554-555`:
  `depthLabel(p?.position, p?.depth_chart_position, p?.depth_chart_order)`). This slice follows Portfolio's
  form exactly.
- **Why not `sub` in Market.** Passing `sub` replaces `defaultSub(row)` (`dp/cells.jsx:61-66`, the
  `age · Nyr` part, private to the file). Market must keep `DAL · 26 · 4yr`. Rebuilding it in FactTable would
  copy `defaultSub`; exporting a lowercase helper from `cells.jsx` trips `react-refresh` (`eslint.config.js:18`,
  `reactRefresh.configs.vite`). So PlayerCell gains one optional slot, `depth`, rendered between the abbr and
  the sub content — and This Week moves onto it, so the label's markup and tooltip have one render site
  (no copied definition, no equality test needed).

## 1. Changes

### 1a. `src/utils/depthLabel.js` — take the tooltip constant

Move `DEPTH_LABEL_TITLE` here, value unchanged byte for byte:

```js
// Tooltip for the depth label: fantasy position + Sleeper depth order (e.g. WR2), never the slot code
// (LWR/SWR/RWR), which would read as a formation role.
export const DEPTH_LABEL_TITLE = "Sleeper's current depth chart — can change week to week; up to a day old."
```

Extend the header comment's last sentence to name the render site: the label renders through
`dp/cells.jsx`'s `PlayerCell` `depth` slot (This Week, Market); My Team's ROLE column renders the bare string.

### 1b. `src/components/dp/cells.jsx` — `PlayerCell` gains `depth`

- Signature: add `depth = null` to the destructured props (after `footer`).
- Sub-line (`:99-102`) becomes, in order: abbr, then the depth label if non-null, then `subContent` if non-null:

```jsx
<span data-testid="player-cell-team">{abbr}</span>
{depth != null && <> · <span data-testid="depth-label" title={DEPTH_LABEL_TITLE}>{depth}</span></>}
{subContent != null && <> · {subContent}</>}
```

- Import `DEPTH_LABEL_TITLE` from `../../utils/depthLabel`.
- Header comment (`:6-9`): add `depth` to the slot list — "`depth` (the depth label, after the abbr)".
- Nothing else in PlayerCell changes; every existing caller passes no `depth` and renders identically.

### 1c. `src/components/week/LineupTable.jsx` — onto the slot

- `:356`: replace the `sub={…}` line with `depth={depth}` **and** `sub={null}` (keeps `defaultSub` suppressed, as
  today). Rendered output is unchanged: `KC · WR2`, same span, same testid, same title.
- Delete the `DEPTH_LABEL_TITLE` definition and its two-line comment (`:123-125`); it is no longer referenced in
  this file. Leave `LINEUP_WATERMARK_SIZE` and the BACKUP chip's `title={depth != null ? \`Depth chart: ${depth}\` : undefined}`
  (`:348`) untouched.
- `LineupTable.test.jsx:8`: import `DEPTH_LABEL_TITLE` from `'../../utils/depthLabel'` instead of `'./LineupTable'`.
  No assertion in T5a changes.

### 1d. `src/components/market/Market.jsx` — the label callback, every view

Beside the other render callbacks (after `displayRows`, before the JSX), add:

```js
// The This Week depth label (utils/depthLabel.js) from playerMap — rows carry no depth fields. Every view.
const playerDepth = useCallback(row => {
  const p = playerMap?.[row.player_id]
  return depthLabel(p?.position, p?.depth_chart_position, p?.depth_chart_order)
}, [playerMap])
```

Import `depthLabel` from `../../utils/depthLabel` (`useCallback` is already imported, `:1`). Pass
`playerDepth={playerDepth}` to `<FactTable>` (`:636-647`) **ungated** — not behind `isModel`/`isFactView`.

### 1e. `src/components/market/FactTable.jsx` — pass it through

- Add `playerDepth` to the destructured props (`:19`, after `playerMarker`).
- `:75`: `<PlayerCell row={row} marker={playerMarker?.(row)} depth={playerDepth?.(row) ?? null} />`.
- Header comment: add "the player cell's depth label arrives as `playerDepth`" to the props sentence (`:4`).

## 2. Docs (same change)

- `docs/nav/utils.md:8` (`depthLabel.js` row): add `DEPTH_LABEL_TITLE` (the tooltip); "Used by
  `dp/cells.jsx` (`PlayerCell`'s `depth` slot — This Week, Market) and `portfolio/Portfolio.jsx`".
- `docs/nav/components.md`: the `market/FactTable.jsx` row (`:24`) gains `playerDepth`; the `dp/cells.jsx` row
  names the `depth` slot; the `week/LineupTable.jsx` row, if it names `DEPTH_LABEL_TITLE`, points at
  `utils/depthLabel.js`.
- `docs/ui.md` Market section (`## Market`, `:192`): one sentence — the player column's sub-line carries the
  depth label (`DAL · WR1 · 26 · 4yr`) from `playerMap` in every view; absent without a depth entry.
- `grep -rn "DEPTH_LABEL_TITLE" docs src` after the move: every hit must point at `utils/depthLabel.js`.
- `docs/signal-registry.md`: no change — no signal added; `depth_chart_*` is already a display read.

## 3. Tests

**DL1 — `PlayerCell` depth slot** (`src/components/dp/cells.test.jsx`, `describe('PlayerCell (W2b-2)')`).
Render `<PlayerCell row={{ player_id: 'x', full_name: 'A B', position: 'WR', nfl_team: 'DAL', age: 26, years_exp: 4 }} depth="WR2" />`.
Asserts: `[data-testid="depth-label"]` has text `WR2` and `title === DEPTH_LABEL_TITLE` (imported from
`utils/depthLabel`); it is inside `player-cell-sub`; the sub-line text is exactly `DAL · WR2 · 26 · 4yr`. Second
render with no `depth`: no `depth-label` element, sub text `DAL · 26 · 4yr`.
*Catches:* the label replacing `defaultSub` (age/years lost), landing on the name line, wrong order, or a missing
tooltip. *Red step:* render `{depth}` in place of `{subContent}` (drop the subContent line) — the exact-text
assertion fails.

**DL2 — order-1 WR renders `WR1`, in every view** (`src/components/market/Market.test.jsx`, new
`describe('Market — depth label')`). `playerMap` override: `p1: { ...playerMap.p1, depth_chart_position: 'LWR', depth_chart_order: 1 }`.
For each `view` of `['overview', 'stats', 'usage', 'efficiency', 'model']`: set
`localStorage['market-column-set'] = view`, `renderMarket({ playerMap: pm })`, then in the `Wide Receiver One` row
assert `depth-label` text is `WR1` (not `LWR1`, not `LWR`) and its `title === DEPTH_LABEL_TITLE`; `cleanup()`.
Then once, on the `WR` pill (Overview): the label is still present.
*Catches:* Market not reading depth from `playerMap` (rows carry none), the slot code shown instead of the
position, or the label gated to some views. *Red step:* in `Market.jsx` pass
`playerDepth={isModel ? undefined : playerDepth}` — the `model` iteration fails. (Second red, also run: drop
the `playerDepth` prop entirely — every iteration fails.)

**DL3 — nothing renders when the depth fields are null** (same describe). `playerMap` override:
`p2: { ...playerMap.p2, depth_chart_position: null, depth_chart_order: null }` (p2 is RB, SF, 25, 3yr), and leave
p3 without the keys at all. Overview: neither row contains a `depth-label` element; p2's `player-cell-sub` text
is exactly `SF · 25 · 3yr` (no stray ` · `).
*Catches:* a label built from partial data (`RBnull`, `RB`, `null`), or an empty span / dangling separator.
*Red step:* in `cells.jsx` change `depth != null &&` to `depth !== undefined &&` — the null-fields row renders an
empty `depth-label` span with ` · ` and both assertions fail.

**DL4 — Model marker still renders alongside the label** (same describe). Reuse Model-view test 7's age-caution
setup (`Market.test.jsx:868`: `p1.birth_date: '1993-03-01'` plus `dynastyScore.components.ageAdjusted`) and add
p1's depth fields; `localStorage['market-column-set'] = 'model'`. In the `Wide Receiver One` row assert both: the
element with aria-label `'The score has historically rated this age group too high.'` is inside
`player-cell-name`, and `depth-label` (`WR1`) is inside `player-cell-sub`.
*Catches:* the depth label colliding with or displacing the Model view's `marker`. *Red step:* in `FactTable.jsx`
pass `marker={playerDepth?.(row) ?? playerMarker?.(row)}` — p1 has a depth label, so the age marker is displaced
by `WR1` on the name line and the aria-label assertion fails.

**Unchanged and must stay green:** `LineupTable.test.jsx` T5a (`KC · WR2`, title) — the regression guard that
This Week's output did not change when it moved onto the slot. Only its import line changes.

## 4. Touch list

| File | Change |
|---|---|
| `src/utils/depthLabel.js` | add `DEPTH_LABEL_TITLE`; header comment |
| `src/components/dp/cells.jsx` | `PlayerCell` `depth` slot; import; header comment |
| `src/components/week/LineupTable.jsx` | `depth={depth} sub={null}`; delete local `DEPTH_LABEL_TITLE` |
| `src/components/week/LineupTable.test.jsx` | import path only |
| `src/components/market/Market.jsx` | `playerDepth` callback; pass to FactTable ungated |
| `src/components/market/FactTable.jsx` | `playerDepth` prop → `PlayerCell depth`; header comment |
| `src/components/dp/cells.test.jsx` | DL1 |
| `src/components/market/Market.test.jsx` | DL2–DL4 |
| `docs/nav/utils.md`, `docs/nav/components.md`, `docs/ui.md` | §2 |

No `PROVISIONAL(` tag is added or removed (the label is real Sleeper data). No data-repo backlog line.

## 5. Smoke (Session 2) and what Anton checks

Session 2 runs the app from `.claude/launch.json`, opens `/market`, and confirms in each of the five views and on
the WR and RB pills that rostered starters/backups show `TEAM · WR2 · age · Nyr` under the name, that a player
with no depth entry shows `TEAM · age · Nyr`, that the Model view's age marker still sits after the name, and that
the frozen player column does not overflow at phone width (375px). Also open `/week` and confirm the lineup's
sub-line still reads `TEAM · WR2`. Report what was seen; a screenshot is not sign-off.

Anton checks: WR2-style labels under player names in every Market view and on every position pill; the Model
view's existing marker is unchanged.

## 6. Out of scope

- My Team's ROLE column (bare string, no tooltip) — unchanged.
- The Teams depth chart's slot codes — unchanged.
- Any filter or sort on the depth label (`startersOnly` already exists).
- Adding depth fields to `playerRows`.

## Verification

Session 1, 2026-11-29. Diff `7fa7a9d..4079edc` (one commit, `4079edc` "Market: depth label (WR2) under the player
name in every view").

- **implementation-reviewer** (light, sonnet; log `.claude/reviews/market-depth-label.implementation-reviewer.md`):
  no blocking issues, no flags. Diff touches exactly the §4 touch list; no `full` trigger; code matches §1a–§1e;
  `DEPTH_LABEL_TITLE` moved byte for byte and every docs/src hit points at `utils/depthLabel.js`; T5a assertions
  untouched (import line only); DL1–DL4 make every named assertion.
- **Fix pass:** none needed. **Fix-pass re-review:** none needed.
- **Checks re-run by Session 1 at `4079edc`:** `npm test` 203 files / 3841 tests passed; `npm run lint` 0 problems;
  `npm run build` succeeds with one Vite chunk-size warning (`Some chunks are larger than 500 kB`).
- **Build warning — accepted, pre-existing:** a clean `vite build` of `7fa7a9d` (before this slice, scratch
  worktree) emits the same warning; the diff adds no dependency, config or import boundary.
- **Red step spot-check (Session 1):** at `4079edc` in a scratch worktree, the DL2 mutation
  (`playerDepth={isModel ? undefined : playerDepth}`) turned DL2 and DL4 red; worktree discarded. Session 2 reports
  DL1–DL4 each red on its named mutation, then reverted.
- **Deviations from the task file:** none.
- **Final re-review outcome:** clean — no flags surviving.

Signed off by Anton 2026-11-29
