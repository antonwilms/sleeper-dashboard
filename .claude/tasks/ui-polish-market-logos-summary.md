# UI polish — Market view selector, team-logo watermark, My Team summary sentence

Review depth: light — display-only: JSX order/markup in `market/Market.jsx`, the shared `PlayerCell`'s watermark
opacity and a text-column gutter in `dp/cells.jsx`, deletion of a view-only `useMemo` and its render in
`portfolio/Portfolio.jsx`, one test helper, tests, comments and docs. No `projectedPPG`/dynasty/`factors`/scoring
input, no `playerRows` step, no snapshot capture, no TTL, no dependency, no state added or moved.
`docs/cross-repo-registry.md` cites none of `Market.jsx`, `cells.jsx`, `Portfolio.jsx`, `RankPair.jsx`,
`LineupTable.jsx`, `src/__tests__/watermarkContrast.js` (grep, 2026-11-29).

Approved by Anton 2026-11-29 — as written; plan-review (light): no blocking issues.

## Goal

Three independent polish items Anton asked for:

1. Market's FACTS and Model view buttons stay in the same place whichever view is active.
2. The team-logo watermark behind every player cell is clearly visible and never sits under text.
3. My Team's header loses the summary sentence under the title (the tiles and ladders carry those numbers).

## 0. Pre-checks done in planning (Session 1, 2026-11-29, HEAD `5b88a6a`)

Anchors from the brief (2026-11-29) re-verified against live source:

- `src/components/market/Market.jsx:516` — header row `<div className="flex items-end justify-between flex-wrap gap-3">`:
  title block (left), controls container (right) at `:557` `<div className="flex items-center gap-4">`. Inside it,
  in order: Window `<label>`/`<select aria-label="Window">` (`:558–569`, `isFactView && windows.length > 0`),
  Totals/Per game toggle (`:571–586`, `columnSet === 'stats'`), the legend block (`:587–612`, comment at `:587–588`:
  DefinitionPopover's panel is `absolute w-64` with no right anchoring, so the legend must sit left of the
  selectors), then the FACTS + Model groups (`:613–638`). FactTable at `:641`.
  Why the buttons move: when the header wraps (the right container drops to its own line, start-aligned), every
  item before the view groups pushes them right as it mounts; unwrapped, the right edge anchors them but any width
  change still re-flows the wrap decision.
- `src/components/dp/DefinitionPopover.jsx:84` — Market's legend uses the default `strategy='absolute'`
  (`absolute z-20 mt-1 w-64`, left-anchored to the trigger, opens rightwards).
- `src/components/dp/cells.jsx:60–61` — `WATERMARK_OPACITY = 0.12`, `WATERMARK_OPACITY_CLASS = 'opacity-[0.12]'`.
  `:76` outer cell `relative flex items-center gap-2.5 min-w-0 ${className}`; `:77–85` watermark `<span
  data-testid="team-watermark" … className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none
  select-none ${WATERMARK_OPACITY_CLASS}">` around `<TeamLogo size={watermarkSize} />` (default 44); `:95` text
  column `<div className="relative min-w-0 flex-1">` (last flex child, so its right edge is the cell's right edge
  — where the logo sits).
- `src/components/week/LineupTable.jsx:123` `LINEUP_WATERMARK_SIZE = 64`, passed at `:355`.
- PlayerCell consumers: `market/FactTable.jsx:76`, `portfolio/Portfolio.jsx:1282, :1457`,
  `portfolio/DefencesAhead.jsx:133, :211`, `portfolio/WeakestSlots.jsx:124`, `teams/TeamDetail.jsx:341`,
  `dp/PlayerDetailTabs.jsx:195`, `week/LineupTable.jsx:333`. All get the change (shared cell).
- `src/components/dp/frozen.js:5` `PLAYER_CELL_PHONE_CAP = 'max-w-[168px] md:max-w-none'` — the frozen player
  column on This Week, My Team (Starting ten, Bench, Defences ahead) is capped at 168px below `md`.
  `.claude/tasks/myteam-single-table.md` verification record: ~106px of scroll window beside the frozen columns in
  Starting ten at 375px. A 48–68px gutter inside a 168px cap would leave the name ~100px; below `md` this slice
  therefore hides the watermark and drops the gutter (§2.3).
- `src/components/dp/RankPair.jsx:8–12` — comment: callers over the watermark (This Week) pass tones that clear
  4.5:1 there.
