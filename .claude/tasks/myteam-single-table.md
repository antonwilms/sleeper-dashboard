# My Team — one table, usage colour by league-starter rank, shared week marks

Review depth: full — a league-starter ranking reused on a second surface: if My Team's in-season SHARE/SNAP
values are computed differently from the pool they are ranked against, players are coloured wrongly with no
visible error (§0.2 shows this is the case today). The slice also deletes a shared dp primitive
(`LensSwitch`, `dp/lens.js`) and adds a prop from App.jsx. No `projectedPPG`/dynasty/`factors`/scoring
input, no snapshot capture, no `playerRows` step, no TTL, no new dependency, no state moved into a child;
`docs/cross-repo-registry.md` has no entry citing `Portfolio.jsx`, `portfolioUsage.js`, `weeklyUsage.js`,
`usagePercentiles.js`, `defenceWeekly.js`, `dp/lens.js` or `dp/cells.jsx` (grep, 2026-11-28).

Approved by Anton 2026-11-28 — D-A and D-B defaults as written.

Source: Anton's brief "My Team single table" (2026-11-28), matching the This Week readability epic
(slices A `9520fdb`, B `bba4f2b`, C `9252cbc`/`fc72319`, signed off `8805e48`). App repo only. Display-only.

Session 2 runs on **sonnet**, effort **high** (the usage-source switch is the correctness risk). The change
is visual: Session 2 runs the app from `.claude/launch.json` (`sleeper-dashboard`) through the preview tool,
not a backgrounded `npm run dev`, and stops it when done.

**Copied definitions created by this slice: two.**
1. `usageShareKind(position)` (§2.1) restates `buildWeeklyUsageTrend`'s `shareKind` rule
   (`src/utils/weeklyUsage.js:247`: WR/TE → `'target'`, RB → `'rush'`, else `null`). That function is not
   edited (no refactor of a working utility). Equality test **U3**.
2. `playedWeeklyMapsFromResult` (§2.1) restates `useWeeklyDecision`'s weekly-map shape and played-week cut
   (`src/hooks/useWeeklyDecision.js:169` `{ week, rows, teamAggregates: buildTeamAggregates(rows) }`, and
   `:215–218` `week < currentWeek`). The hook is not edited. Equality test **U4** (runs the hook and the new
   path on one fixture and compares the values and percentiles end to end; names the hook as the original).

Everything else is imported: `buildSeasonUsage` (`weeklyUsage.js:230`), `buildUsagePool`/`usagePercentiles`,
`scaleCss`/`scaleInk`, `dp/WeekSlot.jsx`.

---

## 0. Pre-checks done in planning (Session 1, 2026-11-28, HEAD `8805e48`)

### 0.1 Anchors re-verified against live source

All brief anchors hold: `PORTFOLIO_LENSES` `Portfolio.jsx:70` (comment :66–69); `lens` state :834; `LensSwitch`
renders :1148 (inside the `ml-auto` div :1147–1149) and :1378 (inside `<div className="ml-auto">` :1377–1379);
`lensHidden(...)` calls :1160–1168 (legend), :1189–1221 and :1234–1286 (Starting ten), :1399–1466 (Bench);
`GamesStripCell` :181 with `WEEK_CELL_CLASS` :174–179; `UsageStackCell` :239; in-season legend marks
:1160–1162; out-of-season legend squares :1166–1168; `LensSwitch` `dp/cells.jsx:47` (header comment :43–46);
`lensHidden` `dp/lens.js:4`; pool built `useWeeklyDecision.js:271–278`; `UsageCell` `LineupTable.jsx:79–100`;
`portfolioUsage.js:43` SHARE semantics.

Consumers (grep of `src/` and `docs/` for `LensSwitch|lensHidden|PORTFOLIO_LENSES`): `Portfolio.jsx` (only
code consumer), `dp/cells.jsx` (definition), `dp/lens.js` + `dp/lens.test.js`, `docs/nav/components.md` rows
`portfolio/Portfolio.jsx`, `dp/cells.jsx`, `dp/lens.js`. `dp/cells.test.jsx` has **no** LensSwitch test.
Lens tests in `Portfolio.test.jsx`: the `describe('Starting ten / Bench column views')` block :1530, tests
"defaults to Scoring…" :1548 and "one switch drives both tables…" :1556 (the third test in the block, T16
:1566, is not a lens test and stays).

### 0.2 The open question — the two usage numbers compared on real data

My Team's in-season SHARE/SNAP (`buildInSeasonUsage` → Market's `buildWindowStats`, `live` window over the
data store's `season-totals/2026.json`) and This Week's (`buildSeasonUsage` over Sleeper's weekly stat rows,
played weeks 1..currentWeek−1) were computed for Anton's roster (High Horses, roster 2) with the repo's own
functions (`vite-node`, data repo `nfl/season-totals/2026.json` at `9007b07`, Sleeper weekly rows weeks 1–11
and league matchups fetched 2026-11-28, currentWeek 12). Selected rows:

| Player | SHARE My Team | SHARE This Week | pctl if My Team value ranked | pctl This Week | SNAP My Team | SNAP This Week |
|---|---|---|---|---|---|---|
| Josh Downs WR | 19.8% | 17.7% | 66 | 55 | 66.8% | 69.5% |
| Rashee Rice WR | 18.2% | 16.0% | 60 | 47 | 58.5% | 57.2% |
| Drake London WR | 28.0% | 26.8% | 94 | 89 | 88.9% | 88.9% |
| Alvin Kamara RB | 21.6% | 22.4% | 17 | 21 | 32.7% | 32.7% |
| Dak Prescott QB | — | — | — | — | — | 100% |

Causes (read from source):
- **Target share — different formula.** Market: player targets ÷ Σ his team's players' targets that week
  (`marketWeekly.js` `FIELD_KEYS.recTgt`). This Week: targets ÷ team pass attempts (`TEAM_*` `pass_att`,
  `weeklyUsage.js` `computeUsageShares`). Team targets < pass attempts, so My Team's WR/TE share runs
  ~0.5–2.5 points high, enough to move a colour 5–13 percentile points.
- **Carry share — different denominator.** Σ team players' `rush_att` vs `TEAM_*` `rush_att`: ±1 point.
- **Snap — same formula, different window.** Season totals include a game already played in the
  in-progress week (Thanksgiving week 12: Downs, Rice, LaPorta show one more game than This Week);
  This Week counts weeks < currentWeek only.
