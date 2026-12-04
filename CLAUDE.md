# Sleeper Dashboard — Claude Code Instructions

Vite + React (no TypeScript) dynasty fantasy football dashboard. Sleeper REST API (no auth, read-only) + KeepTradeCut (DOM-scraped) + College Football Data API + nflverse draft data. All state lives in App.jsx; children receive data as props or read from context. Surface routing is via `react-router-dom` (HashRouter). Tailwind CSS v4.

---

## Commands

```bash
npm install           # install dependencies
npm run dev           # dev server → http://localhost:5173
npm test              # run full test suite once (Vitest)
npm run test:watch    # watch mode
npm run test:ui       # Vitest browser UI
npm run build         # production build — also the build smoke-test; must be clean before done
npm run lint          # ESLint
npm run preview       # serve the production build locally
```

Required env vars — create `.env.local` at project root:
```
VITE_CFBD_API_KEY=your_key_here
VITE_DATA_STORE_URL=https://cdn.jsdelivr.net/gh/<owner>/sleeper-dashboard-data@main
```

`VITE_CFBD_API_KEY` is required for college stats. `VITE_DATA_STORE_URL` must point to the real published data repo or the data store is disabled (API-only mode, ~7-minute career load on every visit) — this also disables KTC values, which `src/api/ktc.js` reads from the same data store's most recent `ktc/snapshot-<date>.json` (a DEV-only Vite proxy scrape can override with a fresher live read).

---

## Navigation map

Deep behaviour is in the `docs/` directory (indexed from README.md → Documentation). **Per-file
detail — the routing/IA table and one row per module — is split across three files:
[docs/navigation.md](docs/navigation.md) (routing/IA, `src/`, `src/api/`, `src/hooks/`,
`src/context/`, Patterns), [docs/nav/components.md](docs/nav/components.md) (`src/components/`),
and [docs/nav/utils.md](docs/nav/utils.md) (`src/utils/`). Read only the one that matches the area
being changed.** The index below only chooses a directory. **Product/UX vision**
(target product, not current behaviour) lives in `docs/dynasty-decision-engine-design.md` (the six
surfaces + marginal-value thesis) and `docs/dynasty-frontend-ux-design.md` (UX/visual strategy); the
frontend migration plan is `.claude/tasks/frontend-overhaul.md`.