- `src/__tests__/watermarkContrast.js` — `minWatermarkContrast(el)` composites white at `WATERMARK_OPACITY` over
  each of `GROUNDS` (`dp-card`, `dp-card-quiet`, `dp-row-self`). Callers: `dp/cells.test.jsx:152–153` (T4),
  `week/LineupTable.test.jsx:315, :319` (T4c), `:766` (T4b).
  Contrast at the proposed opacity (computed in planning from `src/index.css`, worst ground): at 0.3 `dp-text-4`
  2.60, `dp-text-3` 3.49, `dp-text-2` 4.44 — the existing T4/T4b/T4c **would fail**. On the plain grounds (no
  watermark composite): `dp-text-4` 7.07, `dp-muted` 5.23, `dp-text-5` 5.95, `dp-slate` 1.34. With the gutter no
  text sits over the logo, so the tests' premise becomes "text clears 4.5:1 on the ground" (§2.4).
- `src/components/portfolio/Portfolio.jsx:709–784` `summarySentence` `useMemo`; render `:1009–1016`
  (`data-testid="summary-sentence"`). `f1` (`:707`), `ordinal` (`:82`), `phaseLiveSeason`, `rosTileReady`,
  `projSeason`, `ladderBy`, `teamCount`, `inSeasonLayout` all stay used elsewhere (tiles `:1030–1125`, etc.) —
  lint must stay at 0 after the deletion; if any becomes unused, remove only that binding.
- Tests on the sentence in `src/components/portfolio/Portfolio.test.jsx`: `:426` (F2-2, `queryByTestId` absence
  line), `:824` (`11. summary sentence — carry + drag`), `:857` (`13. no verdict clause…`), `:870` (`F2-T3 …`),
  `:1026` (`T8 in season the sentence is factual…`), `:1036` (`T9 without the live file…`). Per-position ranks and
  lineup ranks keep coverage in `LeagueLadders.test.jsx` and the tile tests (`12.`, `S-L1`…`S-L4`, `T17`).
- Docs describing the sentence: `docs/ui.md:67`, `:74–76` (plus the in/out-of-season sentence prose on `:76`),
  `docs/nav/components.md:14`, `docs/navigation.md:23`, `Portfolio.jsx` header comment `:50–52`, `:60–62`.
  Docs describing the watermark: `docs/ui.md:580`, `docs/nav/components.md:30`, `cells.jsx:7`.
  Docs describing the Market controls: `docs/nav/components.md:22` (names the Window select and toggle; position
  not described — check and adjust only if a sentence says where they sit), `docs/ui.md:233`.

## 1. Market — view selector stays put

**Choice:** split the header's right side. The existing right container keeps only the always-rendered items —
legend, FACTS group, Model group — so its content and width are identical in every view. The Window select and
the Totals/Per game toggle move out of the header row into their own row between the header and `FactTable`,
right-aligned beneath the view buttons. The legend stays left of the view groups (DefinitionPopover right-edge
constraint unchanged).

Trade-off accepted: the table sits one control-row lower on fact views than on Model. The view buttons
themselves no longer move, wrapped or unwrapped. (Rejected: reserving space with invisible controls — it leaves
unusable controls in the DOM and still depends on the select's label widths.)

### 1.1 `src/components/market/Market.jsx`

- `:557` container: add `data-testid="market-view-selector"`. Remove from it the Window `<label>` block
  (`:558–569`) and the stats toggle block (`:571–586`). Its children are then exactly: the legend block, the
  FACTS group, the Model group (3 children). Keep the `:587–588` comment, reworded to: the legend sits left of the
  view selector because DefinitionPopover's panel is `absolute w-64` with no right anchoring.
- Directly after the header row's closing `</div>` (currently `:639`) and before `<FactTable`, render:

  ```jsx
  {isFactView && (windows.length > 0 || columnSet === 'stats') && (
    <div data-testid="market-view-controls" className="flex items-center justify-end flex-wrap gap-4">
      {/* the Window <label> block, moved verbatim (same condition) */}
      {/* the stats toggle block, moved verbatim (same condition) */}
    </div>
  )}
  ```
  Each moved block keeps its own condition, classes, `aria-label`/`aria-pressed`, handlers — byte-identical.
  (`columnSet === 'stats'` implies `isFactView`.) Add a one-line comment above it: the per-view controls render
  outside the header row so the view buttons never move (ui-polish-market-logos-summary.md §1).

### 1.2 Test (add to `src/components/market/Market.factViews.test.jsx`, label `VS1`)

`VS1 the view selector holds the same three children at the same index on Overview, Stats and Model; per-view
controls render outside it`:
- Render with the file's existing helper. For each view in `['Overview', 'Stats', 'Model']` (switch with
  `fireEvent.click(within(getByTestId('market-view-selector')).getByRole('button', { name }))`):
  - `sel = getByTestId('market-view-selector')`; `sel.children.length === 3`;
    `sel.children[0]` contains `market-legend`; `sel.children[1]` contains the `Overview` button;
    `sel.children[2]` contains the `Model` button;
  - `within(sel).queryByRole('combobox', { name: 'Window' })` is null and
    `within(sel).queryByRole('button', { name: 'Per game' })` is null;
  - `[...sel.parentElement.children].indexOf(sel)` equals the value recorded on Overview.