- **QB.** My Team gates SNAP to RB/WR/TE (`portfolioUsage.js:46`); This Week shows a QB's snap share.

**Resolution (clean):** My Team cannot colour its current values against the pool. It can show This Week's
own values instead without a new data path: App already passes `liveWeeklyRows` — the live entry of
`defenceWeeklyByYear`, Sleeper weekly rows from `getWeeklyStatRows` (the same `stat-rows/<s>/<w>` cache
`/week` reads, `defenceWeekly.js:3–5`) for weeks 1..`nflState.week − 1` (`opponentStrength.js:58`), filtered
to `TEAM_*` and QB/RB/WR/TE rows — exactly the rows `buildSeasonUsage` and `leagueStarterIds` read. The only
missing input is `starterWeeks` (`leagueData.starterWeeks`, already passed to WeekView at `App.jsx:1584`).
So the in-season main value becomes This Week's number for the same player, coloured by This Week's pool.
CR-34 is unaffected (its app side, `marketWeekly.js` `WEEKLY_KEYS`, is untouched and Market still reads it;
My Team's prior and out-of-season lines still use that path).

### 0.3 Decisions for Anton at approval (defaults below are what this file specifies)

- **D-A — the grey 2025 line under in-season SHARE. Default: remove it; keep SNAP's.** Once the main value
  is This Week's (targets ÷ team pass attempts), the grey line would still be Market's (targets ÷ team
  targets): two definitions stacked in one cell, so a player would look like he lost 1–2 points of share
  that he did not lose. This Week shows no prior line under RUSH/TARGET for the same reason
  (`weeklyUsage.js:137–145`). SNAP's grey line keeps (same formula on both: season `off_snp ÷ tm_off_snp`).
  *Alternative B:* keep a grey SHARE line on This Week's basis by also passing App's prior-season weekly
  rows (`defenceWeeklyByYear[dataSeason]`, already loaded) — one more prop, but then out-of-season SHARE
  (still Market's basis) would no longer equal the in-season grey line (test F1-T2's premise). Not planned.
- **D-B — a quarterback's in-season SNAP. Default: show it (This Week's value, coloured against the QB
  pool).** Today it reads `—`. Showing it is what makes "same numbers as This Week" true for every row.
  QB SHARE stays `—` (My Team defines SHARE only for RB/WR/TE). Out of season QB SNAP stays `—`.

### 0.4 Displayed values that change (in-season layout only unless stated)

1. WR/TE SHARE main: targets ÷ team pass attempts over played weeks (was targets ÷ team targets) — usually
   0.5–2.5 points lower (table above).
2. RB SHARE main: carries ÷ team rush attempts (was ÷ Σ team players' carries) — within ~±1 point.
3. SNAP main: Sleeper weekly, weeks before the current week (was season totals, which can include a game
   played in the current week).
4. QB SNAP main: a value (was `—`) — D-B.
5. SHARE grey 2025 line: gone (D-A). SNAP grey line unchanged.
6. Main SHARE/SNAP read `—` until App's live weekly load is `complete` for the live season (was: shown from
   the live season-totals file). Both are loaded on App start; the gap is a load-order window.
7. The in-season legend's "Mid-season team changes are not split for …" caption goes (no in-season cell
   credits a week to the season team any more: the weekly path uses each week's own row team).
8. Out of season: games strip marks change (§3); legend copy changes (§3.3). Values unchanged.
9. Both tables show every column at once; the Scoring/Usage/Market switch is gone (§1).

**Accepted divergence (plan-review flag 4, recorded, not fixed).** App's live weekly load is `complete` even
when some weeks failed (`defenceWeekly.js:41`), and `/week` fetches the same weeks independently. If one week
fails on one side only, the two tabs' SHARE/SNAP and colour differ with no caption on these cells. Both read
the same `stat-rows/<s>/<w>` cache, so this is rare; Session 2 adds nothing for it.

---

## 1. One table, no column switch

### 1.1 `src/components/portfolio/Portfolio.jsx`
- Imports: `import { PlayerCell, ClickableRow, DeltaCell, PageEyebrow } from '../dp/cells'` (drop
  `LensSwitch`); delete `import { lensHidden } from '../dp/lens'`.
- Delete the comment :66–69 and `PORTFOLIO_LENSES` :70–74. Delete `const [lens, setLens] = useState('scoring')` :834.
- Starting ten header: delete the whole `<div className="ml-auto flex flex-wrap items-center gap-3.5">…</div>`
  :1147–1149. Bench header: delete `<div className="ml-auto">…</div>` :1377–1379 and add `ml-auto` to the
  `bench-toggle` button's className (`'ml-auto text-[11.5px] text-dp-up-text'`) so it stays right-aligned.
- Delete the comment :1157 ("The games-strip key explains a Usage-view column…").
- Remove **every** `${lensHidden(…, lens)}` interpolation (legend spans, `<th>`s, `<td>`s in the empty-slot
  row, filled Starting-ten rows and Bench rows). Where it was the only interpolation in a template literal
  (e.g. ``className={`flex items-center gap-1.5 ${lensHidden('usage', lens)}`}``), collapse to a plain
  string with no trailing space. After the edit `grep -n "lens" src/components/portfolio/Portfolio.jsx` must
  return nothing.
- Column order is unchanged (scoring → usage → market, existing `DIVIDER`s); frozen slot/player columns
  unchanged; Bench empty-row `colSpan` (14 / 13) is already the full count — unchanged.
- Header comment (:47–63): append one sentence: "Starting ten and Bench show every column at once — no
  column views (myteam-single-table.md)."

### 1.2 Delete the dead primitive
- `src/components/dp/lens.js` and `src/components/dp/lens.test.js`: delete.
- `src/components/dp/cells.jsx`: delete `LensSwitch` (:43–66 including its comment block). Re-grep first:
  `grep -rn "LensSwitch\|lensHidden" src` must show only the lines being removed; if any other consumer
  appears, stop and report.