| Directory | What lives there |
|---|---|
| `src/` | `main.jsx` entry; `App.jsx` — owns all domain state and builds the playerRows pipeline; `constants.js`; `index.css` (`@theme` — the colour/font token source of truth) |
| `src/api/` | Every network and data-store loader: Sleeper (`sleeper.js`, `sleeperStats.js`, `defenceWeekly.js`, `qbWeekly.js`), KTC (`ktc.js`), CFBD (`cfbd.js`), the data store (`dataStore.js`, `enrichment.js`), and the nflverse families (`nflDraft.js`, `nflRoster.js`, `advStats.js`, `nflSchedule.js`, `nflOline.js`, `nflGameLogs.js`, `teamContext.js`) |
| `src/components/shell/` | App frame and nav chrome: `AppShell`, `TopBar`, `NavRail`, `BottomTabBar`, and `navItems.js` (nav config, `DEFAULT_ROUTE`) |
| `src/components/week/` | The `/week` weekly decision surface: the matchup header (opponent, PROJ/OURS totals, lineup flags), the lineup table (matchup columns, frozen player column, weight panel in its legend; starters as set in Sleeper, then the bench, with a prior-season SNAP sub-line), and the season grid — fed by `src/hooks/useWeeklyDecision.js` |
| `src/components/market/` | The Market surface: table, fact-view and Model-view descriptors and table, filter bar, filter panel |
| `src/components/portfolio/` | The My Team surface (/portfolio): header + lineup tiles, Starting ten, league ladders, the team-offences table, Defences ahead and Bench (players and picks) |
| `src/components/teams/` | The `/teams` 32-team index and `/teams/:abbr` team detail |
| `src/components/dp/` | Dynasty-Portfolio design-system primitives (series/trend/coverage/degraded/popover) and the player-detail pop-up's shell and sections |
| `src/components/league/` | Standings, schedule, rosters |
| `src/components/roster/`, `board/`, `trade/` | Dormant and gated-placeholder surfaces |
| `src/context/` | `ProfileDataContext` — the pop-up's read-side data bundle |
| `src/hooks/` | `usePlayerProfile`, `usePlayersTable` (view-local table state), `useTableSort` (header sort), `useMarketWindowId` (window shared by Market and the pop-up), `useTeamHistoryLoader`, `useGameLogSeasonLoader`, `useWeeklyDecision` (`/week`'s route-scoped loader) |
| `src/utils/` | Everything pure: projection and dynasty-scoring modules, matching and lookup helpers, and the view-only derivations each surface renders from |
| `src/__tests__/` | Cross-cutting contract and view-only guard tests |
| `src/__fixtures__/` | `season-totals-2025.json` — the field-existence oracle; every other JSON is a provenance oracle for a pinned constant set or a cross-repo parity fixture (listed in docs/navigation.md) |

## Traps

Cross-cutting landmines — each spans several files, so no single file's header owns it. A trap
specific to one module lives in that module's own header comment. The `dataSeason`-vs-`nflState.season`
split and the `complete`-not-key-presence rule are in [State and data flow](#state-and-data-flow).

**Two `teamContext` modules.** `src/api/teamContext.js` is the view-only nflverse team-context
loader; `src/utils/teamContext.js` is a projection-pipeline module (`computeTeamContext`,
`computeHistoricalTeamTotals`, …). `App.jsx` imports both, and its `teamContext` memo is the *utils*
one. Never wire the loader into projection/scoring — `teamContextViewOnly.test.js` guards it.

**Three team-abbr domains (CR-16).** Sleeper (`playerMap[id].team`, KTC rows,
`enrichment/coaching.json` — carries `LAR`, and the literal `'FA'` for a free agent); era-accurate
(teamcontext, schedule, `careerStats[season][id].team` — `STL`/`SD`/`OAK` in their eras); nflverse
current-franchise (gamelogs `games[].team`). The hops are `nflStats.js`'s
`normalizeTeamForSchedule`/`denormalizeTeamForSchedule` and `playerTeam.js`'s `eraTeam`;
`resolvePlayerTeam` is the single player→team resolution point. An ungated join does not error — it
silently yields an empty bucket or a `—` row.

**Never sum or average a stored rate.** Families carrying components *and* rates (teamcontext
`off.*`/`def.*`, gamelogs) publish rates as single-game values. Aggregate the `*Sum`/`*Plays`
components across the window, then divide (CR-10). Where a component is itself a per-game rate,
weight it (`cpoe` is attempt-weighted).

**`null` is not `0` in a series.** `CareerBars`/`SeriesBars`/`TrendCell` treat `null` as a void slot
(dashed baseline, excluded from the domain) and a measured `0` as a real value. Never pad a series,
and never substitute `0` for a missing observation.

**`matchKTCToSleeper` silently drops KTC's pick rows.** Picks carry `position: null` and
`team: "FA"`, so they fall past the position guard and out as unmatched. Everything downstream —
`ktcMap`, `loadKtcHistory`'s series — is therefore **players-only**. Pick prices come from the
parallel `ktcPicks.js` path. Do not widen the matcher; a pick is not a player.

---

## Invariants

Rules that break things silently if violated.

**Factors contract.** The projection `factors` object is a contract: 82 vet keys / 69 rookie keys, enforced by `src/__tests__/factorsSchema.test.js`. Never add, rename, or remove a `factors` key in `seasonProjection.js` without updating that test.

**Stat-key contract.** Every stat key referenced by projection code must appear with a finite value in `src/__fixtures__/season-totals-2025.json`; enforced by `src/__tests__/statKeysContract.test.js`.

**Fantasy points: weekly, or one season seam.** Score per-week stats with `calculateFantasyPoints(weekStats, scoringSettings)` — except served season-totals `weeklyStats`, which `rescoreSeasonTotals` scores through `scoreSeasonStats` with the season's `deriveFirstDowns` flag, so 2012–2021 weeks rebuild `bonus_fd_*` like their season (D-47). A season row's `fantasyPoints` comes only from `rescoreSeasonTotals` (`src/api/sleeperStats.js`); season-level dot-products (it, `getCategoryPoints`, `computeTdReliance`) are valid only because scoring keys are per-game counts; `scoreSeasonStats` excludes `NON_ADDITIVE_KEYS`.

**React Strict Mode double-fires.** Effects fire twice in dev. Every `async useEffect` that writes state must check a `cancelled` flag before calling the state setter.

**Capture-only factors do not move projectedPPG.** `ktcHist*`, `positionMultiplicity*`, `adot*` (all paths) and the rookie-path `breakoutAgeFactor` are diagnostic only — they must not affect `projectedPPG` and must add no `adjustmentSummary` lines. (`breakoutAge`/`breakoutAgeFactor` are still computed and recorded; `breakoutAge` drives the Profile breakout chip.)

**Advstats are display-only.** `src/api/advStats.js` (target/air-yards share, WOPR, RACR) must
never influence `projectedPPG`, the dynasty score, or any `factors` entry, regardless of whether
it has a UI consumer. `src/utils/marketAdvanced.js` (`buildAdvanced`) joins `RACR` into the Efficiency
view that `market/Market.jsx` renders (WR/TE only): for the `dataSeason` window it is gated on
`advStats.complete` with `advStats.year === dataSeason`, for the live window on `usableLiveAdvStats`
(`src/utils/liveAdvStats.js`: `advStatsLive.complete`, loaded for exactly `liveSeason`, and `liveSeason`
later than `dataSeason`), never on key presence; both apply the `MIN_TARGETS` floor (`flooredRacr`).
`targetShare`/`airYardsShare`/`wopr` are unrendered. No
projection/scoring module may import it. Enforced by
`src/__tests__/advStatsViewOnly.test.js`. See `docs/advstats-grading-findings.md`.

**Not-real data must be marked `PROVISIONAL(...)`.** At every site that renders or derives a value not backed by real data, add a single-line comment:

```js
// PROVISIONAL(<category>): <what is fake> · <why> · <what would make it real>
```

`<category>` is exactly one of `no-data` (field is real in principle, source is empty/missing/gated —
render `—`/omit, never a fabricated fallback), `heuristic` (a deliberate, scoped-down stand-in for
an engine that doesn't exist — ship it, but it must not be presented as a model verdict), or
`mock-copy` (handoff copy shipped verbatim with no data behind the claim — prefer rewording to
something true). One tag per site, at the derivation *and* the render site if they differ. `grep -rn
"PROVISIONAL(" src/` is the canonical inventory — paste its output into a slice's hand-back summary.
Delete the tag in the same change that wires the real source.

**Intentional divergence: dynastyScore.js vs seasonProjection.js.** `dynastyScore.js`'s position prior uses the per-league rookie-pick proxy (PATH B, `yearsExp` 2–3, second-year WRs, the no-market cap); `seasonProjection.js` uses the NFL draft slot, and other `yearsExp` 0/1 prospect scores start from it. Do not unify unless explicitly asked. If caps look wrong, check `rookieDraft.js` still finds this league's draft (else `draftMultiplier(null)`).

**Ephemeral inputs must be snapshotted contemporaneously.** NFL team, `depth_chart_order`, player status, KTC value, and any Vegas/injury/coaching/scheme signals cannot be reconstructed later. Use `projectionSnapshot.js` to capture them at observation time. See docs/integrations.md → "Projection snapshots" and "Data store integration".

**App.jsx owns all domain/pipeline state** (the `playerRows` pipeline, league/career data) and flows it down as props. Do not move domain state into child components or new hooks, and do not introduce Redux, Zustand, Jotai, or any other state library. (Purely view-local table UI state — position filter, sort, page, expand, selected-profile id — may live in the `usePlayersTable` hook, one independent instance per consumer (Market), or `useTableSort` (header sort, no persistence); this is not domain state. The Market window id may live in `useMarketWindowId` — persisted to `market-window`, shared by Market and the pop-up; view state, not domain state.) Do not add TypeScript. Do not modify cache TTL values without being asked. Do not refactor working utility functions while implementing a feature.

**playerRows pipeline order is load-bearing.** The memo steps, and the memos upstream of them, are in [docs/architecture.md](docs/architecture.md) → *playerRows pipeline*. Trace it there before changing any step — each depends on the previous one's output shape.

### Cross-repo contracts (with sleeper-dashboard-data)

Contracts shared with the data repo are indexed in [docs/cross-repo-registry.md](docs/cross-repo-registry.md), checked by `src/__tests__/crossRepoIndex.test.js`. The rule for changing one is `../CLAUDE.md` → *Cross-repo rule*.

---

## Field-existence rule

To confirm a stat key exists in the live data, check `src/__fixtures__/season-totals-2025.json`. Grep finds _consumers_ of a key in source; the fixture confirms the key is _present in the data_. Both checks are needed — grep alone is not sufficient.

---

## Done-definition for code tasks

Before reporting a task complete:
1. Tests cover the change: any new behaviour gets a new test, and any changed behaviour gets its test updated to assert the correct new outcome (not merely edited to go green). Purely non-behavioural changes — renames, docs, lint, dead-code removal — need none. This applies even to skip-planning tasks that have no task-file "Tests to add" spec. Each new or changed test must be shown to fail: temporarily break the behaviour it guards (or revert the change), confirm red, restore. A test that stays green is rewritten before commit. For each test the task file specifies, check every assertion it names is actually made. For each new or changed test, apply the task file's named red-step mutation, show the test fail on it, then revert. A substitute red step must say why it still triggers the named defect, or the test counts as not shown red.
2. `npm test` — full suite must be green.
3. Run any contract tests touching changed areas: `factorsSchema.test.js` if `seasonProjection.js` changed; `statKeysContract.test.js` if stat-key references changed.
4. `npm run lint` — must report 0 problems.
5. `npm run build` — clean with no warnings.
6. **Smoke the change in the running app if it is user-visible** — recipe in [docs/architecture.md](docs/architecture.md) → *Smoke-testing the running app*. Report what you looked at and what you saw. A slice with no visible surface (a loader-wiring or pure-util slice) can note that instead.
7. **If the change surfaced work that belongs in the data repo, append it to [.claude/tasks/data-repo-backlog.md](.claude/tasks/data-repo-backlog.md) in the same change** — with the commit that found it and whether it blocks. This repo cannot edit the sibling, so an unrecorded ask is a lost one. Distinct from [docs/cross-repo-registry.md](docs/cross-repo-registry.md), which records contracts that already exist rather than work that does not.
8. **Commit.** Session 2 commits its own work before handing back to Session 1, so the hand-back SHA is real.
9. **Push** — only once verification is clean: done-definition green, no unresolved verification flags, branch is `main`, `git pull --rebase origin main` first, never `--force`. Stop and report rather than guessing on any conflict.
   **Precondition:** the task file contains a `## Verification` section with the final re-review outcome, plus a line `Signed off by Anton YYYY-MM-DD`, both committed. Session 1 pushes only after Anton replies "signed off" in that session — never on the hand-back or the review alone. Enforced by `.claude/hooks/push-guard.sh` (PreToolUse on `git push`; tests: `push-guard.test.sh`). Code-only fixes without a task file may instead carry `Signed off by Anton YYYY-MM-DD` in every code commit message; edits to existing task files are not gated.
   **Cross-repo commit IDs.** Before writing a commit ID from the other repo, run `git pull --rebase` there and cite the IDs it has afterwards. If a push-time rebase still changes cited IDs, fix the citations in the same push session, before reporting done.
10. Fix anything red before declaring done.
11. **Hand back to Session 1** — see [Workflow convention](#workflow-convention) for what the hand-back must contain.

---

## Workflow convention

Workflow convention, review loop, how to talk to Anton, and model routing live in the parent folder's CLAUDE.md (`../CLAUDE.md`), which loads automatically for sessions started in this repo. Repo-specific rules (done-definition, git workflow) stay below.

**Sibling repo:** `sleeper-dashboard-data` — the data store this app consumes via jsDelivr and writes snapshots into. See [Cross-repo contracts](#cross-repo-contracts-with-sleeper-dashboard-data).

---

## Self-maintenance

**This file has a hard ceiling of 25,000 bytes, enforced by `src/__tests__/claudeMdSize.test.js`.**
It is a rules-and-orientation layer, not a second README. A change that would breach the ceiling
**prunes in the same commit** — it does not raise the ceiling.

Per-file detail belongs in [docs/navigation.md](docs/navigation.md), not here: responsibilities,
data shapes, gates and floors, props and export lists. A trap specific to one module belongs in that
module's own header comment; only a trap spanning several files belongs in [Traps](#traps), itself
capped at 3,000 bytes. Nothing here records history — rows and rules state what is true now, and
`git log` holds the rest.

Keep this file current as part of every task's done-definition. If a change adds/renames/removes a
`src/` module, changes a command in `package.json`, alters a documented invariant or the factors
contract, or changes a data shape referenced here, update the relevant CLAUDE.md **or
`docs/navigation.md`** section in the **same change**. If a change adds, removes, or reclassifies a
signal/factor — a raw source, a computed `factors` entry, an ephemeral capture, or its historical coverage or reconstructable-vs-ephemeral status — update the canonical signal registry (`docs/signal-registry.md`) in the same change.

Cross-repo changes follow `../CLAUDE.md` → *Cross-repo rule*, which applies to every change.

**Reference docs state capability and mechanism, never current data availability.** Do not phrase a
claim around whether a file, family, or season is populated today, or around whether a job that
produces it has finished running — state what the code reads, through which loader/gate, and what
it renders when that read comes back empty (the graceful-absence path). Required-form example: "the
surface branches on `loaderResult.complete`; an absent or incomplete load renders
`DegradedBlock(not-yet-accruing)`." Coverage floors and cron cadence may be documented as
mechanism, never as a prediction about today's state. Scope: `CLAUDE.md`, `docs/navigation.md`,
`docs/nav/*.md`, `docs/ui.md`, `docs/architecture.md`, `docs/integrations.md`,
`docs/signal-registry.md`, `docs/cross-repo-registry.md`, and `src/` comments — not the dated
design/strategy docs. Enforced by `src/__tests__/docsAvailabilityClaims.test.js`.

---

## State and data flow

> **App state & `leagueData` shape:** App.jsx owns all domain state (see the *App.jsx owns all state* invariant); children get props or read `ProfileDataContext`. The `useState` inventory and the `leagueData` object shape live in [docs/architecture.md](docs/architecture.md) → *State management* and *leagueData assembly* — kept there to avoid drift, not duplicated here.

**`dataSeason` — the loader-season choice.** `teamContextByYear`, `gameLogsByYear`, and `nflScheduleByYear` (view-only nflverse side-loads, modelled on `advStats`; the pop-up widens the last two per season) are keyed on the most-recent season with **data**, `Object.keys(careerStats).map(Number).sort()`'s max — NOT `nflState.season`, the live NFL season. In the offseason those differ (e.g. `nflState.season` is 2026 while there is no `nflverse/gamelogs/2026.json` or `teamcontext/2026.json` yet), and loading the live season would make every future consumer of these families render as "no data" for a reason that has nothing to do with the code. Each is a `{ [year]: loaderResult }` map (initial `{}`, merged per year) — consumers must branch on `loaderResult.complete`, never on key presence, since an absent key and a resolved-but-empty year both read as "nothing there." `teamContextByYear` and `nflScheduleByYear` also carry `dataSeason + 1`, the live season, for My Team's offences and SOS and `/week`'s PACE/PROE; `gameLogsByYear` widens per season on demand.