- Overview: the Window combobox is inside `market-view-controls`. Stats: the `Per game` button is inside it.
  Model: `queryByTestId('market-view-controls')` is null.
- Asserts the view buttons' container never contains a conditional control; **fails if** the Window select (or
  the toggle) renders inside/before the view groups again.
- Red step: move the Window `<label>` block back into `market-view-selector` as its first child → `children.length`
  is 4 on Overview → red. Revert.

Existing Window/Per-game tests (`pickWindow`, `pill('Per game')`, test 6 etc.) query by role on `screen` and must
pass unchanged; if one breaks, stop and report.

## 2. Team-logo watermark — more visible, never under text

### 2.1 Opacity — `src/components/dp/cells.jsx:60–61`

`WATERMARK_OPACITY = 0.3`, `WATERMARK_OPACITY_CLASS = 'opacity-[0.3]'` (keep the "literal — Tailwind must see
it" comment). 0.3 sits mid-range of the brief's 0.25–0.35; Anton judges in the app, and the value is a one-line
change if he wants it lighter or darker.

### 2.2 Gutter — `src/components/dp/cells.jsx`

- Export `export const WATERMARK_INSET = 4 // px — right-1` beside the opacity constants.
- The text column `:95` becomes:
  ```jsx
  <div
    data-testid="player-cell-text"
    className={`relative min-w-0 flex-1${hasWatermark ? ' md:pr-(--wm-gutter)' : ''}`}
    style={hasWatermark ? { '--wm-gutter': `${watermarkSize + WATERMARK_INSET}px` } : undefined}
  >
  ```
  where `const hasWatermark = teamLogoUrl(row.nfl_team) != null` (computed once, also used for the watermark's
  existing condition at `:77`). `md:pr-(--wm-gutter)` is Tailwind v4's CSS-variable shorthand (`package.json`
  `tailwindcss ^4.3.0`); the class must stay a whole literal string. The gutter is the logo width plus its right
  inset, so the logo (`absolute right-1`) sits entirely inside the text column's right padding; name, marker,
  depth label, sub-line and footer (all inside the text column's content box — the start/sit line's
  `w-0 min-w-full` fills the content box, not the padding) can't reach it.
- No gutter without a watermark (FA / null / era code): those cells keep today's width.

### 2.3 Phone — hide below `md`

Watermark `<span>` class gains `hidden md:block`. Below `md` there is no logo and no gutter (the gutter class is
`md:`-only), so the 168px frozen cap and the ~106px Starting ten scroll window are unchanged; the team stays named
by the abbr on the sub-line (`player-cell-team`, never phone-hidden — T3). Applies to every consumer (one rule,
shared cell). From `md` up the player column grows by the gutter (48px default, 68px on This Week) — accepted.

### 2.4 Contrast helper and tests — text no longer sits over the logo