### 1.3 Phone width / frozen columns
No code change planned. The table was always fully mounted (inactive groups were `hidden`), so only its
rendered width grows; `FrozenScroll` (`overflow-x-auto`) already scrolls it, `FROZEN_FIRST`/`FROZEN_SECOND`
stay sticky, `PLAYER_CELL_PHONE_CAP` (`max-w-[168px] md:max-w-none`) still caps the player cell. Session 2
checks it in the smoke (§7) at 375 px and desktop; if the page itself scrolls sideways or the frozen columns
detach, stop and report rather than restyling.

---

## 2. In-season SHARE / SNAP from This Week's usage, coloured by league-starter rank

### 2.1 Pure helpers

**`src/utils/weeklyUsage.js`** — append (after `buildWeeklyUsageTrend`):

```js
// myteam-single-table.md §2.1 — a weekly-rows loader result (`loadDefenceWeeklyRows`: { year, weeks:
// [{ week, rows }], complete }) → the played-weeks maps buildSeasonUsage reads: [{ week, rows,
// teamAggregates }] for weeks < currentWeek, by week. null unless `complete` and `year === season`.
// Restates useWeeklyDecision.js's map shape (:169) and played-week cut (:215–218) — equality test U4.
export function playedWeeklyMapsFromResult(weeklyResult, season, currentWeek) {
  if (weeklyResult?.complete !== true || weeklyResult.year !== season || !Number.isFinite(currentWeek)) return null
  return (weeklyResult.weeks ?? [])
    .filter(wk => wk.week < currentWeek)
    .map(wk => ({ week: wk.week, rows: wk.rows, teamAggregates: buildTeamAggregates(wk.rows) }))
    .sort((a, b) => a.week - b.week)
}
```

**`src/utils/portfolioUsage.js`** — add imports `buildSeasonUsage` (`./weeklyUsage`) and `buildUsagePool`,
`usagePercentiles` (`./usagePercentiles`); update the header's "Imports … only" sentence to list them and
add: "In season the SHARE/SNAP main value is This Week's (buildLiveWeeklyUsage), not Market's." Append:

```js
// My Team's SHARE kind: WR/TE target share, RB carry ('rush') share, else none. Restates
// weeklyUsage.js buildWeeklyUsageTrend's shareKind rule — equality test U3.
export function usageShareKind(position) {
  return position === 'WR' || position === 'TE' ? 'target' : position === 'RB' ? 'rush' : null
}

/**
 * In-season SHARE/SNAP main values — /week's own per-player usage and league-starter percentiles.
 * @param {{ ids: Iterable<string>, playedWeeklyMaps: Array|null, starterWeeks: Array, playerMap: object|null }} args
 * @returns {Map<string, { share: number|null, snap: number|null, sharePct: number|null, snapPct: number|null, playedWeeks: number }>}
 *   empty Map when playedWeeklyMaps is null.
 */
export function buildLiveWeeklyUsage({ ids, playedWeeklyMaps, starterWeeks, playerMap }) {
  const out = new Map()
  if (playedWeeklyMaps == null) return out
  const pool = buildUsagePool({ starterWeeks, playedWeeklyMaps, playerMap })
  for (const id of ids) {
    const position = playerMap?.[id]?.position ?? null
    const { usage, playedWeeks } = buildSeasonUsage(playedWeeklyMaps, id, position)
    const pct = usagePercentiles(pool, position, usage, playedWeeks)
    const kind = usageShareKind(position)
    out.set(id, {
      share: kind ? (usage[kind] ?? null) : null,
      snap: ['QB', 'RB', 'WR', 'TE'].includes(position) ? (usage.snap ?? null) : null,
      sharePct: kind ? (pct[kind] ?? null) : null,
      snapPct: ['QB', 'RB', 'WR', 'TE'].includes(position) ? (pct.snap ?? null) : null,
      playedWeeks,
    })
  }
  return out
}
```

(`buildSeasonUsage`'s position gating already nulls `rush` for WR/TE and `target` for QB; the explicit
`kind`/position checks keep SHARE undefined for QB and SNAP undefined for K/DEF, matching what My Team
renders today.)

### 2.2 `src/App.jsx` — one prop
On the `/portfolio` `<Portfolio …>` element (after `liveWeeklyRows=` :1614) add
`starterWeeks={leagueData.starterWeeks ?? []}` — the same expression WeekView receives at :1584. Nothing
else in App changes.

### 2.3 `Portfolio.jsx` wiring
- Props: add `starterWeeks = []` after `liveWeeklyRows = null`.
- Imports: `buildLiveWeeklyUsage` from `../../utils/portfolioUsage` (beside `buildInSeasonUsage`);
  `playedWeeklyMapsFromResult` from `../../utils/weeklyUsage`; `scaleCss`, `scaleInk` from
  `../../utils/percentileColour`; `USAGE_POOL_MIN_PLAYERS`, `USAGE_POOL_MIN_WEEKS` from
  `../../utils/usagePercentiles` (legend copy).
- After the `inSeasonUsage` memo (:457–462) add:

```js
  // In season SHARE/SNAP show /week's own usage and its league-starter colour (myteam-single-table.md §2):
  // App's live weekly rows — the same Sleeper rows /week reads — over weeks before the current one.
  // PROVISIONAL(no-data): in-season SHARE/SNAP main value absent · App's live weekly rows not yet a complete load of the live season · loadDefenceWeeklyRows resolving complete for the live season
  const liveUsageMaps = useMemo(
    () => (inSeasonLayout ? playedWeeklyMapsFromResult(liveWeeklyRows, phaseLiveSeason, currentWeek) : null),
    [inSeasonLayout, liveWeeklyRows, phaseLiveSeason, currentWeek]
  )
  const liveWeeklyUsage = useMemo(
    () => buildLiveWeeklyUsage({ ids: factIds, playedWeeklyMaps: liveUsageMaps, starterWeeks, playerMap }),
    [factIds, liveUsageMaps, starterWeeks, playerMap]
  )
```

  `currentWeek` is declared at :384, before this point — no reordering needed.
- `playerFactsById`: add `liveUsage: liveWeeklyUsage.get(id) ?? null` to the object set at :531, add
  `liveWeeklyUsage` to its dependency list, and add `liveUsage: null` to `EMPTY_FACTS` (:76).
- Render, Starting ten :1281–1282 and Bench :1461–1462 (in-season branch only; the out-of-season
  `PctCell` branch is untouched):

```jsx
<UsageStackCell main={f.liveUsage?.share ?? null} pct={f.liveUsage?.sharePct ?? null} />
<UsageStackCell main={f.liveUsage?.snap ?? null} pct={f.liveUsage?.snapPct ?? null} sub={f.usage?.prior?.snap} subSeason={dataSeason} />
```

  (SHARE passes no `sub` — D-A.)
- `UsageStackCell` (:237–246) becomes:

```jsx
// In-season SHARE / SNAP: /week's season-so-far share, coloured by league-starter rank like /week's usage
// cells (LineupTable.jsx UsageCell); SNAP keeps the prior season's value in grey beneath (D6), uncoloured.
const pctText = v => `${Math.round(v * 100)}%`
function UsageStackCell({ main, pct = null, sub = null, subSeason = null }) {
  return (
    <div>
      <div>
        {main == null ? <span className="text-dp-muted">—</span> : (
          // PROVISIONAL(no-data): uncoloured usage share · pool below USAGE_POOL_MIN_PLAYERS or row below USAGE_POOL_MIN_WEEKS (usagePercentiles.js) · more completed weeks
          <span
            data-testid="usage-share"
            data-pct={pct != null ? Math.round(pct * 100) : undefined}
            className={`rounded-[3px] px-1 ${pct != null ? '' : 'text-dp-muted'}`}
            style={pct != null ? { backgroundColor: scaleCss(pct), color: scaleInk(pct) } : undefined}
          >{pctText(main)}</span>
        )}
      </div>
      {sub != null && <div data-testid="prior-share" className="font-dp-mono text-[10.5px] text-dp-text-5">{`${subSeason} ${pctText(sub)}`}</div>}
    </div>
  )
}
```

  The chip classes/style/`data-*` mirror `LineupTable.jsx:86–92` (presentational markup, not a formula; the
  colour itself is the imported `scaleCss`/`scaleInk`). `px-1` shifts the uncoloured text 4px right of the
  old position — accepted, as on This Week.