- `src/__tests__/watermarkContrast.js`: rename the export `minWatermarkContrast` → `minGroundContrast`; it returns
  the minimum contrast of the element's `text-dp-*` token over the three `GROUNDS` with **no** watermark
  composite. Delete `withWatermark` and the `WATERMARK_OPACITY` import; rewrite the header comment: the gutter
  (cells.test `WG1` below) guarantees no text over the logo, so text is checked against the plain grounds. Keep
  the file name (callers' import paths unchanged) — note the name is historical in the header.
- `dp/cells.test.jsx` T4 → title `T4 name and sub-line text keep >= 4.5:1 on every ground; opacity pinned`; use
  `minGroundContrast`; keep both opacity-class assertions (they now pin 0.3). Red step: change the sub-line's
  `text-dp-text-4` (`cells.jsx:100`) to `text-dp-slate` (1.34:1) → red. Revert.
- `week/LineupTable.test.jsx` T4c (`:308`) and T4b (`:758`): swap to `minGroundContrast`, retitle "over the
  watermark" → "on the ground". Red step: T4b — change `backup-flag`'s `text-dp-text-4` (`LineupTable.jsx:346`) to
  `text-dp-slate` → red; T4c — change `ppgClassName="text-dp-text-4"` to `"text-dp-slate"` at the RankLines `RankPair` call
  (`LineupTable.jsx:135`) → red. Revert each.

### 2.5 New tests in `src/components/dp/cells.test.jsx`

`WG1 the text column reserves a right gutter at least as wide as the watermark logo plus its inset, from md up`:
- For `watermarkSize` in `[undefined (default 44), 64]`: render `<PlayerCell row={row()} watermarkSize={…} />`;
  `logoW = Number(within(getByTestId('team-watermark')).getByTestId('team-logo').getAttribute('width'))`;
  `text = getByTestId('player-cell-text')`; `parseFloat(text.style.getPropertyValue('--wm-gutter')) >= logoW +
  WATERMARK_INSET`; `text.className.split(/\s+/)` contains `md:pr-(--wm-gutter)`; the name line, sub-line and a
  `footer` node are descendants of `text`.
- Asserts text can't overlap the logo; **fails if** the gutter class or the `--wm-gutter` value is removed or
  shrunk below the logo width.
- Red step: drop `md:pr-(--wm-gutter)` from the class → red; separately set `--wm-gutter` to
  `${watermarkSize - 10}px` → red. Revert both.

`WG2 no watermark, no gutter; the watermark is hidden below md`:
- `row({ nfl_team: 'FA' })`: `player-cell-text` has no `md:pr-(--wm-gutter)` token and no `--wm-gutter` style.
- `row()` (KC): `team-watermark` class tokens include `hidden` and `md:block`.
- **Fails if** the watermark shows on phone (squeezing the 168px frozen cap) or an FA cell grows a gutter.
- Red step: remove `hidden` from the watermark class → red. Revert.

Existing tests that must stay green unchanged: cells T2, T2b, T3, T5, T6; LineupTable `W-fix F2` (`:723`, asserts
the text column — `player-cell-name`'s parent — has `min-w-0`/`flex-1` and no `max-w-`/`w-[` token; the new
`md:pr-(--wm-gutter)` token matches neither), M3 W2 (`:961`), T6 (`:1009`); `PortfolioWeeklyStrip.test.jsx` M3
D3. If any breaks, stop and report.

### 2.6 Comments and docs

- `cells.jsx:7` header: "a team-logo watermark in a reserved right gutter (hidden below md)".
- `RankPair.jsx:8–12`: rewrite the watermark sentence — the watermark sits in its own gutter, so no text renders
  over it; This Week's callers still pass tones that clear 4.5:1 on the card ground and `ppgClassName` must not be
  dimmer than the host text. Do not change any tone.
- `docs/ui.md:580`: "a team-logo watermark at 0.3 opacity in a right gutter the text column reserves
  (`md:pr-(--wm-gutter)`, logo width + 4px), hidden below `md`"; replace "keeps 4.5:1 under the watermark" with
  "keeps 4.5:1 on the card grounds; no text renders over the logo".
- `docs/nav/components.md:30`: `0.12-opacity watermark behind the cell` → `0.3-opacity watermark in a reserved
  right gutter, hidden below md`; add `WATERMARK_INSET` to the exports list.

## 3. My Team — remove the summary sentence

### 3.1 `src/components/portfolio/Portfolio.jsx`

- Delete the `summarySentence` `useMemo` (`:709–784`, including its in-block comments) and the render
  (`:1009–1016`). Leave the meta line `<p>` as the last child of the title block.
- Header comment: `:51` "header (title, meta line, summary sentence, three lineup tiles)" → "header (title, meta
  line, three lineup tiles)"; `:60–62` drop the two "header sentence" clauses, keeping the rest of each sentence
  (offences/live-season reads; out of season SHARE/SNAP read the games-played share).
- Delete any binding that becomes unused (lint decides; expected none — §0).

### 3.2 Tests — `src/components/portfolio/Portfolio.test.jsx`

- Delete tests `11.` (`:824`), `13.` (`:857`), `F2-T3` (`:870`), `T8` (`:1026`), `T9` (`:1036`) — they assert the
  sentence's text only. Delete F2-2's `summary-sentence` absence line (`:426`); keep the rest of F2-2.