- Unsplit caption (D-A, value change 7): delete `unsplitSeasons` (:551), its `PROVISIONAL(heuristic)` line
  :552 and `unsplitClause` (:553), and the `${unsplitClause}` at the end of the in-season legend (:1298).
  Leave `priorUnsplitClause` (:554–555, out of season) as is. `shareLogs`/`inSeasonUsage`/the gamelogs
  request effect stay (the prior line and the offences' QB column still use them).

### 2.4 In-season legend copy (`starting-ten-legend`, :1298)
Replace the sentence run from "SHARE and SNAP are …" to the end of the in-season string with (template
literal; `live` = `${phaseLiveSeason}`, `prior` = `${dataSeason ?? '—'}`):

> SHARE and SNAP are {live}'s so far over the weeks he played, as on This week: SHARE is targets ÷ team pass
> attempts for a WR or TE and carries ÷ team rush attempts for an RB (a quarterback has none); SNAP is
> offensive snaps ÷ his team's offensive snaps, with {prior} in grey beneath. A coloured share is how it
> ranks among this league's starters at his position this season, each compared on his own season share
> over the weeks he played: light green the top, dark purple the bottom, the same scale as {live} WEEKS. A
> share stays uncoloured until he has played {USAGE_POOL_MIN_WEEKS} games and at least
> {USAGE_POOL_MIN_PLAYERS} league starters at his position have that share.

The last two sentences are This Week's usage-colour legend (`LineupTable.jsx` legend, "A coloured share is
how it ranks…" through "…have that share") verbatim, `thisSeason` → `phaseLiveSeason`. The rest of the
in-season string (PPG/ROS/WEEKS sentences) is unchanged.

---

## 3. Out-of-season games strip → shared week marks

### 3.1 `GamesStripCell` (:174–197)
Delete `WEEK_CELL_CLASS`. Import `WeekSlot`, `WEEK_SLOT_GAP` from `../dp/WeekSlot`. Rewrite:

```jsx
// Out of season GAMES: dataSeason's weeks in the shared week marks (dp/WeekSlot.jsx) — a played week is a
// bar above the baseline (uniform height: the row carries no per-week points), a did-not-play week a red ×
// below it, a bye a hollow circle below it, and 'X' (no game recorded — a stored bye in seasons written
// before 'B' existed, availabilityGrid.js) a dashed baseline.
const GAME_SLOT_KIND = { P: 'played', D: 'dnp', B: 'bye', X: 'unknown' }
const GAME_SLOT_W = 5
const GAME_SLOT_TRACK = 12
function GamesStripCell({ weeks, played, missed }) {
  if (weeks === null) return <span className="text-dp-muted">—</span>
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-end" style={{ gap: WEEK_SLOT_GAP }}>
        {weeks.map((code, i) => (
          <WeekSlot
            key={i}
            kind={GAME_SLOT_KIND[code]}
            width={GAME_SLOT_W}
            trackH={GAME_SLOT_TRACK}
            barHeight={GAME_SLOT_TRACK}
            barClassName="bg-dp-slate-2"
            data-testid="games-slot"
            data-code={code}
            title={`WK ${i + 1} · ${STATUS_LABEL[code]}`}
          />
        ))}
      </div>
      <span className="font-dp-mono text-[10.5px] text-dp-text-5">{played}/{played + missed}</span>
    </div>
  )
}
```

`'unknown'` is not a `WeekSlot` mark kind, so it renders the dashed void baseline (`WeekSlot.jsx:41–43`) —
the same slot This Week draws for a week it cannot place. Bars are a neutral `bg-dp-slate-2` (the usage
mini-bars' colour, `LineupTable.jsx:63`), not the old green, so they do not read as a percentile colour.
Played/total text unchanged. Title strings unchanged (`WK n · Played` — PortfolioWeeklyStrip M3 P6 reads it).

Uniform height (brief): the facts row carries only status codes. `careerStats[dataSeason][id].weeklyPoints`
does exist (rescored, `sleeperStats.js` `rescoreSeasonTotals`), but reading it here is a new derivation with
its own scale question — out of scope (§9).

### 3.2 2025 byes will draw dashed, not as circles
The served 2025 file carries no `'B'` at all (2,832 rows: P 26,490 · D 12,474 · X 12,012; byes are `'X'`,
`availabilityGrid.js:4–8`), so out of season this year every bye is a dashed slot, labelled "bye or no game
recorded". Circles appear for seasons stored with `'B'`. Reconstructing byes from the schedule is ruled out
in the app (`availabilityGrid.js:8–12`) and by the brief (no new data path). Tell Anton in the hand-back.

### 3.3 Out-of-season legend
- Key row (:1166–1168, the `!inSeasonLayout` branch of the strip key): replace the three square spans with
  four spans, marks drawn like the in-season ones at :1160–1161:
  1. `<svg aria-hidden="true" width={5} height={8} viewBox="0 0 5 8"><rect x="0" y="0" width="5" height="8" rx="1" fill="var(--color-dp-slate-2)" /></svg> played`
  2. the in-season × svg verbatim (:1160) + ` did not play`
  3. the in-season circle svg verbatim (:1161) + ` bye`
  4. `<svg aria-hidden="true" width={8} height={8} viewBox="0 0 8 8"><line x1="0" y1="4" x2="8" y2="4" stroke="var(--color-dp-slate-2)" strokeDasharray="2 1" /></svg> bye or no game recorded`
- Details paragraph (:1299): replace "Dashed week is a bye or a week with no game recorded." with
  "In GAMES, a bar is a week he played, a red × below the baseline a week he did not play, a small hollow
  circle below it a bye, and a dashed slot a bye or a week with no game recorded."

---

## 4. Docs (same change)
- `docs/nav/components.md`: `portfolio/Portfolio.jsx` row — delete the column-views clause ("column views: one
  view-local `LensSwitch` state … the games-strip key shows with the Usage view") and say both tables show
  every column; replace the in-season `SHARE`/`SNAP` source description with: main value is `/week`'s usage
  (`portfolioUsage.js` `buildLiveWeeklyUsage` over the `liveWeeklyRows` prop through `weeklyUsage.js`
  `playedWeeklyMapsFromResult`, and the new `starterWeeks` prop), coloured by `usagePercentiles.js`'s
  league-starter pool, `—` until that result is a `complete` load of the live season; SNAP keeps the
  `dataSeason` value in grey, SHARE has none; out of season unchanged; the out-of-season `GAMES` strip
  draws `dp/WeekSlot` marks ('X' as a dashed slot). `dp/cells.jsx` row — remove `LensSwitch`. Delete the
  `dp/lens.js` row.
- `docs/nav/utils.md`: `weeklyUsage.js` row — add `playedWeeklyMapsFromResult`. `portfolioUsage.js` row — add
  `usageShareKind`, `buildLiveWeeklyUsage` and the new imports. `usagePercentiles.js` row — name My Team as
  the second consumer.
- `docs/signal-registry.md`: row "Sleeper weekly stat rows" (:58) — add My Team's in-season SHARE/SNAP main
  value and its usage colour (view-only, via the defence load's live entry). Rows "Snap counts — numerator
  `off_snp`" (:50) and the `tm_off_snp` denominator row (:51), which carry the same My Team consumer text —
  in both, My Team's in-season SNAP main value now reads that weekly source; the grey line and
  out-of-season SNAP still read season totals.
- Wording follows the "capability and mechanism, never current availability" rule
  (`docsAvailabilityClaims.test.js`); the 2025 'X' observation in §3.2 is for the hand-back, not the docs.

---

## 5. Tests

Every new or changed test is shown red with the named mutation, then reverted.

### 5.1 New — `src/utils/portfolioUsage.test.js` (append) and `src/utils/weeklyUsage.test.js` (append)
- **U1** `playedWeeklyMapsFromResult`: a result with weeks 1, 2, 3 (unsorted input 3,1,2) and currentWeek 3
  → weeks [1, 2] in order, each `teamAggregates` deep-equal to `buildTeamAggregates(rows)`; `complete: false`
  → null; `year: 2025` with season 2026 → null; `null` → null. *Defect:* the in-progress week leaks into the
  shares, or a partial/other-season load is used. *Red:* change `wk.week < currentWeek` to `<=`.
- **U2** `buildLiveWeeklyUsage` on a fixture with ≥15 WR and ≥15 RB league starters (each ≥3 played weeks,
  `TEAM_DAL` rows with `pass_att`/`rush_att`), one QB, plus a WR `w_low` with 2 played weeks: for a WR its
  `share` equals `buildSeasonUsage(maps, id, 'WR').usage.target` and `sharePct` equals
  `usagePercentiles(buildUsagePool(...), 'WR', usage, playedWeeks).target`; for an RB `share` is the `rush`
  value and `sharePct` the `rush` percentile; QB `share`/`sharePct` null and `snap` = its usage snap;
  `w_low` has `share` non-null and `sharePct`/`snapPct` null; `playedWeeklyMaps: null` → empty Map. *Defect:*
  an RB ranked against target share, a QB given a SHARE, or a short-sample player coloured. *Red:* swap
  `'target'`/`'rush'` in `usageShareKind`.
- **U3** (copy equality, original `weeklyUsage.js` `buildWeeklyUsageTrend` `shareKind`): for each of
  `QB, RB, WR, TE, K, null`, `usageShareKind(p) === buildWeeklyUsageTrend([], 'x', p, 0).shareKind`.
  *Defect:* the two rules drift. *Red:* make `usageShareKind('TE')` return `null`.

### 5.2 New — `src/__tests__/usageParityMyTeamWeek.test.js` (jsdom; mock `../api/sleeperStats` and
`../api/sleeper` exactly as `src/hooks/useWeeklyDecision.test.js:12–19`)
- **U4** (copy equality, original `useWeeklyDecision.js` :169 / :215–218): one `rowsFor(week)` fixture for
  weeks 1–4 (≥15 WR + ≥15 RB starters on two teams with `TEAM_*` rows, distinct per-week `rec_tgt`,
  `rush_att`, `off_snp`/`tm_off_snp`, one QB) and a week-5 payload that would change every share if counted
  (the H3 pattern). Each week's payload also carries one non-skill row (a `K` and an `OL` id in `playerMap`)
  so the producer's filter has something to drop. Run the hook with `season: 2026, currentWeek: 5`,
  `starterWeeks` for weeks 1–4, `myTeam` holding a WR, an RB and the QB. Build My Team's side through the
  **real producer** under the same `getWeeklyStatRows` mock: take the live entry of
  `defenceLoadPlan({ dataSeason: 2025, nflState: { season: '2026', season_type: 'regular', week: 5 } })`
  (`opponentStrength.js:49`, throughWeek 4) and `await loadDefenceWeeklyRows({ ...thatEntry, playerMap })`
  (`defenceWeekly.js:29`, which applies `filterDefenceInputRows`); then call `buildLiveWeeklyUsage({ ids,
  playedWeeklyMaps: playedWeeklyMapsFromResult(result, 2026, 5), starterWeeks, playerMap })`. Assert the
  producer result is `complete` with weeks [1..4], then for each of the three ids: `share` equals the hook's
  lineup row `usage[usageShareKind(pos)]` (null for the QB), `snap` equals the row's `usage.snap`, and
  `sharePct`/`snapPct` equal `usagePctByPlayer[id][kind]`/`.snap` (`toBeCloseTo(…, 9)`); at least one
  pct is a number (not all null). *Defect:* My Team and This Week show different numbers or colours for the
  same player — including through App's row filter dropping a row the shares need. *Red:* in
  `filterDefenceInputRows` remove the `id.startsWith('TEAM_') ||` clause (team rows dropped on My Team's
  path only — shares go null and diverge from the hook). The in-progress-week cut is red-stepped by U1.

### 5.3 New — `src/components/portfolio/PortfolioUsageColour.test.jsx` (jsdom, through the real `Portfolio`)
Build on `PortfolioWeeklyStrip.test.jsx`'s Fixture W shape (copy its local fixture builders into the new
file; do not import from another test file). `nflState` week 5; `liveWeeklyRows` weeks 1–4 with `TEAM_DAL`/
`TEAM_PHI` rows and ≥15 WR / ≥15 RB league starters (`starterWeeks` prop); My Team owns WR `w1` (4 played
weeks), RB `r1` (4), WR `w2` (2 played weeks), QB `q1`. `liveSeasonTotals` for `w1` carries a **different**
`off_snp`/`tm_off_snp` and `rec_tgt` than the weekly rows, so the Market path would yield a different value
and percentile. Compute the expected values in the test with `buildLiveWeeklyUsage` on the same fixture.
**Prior season (plan-review flag 1):** Fixture W's 2025 rows carry `stats: {}`/`weeklyStats: {}`, which
gives null prior lines. Replace them on the `CS_U` pattern (`Portfolio.test.jsx:610–614`): `w1` 2025 is
`{ gamesPlayed: 15, team: 'DAL', stats: { off_snp: 900, tm_off_snp: 1000, rec_tgt: 30 }, weeklyStats:
wkStats(1, 15, { rec_tgt: 2 }) }` (`team` is required: with no gamelogs the week team falls back to it) (plus its `weeklyStatus`), and **every** 2025 offence row in the fixture carries
`weeklyStats` so the season counts as covered for Market's team-week totals. The file opens with a
precondition test: `buildInSeasonUsage({ ids: ['w1'], liveRows: null, liveSeason: null, careerStats,
dataSeason: 2025, playerMap, gameLogsByYear: null }).get('w1').prior` has `snap === 0.9` and a non-null
`share` — so C1/C4/C5 below cannot pass vacuously.
- **C1** `w1`'s `col-snap` `[data-testid="usage-share"]` text is `pctText(expected.snap)`, its `data-pct` is
  `Math.round(expected.snapPct*100)` and its `style.backgroundColor` equals `scaleCss(expected.snapPct)`;
  `col-share` likewise with the target values; the SNAP cell's `[data-testid="prior-share"]` exists, reads
  `2025 90%`, and has no `style` background and no `data-pct`. *Defect:* Market-window values ranked against the weekly pool, or
  the prior-season sub-value coloured. *Red:* render `main={f.usage?.live?.snap}` (the old Market value)
  in the SNAP cell — text and colour then mismatch.
- **C2** `w2` (2 played weeks): `usage-share` present with its value, no `data-pct`, no background style,
  class contains `text-dp-muted`. *Defect:* an under-3-game player coloured. *Red:* in
  `buildLiveWeeklyUsage` set `sharePct`/`snapPct` from `percentileOf` of the pool directly, bypassing
  `usagePercentiles`' week floor.
- **C3** `r1`'s SHARE `data-pct` equals the **rush** percentile; `q1`'s `col-share` text is `—` and its
  `col-snap` shows the weekly snap. *Defect:* an RB ranked against target share; a QB given a SHARE.
  *Red:* swap kinds in `usageShareKind` (same mutation as U2 — acceptable, a different layer).
- **C4** `w1`'s `col-share` has no `prior-share` element (D-A). *Defect:* the Market-basis grey SHARE line
  stacked under the weekly value. *Red:* pass `sub={f.usage?.prior?.share}` back to the SHARE cell.
- **C5** `liveWeeklyRows={{ ...W, complete: false }}` → every in-season `col-share`/`col-snap` main reads `—`
  (no `usage-share` element) and the SNAP grey line still renders. *Defect:* an incomplete load shown or
  the Market value silently substituted. *Red:* drop the `complete` check in `playedWeeklyMapsFromResult`.
- **C6** in-season legend contains "A coloured share is how it ranks among this league's starters at his
  position this season" and `played ${USAGE_POOL_MIN_WEEKS}` and does not contain "not split". *Defect:*
  colour unexplained, or the stale caption kept. *Red:* restore `${unsplitClause}`.

### 5.4 New — one table and week marks (`Portfolio.test.jsx`, replacing the column-views block)
Replace the two lens tests (:1548, :1556) in `describe('Starting ten / Bench column views')` (rename the
describe to `'Starting ten / Bench — one table'`; keep T16):
- **L1** no element with role `group` named "Starting ten columns" or "Bench columns"; in both tables'
  first body row every `td` lacks the class token `hidden`, and the row carries all of `col-delta`,
  `col-posrank`, `col-games`, `col-share`, `col-snap`, `col-script`, `col-role`, `col-ktc`, `col-2yr`
  (Starting ten also `col-slot`; Bench also `col-vsmedian`). Repeat with an in-season `nflState` (week 5)
  for `col-last`, `col-sofar`, `col-ros`. *Defect:* a leftover `lensHidden` still hides a group. *Red:*
  re-add the class `hidden` to the `col-ktc` `td` in the Bench row.
- **G1** (out of season, `PortfolioWeeklyStrip.test.jsx` beside M3 P6, Fixture W with `NFL_PRE`): `w1`'s
  `col-games` has 18 `[data-testid="games-slot"]`; slots with `data-code="P"` contain
  `[data-slot-mark="bar"]` (15), `D` contain `[data-slot-mark="dnp"]` (2), the `X` slot has
  `[data-slot-base="void"]` and no `[data-slot-mark]`; text still contains `15/17`; no element has class
  `bg-dp-down-bg-strong`. Add a `B` week to `r1`'s 2025 status in the fixture and assert its slot holds
  `[data-slot-mark="bye"]`. *Defect:* old squares kept, or 'X' drawn as a bye. *Red:* map `X: 'bye'`.
- **G2** out-of-season key (`starting-ten`'s header) contains "did not play", "bye" and "bye or no game
  recorded" and an `svg circle`; does not contain "missed". *Defect:* legend still shows the old squares'
  wording. *Red:* restore the old `missed` span.

### 5.5 Changed existing tests (assert the new outcome; each shown red)
- `Portfolio.test.jsx` **T1** (:618): rewrite on a fixture adding `liveWeeklyRows` + `starterWeeks`
  (reuse §5.3's builders, or the simplest weekly rows that give `w1` a known target and snap share). The
  weekly values must **differ** from the Market values the old cells showed (SHARE 30%, SNAP 60% — plan-review
  flag 2): e.g. `rec_tgt` 3/wk over `TEAM_DAL` `pass_att` 12/wk = 25%, `off_snp` 40 over `tm_off_snp` 50 =
  80%; the test asserts `25%`/`80%` and `not.toContain('30%')`/`not.toContain('60%')` on the main line. SHARE
  main is the weekly target share with **no** "2025" line; SNAP main is the weekly snap with "2025 90%"
  beneath; GAMES assertions unchanged. Red: revert the SHARE cell to `main={f.usage?.live?.share}` (reads
  30%), and separately the SNAP cell to `main={f.usage?.live?.snap}` (reads 60%).
- **T2** (:634) → "a quarterback has no SHARE in season; his SNAP is This Week's": `col-share` `—`, `col-snap`
  the weekly value — the fixture gives `q1` weekly rows with `gp: 1`, `off_snp` 45, `tm_off_snp` 50 (90%). Red: restore the old snap gating (`main` null for QB).
- **T4** (:658): replace the three `not split` expectations with `not.toContain('not split')` for each of the
  three `gameLogsByYear` variants, and replace "in the games he played" / "are 2026's so far, with 2025 in
  grey beneath" with the §2.4 phrases "over the weeks he played, as on This week" and "with 2025 in grey
  beneath". Red: restore `${unsplitClause}`.
- **T15** (:732): the exact out-of-season legend string — "Dashed week is a bye or a week with no game
  recorded." → the §3.3 sentence. Red: restore the old sentence.
- **F1-T2** (:760): compare SNAP only (the in-season grey SNAP value equals the out-of-season SNAP); delete
  the SHARE half. Red: render the in-season SNAP grey line from `f.usage?.live?.snap`.
- `PortfolioWeeklyStrip.test.jsx` M3 P4/P5/P6: no change expected ("bye or no game" stays a substring;
  `WK 1 · Played` titles kept). If one fails, stop and report.
- Delete `src/components/dp/lens.test.js` (with its module).

### 5.6 Existing guards to keep green
`opponentStrengthViewOnly.test.js` (T25 — `usagePercentiles` stays out of projection/scoring; confirm it still
passes with the new `portfolioUsage.js` import, which is view layer), `usagePercentiles.test.js`,
`weeklyUsage.test.js`, `portfolioUsage.test.js`, `crossRepoIndex.test.js`, `docsAvailabilityClaims.test.js`,
`claudeMdSize.test.js`.

---

## 6. Touch list
`src/components/portfolio/Portfolio.jsx`, `src/components/dp/cells.jsx`, `src/components/dp/lens.js` (delete),
`src/components/dp/lens.test.js` (delete), `src/utils/weeklyUsage.js`, `src/utils/portfolioUsage.js`,
`src/App.jsx` (one prop), `src/utils/portfolioUsage.test.js`, `src/utils/weeklyUsage.test.js`,
`src/__tests__/usageParityMyTeamWeek.test.js` (new), `src/components/portfolio/PortfolioUsageColour.test.jsx`
(new), `src/components/portfolio/Portfolio.test.jsx`, `src/components/portfolio/PortfolioWeeklyStrip.test.jsx`,
`docs/nav/components.md`, `docs/nav/utils.md`, `docs/signal-registry.md`. Nothing else; `LineupTable.jsx`,
`useWeeklyDecision.js`, `usagePercentiles.js`, `WeekSlot.jsx` are read, not edited.

---

## 7. Smoke (Session 2) and what Anton checks
Session 2, preview config `sleeper-dashboard`, user `Colts_420_Reloaded`, league Dynasty 040 (in season,
week 12 on 2026-11-28):
- `/portfolio`: no column switch; Starting ten and Bench show every column; console clean; no `NaN`.
- Scroll each table sideways at desktop and at 375 px (`resize_window` mobile): slot/player stay frozen with
  the edge shade, the page itself does not scroll sideways; reset the viewport after.
- SHARE/SNAP main values coloured; pick three starters (one WR, one RB, the QB) and compare value and
  colour with the same players on `/week` (TARGET or RUSH, and SNAP). Report the six pairs.
- The out-of-season strip is not reachable live in-season: Session 2 reports G1/G2 as the evidence and says so.

Anton checks the brief's list, plus: the grey 2025 line sits under SNAP only (D-A); the out-of-season strip
is checkable only off-season or week 1, with 2025's byes dashed (§3.2).

---

## 8. Done-definition notes
Standard done-definition (CLAUDE.md). `PROVISIONAL(` inventory changes: +2 (§2.3 derivation, `UsageStackCell`
render), −1 (in-season unsplit, :552) — paste `grep -rn "PROVISIONAL(" src/` into the hand-back. No
`factorsSchema`/`statKeysContract` impact. No data-repo backlog line (nothing found that belongs there).

## 9. Out of scope
- Pruning `buildInSeasonUsage`'s now-unrendered live side (follow-up cleanup).
- Height-by-points bars in the out-of-season strip from `careerStats[dataSeason][id].weeklyPoints`.
- Out-of-season SHARE/SNAP on This Week's basis (D-A alternative B); QB SNAP out of season.
- Market depth label (separate session, independent).

---

## Fix pass 1

Source: implementation-reviewer (full) on `8805e48..b21bc9b`, 2 flags, both plan gaps (Session 2 followed the
plan). Triage (Session 1): fix both. Docs and a comment only — no behaviour change, no test change.

### F1 — `docs/ui.md` My Team section is stale (flag [fidelity])
1. :89–92 — replace the clause from "a per-week games strip (`utils/availabilityGrid.js`," through "…opened
   from the same row)," with: "a per-week games strip (`utils/availabilityGrid.js`'s codes drawn in the shared
   `dp/WeekSlot` marks: a played week is a uniform bar above the baseline, `'D'` a red × below it, `'B'` a hollow
   circle below it, `'X'` a dashed baseline — 'bye or no game recorded'), `SHARE` and `SNAP` (the `{dataSeason}`
   games-played share from `utils/portfolioUsage.js`'s `buildInSeasonUsage` `prior` side, Market's
   `buildWindowStats` — the same basis as the pop-up's share rows; `SNAP` `—` for a quarterback),". (The old
   `outlookUsage.js` `buildUsageHistory` text was already stale; this replaces it.)
2. :108–116 — in the *In-season usage* paragraph, replace the sentences from "`SHARE` and `SNAP` read
   `utils/portfolioUsage.js`'s `buildInSeasonUsage`" through "(`seasonsWithoutWeekTeams`)." with: "`SHARE` and
   `SNAP` show `/week`'s own usage: `utils/portfolioUsage.js`'s `buildLiveWeeklyUsage` over the same live weekly
   loader result (`weeklyUsage.js`'s `playedWeeklyMapsFromResult`: weeks before the current one) and App's
   `starterWeeks` — `SHARE` is targets ÷ team pass attempts (WR/TE) or carries ÷ team rush attempts (RB), none
   for a quarterback; `SNAP` is offensive snaps ÷ his team's offensive snaps, every position. Each main value is
   coloured by `utils/usagePercentiles.js`'s league-starter pool (`scaleCss`/`scaleInk`), uncoloured below
   `USAGE_POOL_MIN_WEEKS` played weeks or `USAGE_POOL_MIN_PLAYERS` pool members, and reads `—` until that loader
   result is a `complete` load of the live season. `SNAP` keeps the `{dataSeason}` value in grey beneath
   (`buildInSeasonUsage`'s `prior` side); `SHARE` has no grey line. The live season's gamelogs are still
   requested through App's `onNeedGameLogSeason` (the offences' QB column)." Then replace the following
   sentence's "(Market's `buildWindowStats`, with the legend's unsplit-season caption)" with "(Market's
   `buildWindowStats`; the legend appends `Mid-season team changes are not split for {dataSeason}.` while that
   season's gamelogs are not complete)".
3. Wording stays mechanism-only (`docsAvailabilityClaims.test.js`). Leave the rest of `docs/ui.md` alone.

### F2 — render-site tag for the absent main value (flag [invariant])
In `src/components/portfolio/Portfolio.jsx` `UsageStackCell`, change
`{main == null ? <span className="text-dp-muted">—</span> : (` so the `—` branch carries its own tag, e.g.:

```jsx
{main == null
  // PROVISIONAL(no-data): in-season SHARE/SNAP main value absent · App's live weekly rows not yet a complete load of the live season (or no share for this position) · loadDefenceWeeklyRows resolving complete for the live season
  ? <span className="text-dp-muted">—</span>
  : (
```

keeping the existing uncoloured-share tag on the chip branch. `PROVISIONAL(` count 52 → 53.

### Leave alone
Everything else in the diff. No test changes (F1/F2 are non-behavioural). Run `npm test`, `npm run lint`,
`npm run build`; amend nothing — commit as a new commit "Fix pass 1: My Team single table — docs/ui.md, render-site
PROVISIONAL tag", unpushed.

---

## Verification

Session 1, 2026-11-29. Implementation `b21bc9b` (Session 2, sonnet high) + fix pass 1 `f73450a` (fix-applier,
sonnet), both on `main`, unpushed.

- Plan review: two rounds at full (opus, high); 5 + 2 flags, all folded in before approval.
- implementation-reviewer, depth full (opus, high), on `8805e48..b21bc9b`: two flags, both plan gaps —
  [fidelity] `docs/ui.md` My Team section stale (outside §6); [invariant] the absent in-season main value
  tagged at derivation only. No source defect. Both accepted → `## Fix pass 1` (F1, F2).
- Fix-pass re-review, depth light (sonnet), on `b21bc9b..f73450a`: no flags; exactly the two files named,
  docs match code, comment/formatting only in `Portfolio.jsx`.
- Session 2 deviations accepted: 14 single-interpolation `className` templates collapsed to `{TH_CLASS}`;
  extra assertions in C3 (RB rush percentile computed directly), U1, U2, L1; T4 and F1-T2 retitled. Every
  named red step seen failing and reverted (U1–U4, C1–C6, L1, G1, G2, T1 ×2, T2, T4, T15, F1-T2); the
  fixture precondition test has no mutation by design.
- Session 1 re-ran at `f73450a`: `npm test` 203 files / 3837 tests green; `npm run lint` 0 problems;
  `npm run build` succeeds with the pre-existing >500 kB chunk warning (also on `8805e48`).
- Smoke (Session 2, week 12, Dynasty 040): no column switch, no hidden cells, no `NaN`, console clean.
  SHARE/SNAP value, percentile and background identical on /portfolio and /week for Hubbard, London,
  Prescott (SNAP only), Downs, Rice, Kamara. 375 px: no page sideways scroll, frozen slot/player hold with
  the edge shade (~106 px scroll window beside them in Starting ten). Out-of-season strip covered by G1/G2
  only; 2025 byes draw dashed (§3.2).
- `PROVISIONAL(` inventory 51 → 53: +3 `no-data` (`Portfolio.jsx` derivation, `UsageStackCell` `—` and
  uncoloured chip), −1 in-season unsplit `heuristic`.
- Cross-repo index: untouched (CR-34 app side unchanged). Data-repo backlog: nothing added.
- Task file exceeds 40,000 bytes only through the fix pass and this record (the plan was 39,747 at approval).

Final outcome: clean.

Signed off by Anton 2026-11-29