- Add `SS1 the header renders no summary sentence, in or out of season` beside test `12.`: out of season
  (`buildFixtureS()`, same props as test `12.`) and in season (`renderS()`): `queryByTestId('summary-sentence')`
  is null, and the title block (`getByRole('heading', { name: 'My Team' })`'s block, i.e. the `flex-1 min-w-0`
  ancestor) text does not contain `Your starting ten` or `Our projection`. **Fails if** the sentence is rendered
  again. Red step: temporarily restore a `<p data-testid="summary-sentence">Your starting ten scored 1.0</p>`
  under the meta line → red. Revert.

### 3.3 Docs

- `docs/ui.md:67` drop "summary sentence, "; `:74–76` delete the summary-sentence sentences (from "A summary
  sentence" through "there is no carry or weak-spot verdict."), keeping the tile prose that follows ("Three tiles
  sit beside the header…").
- `docs/nav/components.md:14` and `docs/navigation.md:23`: drop "summary sentence" from the header list.

## Touch list

- `src/components/market/Market.jsx`, `src/components/market/Market.factViews.test.jsx`
- `src/components/dp/cells.jsx`, `src/components/dp/cells.test.jsx`, `src/components/dp/RankPair.jsx` (comment)
- `src/__tests__/watermarkContrast.js`, `src/components/week/LineupTable.test.jsx` (helper rename + titles only)
- `src/components/portfolio/Portfolio.jsx`, `src/components/portfolio/Portfolio.test.jsx`
- `docs/ui.md`, `docs/nav/components.md`, `docs/navigation.md`

Not touched: `LineupTable.jsx` (except temporary red-step edits), `frozen.js`, `DefinitionPopover.jsx`,
`FactTable.jsx`, any other PlayerCell consumer. Copies created: none. `PROVISIONAL(` inventory: expected
unchanged — paste `grep -rn "PROVISIONAL(" src/ | wc -l` before and after. CLAUDE.md: no change (no module
added/renamed; size test unaffected).

## Done-definition notes

- Full done-definition (`../CLAUDE.md`, repo `CLAUDE.md`). `npm run build`: also confirm the built CSS contains
  the gutter rule — `grep -o "wm-gutter[^}]*" dist/assets/*.css` shows a `padding-right: var(--wm-gutter)` inside
  the `md` media query. If it does not, stop and report (do not swap in inline padding).
- Smoke (visual — start from `.claude/launch.json`, stop when done): at desktop width, Market — click Overview →
  Stats → Usage → Efficiency → Model and confirm the view buttons' screen position is identical (read
  `getBoundingClientRect()` of `market-view-selector` in each via `javascript_tool`; report the five x/y pairs);
  the Window select and Totals/Per game toggle sit below the selector. This Week, My Team (Starting ten, Bench,
  Defences ahead if in season) and Market: logo visible, no name/marker/depth/sub-line/rank-line/start-sit text
  over it (screenshot each). At 375px (`resize_window` mobile, reset after): no watermark, no page sideways scroll,
  Starting ten scroll window not narrower than before (~106px). My Team: no sentence under the title, in the
  current phase.
- Hand-back per the workflow convention.

## What Anton will check

- Market: switching views, the FACTS and Model buttons don't move; Window and Totals/Per game sit just below.
- Logos clearly visible on This Week, My Team and Market, never under text; on a phone they are hidden (the team
  abbreviation still shows).
- My Team: no sentence under the title.

## Fix pass 1

Trigger: Session 2's smoke (`18eb5d1`) — `market-view-selector` still moves: the header row
(`Market.jsx:517`, `flex items-end justify-between flex-wrap gap-3`) wraps on views whose caption is longer
(Model at every width; Usage at 1280px), dropping the selector to its own start-aligned line; with `items-end`
its y also follows the title block's height. Also measured: at 375px Market scrolls sideways (document 479px)
because the selector's three children (463px) cannot wrap. implementation-reviewer (light) on
`7ebdf15..18eb5d1`: no flags. Plan gap, not an implementation fault.

**Choice:** the selector never shares a wrap decision with the caption. From `md` up the header row does not wrap:
the title block takes the remaining width and its caption wraps inside it; the selector is fixed-width and
top-aligned, so its x (right edge) and y (row top) are the same on every view. Below `md` the selector is the
first row (above the title) and its own groups may wrap, so it is stable and the page does not scroll sideways.

### Changes — `src/components/market/Market.jsx` only

1. Header row `:517`: `flex items-end justify-between flex-wrap gap-3` →
   `flex flex-wrap md:flex-nowrap items-start justify-between gap-3`.
2. Title block `:518` (the bare `<div>` directly inside the header row, holding eyebrow/h1/meta/caption):
   add `data-testid="market-title-block"` and `className="flex-1 min-w-0"`. Change nothing inside it.
3. Selector `:557`: `flex items-center gap-4` → `order-first md:order-none shrink-0 flex flex-wrap items-center gap-4`.
   Keep its three children and the legend comment unchanged.
4. Add one comment line above the header row: the row does not wrap from md and the selector is top-aligned and
   fixed-width, so caption length never moves the view buttons (Fix pass 1).

Leave alone: `market-view-controls` row, the moved Window/toggle blocks, FactTable, every other file.

### Test — extend `VS1` in `src/components/market/Market.factViews.test.jsx` (or add `VS2` beside it)

`VS2 the header row cannot wrap from md, the selector is top-aligned, fixed-width and first below md`:
header row = `getByTestId('market-view-selector').parentElement`; its class tokens include `md:flex-nowrap` and
`items-start` and do not include `items-end`; `market-title-block` tokens include `flex-1` and `min-w-0`; selector
tokens include `shrink-0`, `order-first`, `md:order-none`, `flex-wrap`. **Fails if** the header may wrap at desktop
width again (the measured Model/Usage jump) or the selector can be squeezed/re-aligned. jsdom has no layout, so
positions are proven in the smoke, not here. Red step: remove `md:flex-nowrap` → red; separately change
`items-start` back to `items-end` → red. Revert both.

### Checks

Done-definition as before. Smoke: re-run the `market-view-selector` `getBoundingClientRect()` table for all five
views at 1920, 1440, 1280, 1024 and 900px — x and y must match across views at each width within the ~1.5px
bold-button drift; then at 375px: selector stable across the five views, `document.documentElement.scrollWidth`
≤ 375, screenshot. Report the table. If a width still moves, stop and report — do not redesign.

### Fix pass 1 — amendment A (Session 1, after fix-applier stopped on the 375px check)

fix-applier measured desktop stable (900–1920px: y 89 on all views, right edge identical, x drift ≤1.4px bold
text) but 375px still scrolls sideways (`scrollWidth` 478): `shrink-0` holds the selector at its 463px
max-content width, so `flex-wrap` never triggers. Amendment: change 3 also adds `max-w-full`
(`order-first md:order-none shrink-0 max-w-full flex flex-wrap items-center gap-4`), so below `md` the
selector caps at the row width and its groups wrap (measured live: 328px wide, `scrollWidth` = `clientWidth`).
VS2 also asserts `max-w-full`; red step: remove `max-w-full` → red, revert. Re-run only the 375px smoke row
(selector stable across five views, `scrollWidth` ≤ viewport `clientWidth`), then commit as specified.

## Verification

- Session 2 (sonnet) implemented at `18eb5d1`; implementation-reviewer (light) on `7ebdf15..18eb5d1`: no flags.
  Session 2's smoke found §1 unmet (header wrap on Model; Usage at 1280px) — a plan gap.
- Fix pass 1 + amendment A applied by fix-applier at `8d45ef0`; fix-pass re-review (light) on `18eb5d1..8d45ef0`:
  no flags.
- Red steps seen failing and reverted: VS1, VS2 (×3), T4, T4b, T4c, WG1 (×2), WG2, SS1. Tests 11., 13., F2-T3,
  T8, T9 and F2-2's sentence line deleted per §3.2.
- Session 1 re-ran at `8d45ef0`: `npm test` 203 files / 3841 tests green; `npm run lint` 0 problems;
  `npm run build` succeeds with the pre-existing >500 kB chunk warning.
- Smoke: `market-view-selector` y and right edge identical across all five views at 900–1920px (x drift ≤1.4px,
  bold active label); 375px selector identical across views, `scrollWidth` = `clientWidth` (360). Watermark 0.3,
  0 text overlaps on Market / This Week / My Team at 1024px; hidden at 375px; Starting ten scroll window 105.6px.
  No summary sentence on My Team. Team detail and the pop-up compare not looked at.
- Smoke deviation: fix-applier drove headless Chrome against an already-running dev server (no preview tool).
- `PROVISIONAL(` inventory 53 → 53. Cross-repo index untouched; data-repo backlog: nothing added.

Final outcome: clean.

Signed off by Anton 2026-11-29
