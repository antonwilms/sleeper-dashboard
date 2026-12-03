# D1 — Depth chart formation, shared by the team page and the player pop-up

Review depth: full — one component becomes shared by two surfaces (`/teams/:abbr?view=depth` and the pop-up), `ProfileDataContext` gains keys, and `App.jsx` wiring changes on both mount sites.

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. The change is visual: run the app from `.claude/launch.json` for the smoke check (done-definition step 6), then stop it.

## Binding (Anton 2026-12-03, verbatim)

- Proceed now. This knowingly overrides the 2026-11-29 strategy memo's "no new pop-up polish until the playoffs end".
- One offence formation component used on /teams/:abbr?view=depth AND in the pop-up — no fork. Defence and special teams keep today's card rendering behind an Offense / Defense / Special teams switch.
- Formation: LWR far left, SWR inside it, OL (LT LG C RG RT) centred on a dashed line of scrimmage, TE beside RT, RWR far right, QB behind C, RB offset beside the QB. Round headshots (PlayerHeadshot), no card boxes, no background pattern. Below md: a stacked list by position instead of the field.
- Each QB/RB/WR/TE starter shows: headshot; name + injury short code; "<POS><rank> · <total> pts" = live-season total league-scored points and the total-points position rank, on the same basis as the pop-up's rank rail; "Age <n> · <snap>% snaps · Dyn <score>" with snap share as Market computes it for the live season (no snap figure for QBs) and the dynasty score from playerRows; an owner line: "Your team" in dp-accent when the owner equals myTeamName, else the owner name muted, "Free agent" when unowned. No pill or badge for ownership. Backups below: depth number + name, plus "Your team" in accent when his. OL: headshot, last name, slot label, no stats.
- The pop-up's subject player gets a ring on his headshot (team page: no ring). No legend anywhere. No analysis or outlook text.
- Every player is clickable → onOpenPlayerDetail(id), opening/activating his pop-up tab through tabState.js (FIFO at 4); OL only when the id resolves, as today.
- Usage split under the field: a segmented control Targets / Carries / RZ targets / Fantasy points (default Targets), then one stacked bar of each player's share of the team, live season, Market's games-played basis, position colours, small shares grouped as "Others", legend row of name + %. Existing share metrics and metricGlossary labels only — "Looks share" from an earlier mockup is out.
- Placement for now: a new pop-up section §depth "Depth chart", directly after §availability, added to SECTIONS and the index. Remove the position-group depth list from AvailabilityRoleSection. D2 will later move §depth into a Team tab unchanged, so keep it self-contained.
- Degraded states carry over: no depth data → DegradedBlock(no-baseline); OL loading / not-yet-accruing / no-baseline as the team page does it. If the oline loader is not reachable from the pop-up, decide the wiring; render the chart without OL rather than block on it.

Mockup: `popup-depth-chart-R3.png` (attached to the planning chat; sample data, placeholder headshots). Only "Depth chart" downward is in scope.

## Out of scope

The tabbed pop-up, its header and fact strip (D2); new metrics; any Market change; projection/scoring; the hook `usePlayerProfile` (its `teamDepthChart` output stays computed — not refactored, just no longer read by the modal); defence/special-teams card styling; the K card's fantasy layer (stays as today, including its `yours` text — see Open question 1).

## Facts checked at planning time (2026-12-03)

- `src/components/teams/DepthChart.jsx` (216 lines) is the team page's whole depth view: fixed-width `CARD` boxes per slot (`SlotCard`, `OlCard`, `FantasyEntry`), offence row `LWR SWR [OL×5] TE RWR`, then QB, RB, then `offenceOther`/`olOther`, then defence rows and special teams, then `unplaced`. Ownership renders `yours`/owner with a `bg-dp-up/10` highlight (`FantasyEntry`, :27-53). OL status block: `oline == null` → `Loading offensive line…`; `oline.complete === false` → `DegradedBlock(not-yet-accruing)`; team absent → `DegradedBlock(no-baseline)` (:142-160). Caption testid `depth-caption` (:117-119).
- `src/utils/depthChart.js`: `buildDepthChart` sorts each slot by `compareEntries` (order asc, null last, then name, then id; :56-66, :99). `FANTASY_SLOTS` = QB RB LWR SWR RWR TE K (:29). `buildOwnerIndex(rosterTeams)` → `Map<id, teamName>` (:183-189). `buildOlSlots` entries `{ name, rank, slot, sleeperId }` (:173).
- `TeamDetail.jsx:227-256` renders `<DepthChart …>` with `abbr, playersMap, rosterTeams, myTeamName, oline, onNeedOline, onOpenPlayerDetail, liveSeason`. `App.jsx:1651-1665` mounts `TeamDetail`; `oline={olineLive}`, `onNeedOline` (`App.jsx:202-204`, effect :1338-1348).
- The pop-up cannot reach the oline today: `profileContextValue` (`App.jsx:850-873`) has no `oline`/`onNeedOline`/`rosterTeams`. `PlayerDetailTabs` receives `onOpenPlayerDetail` (`App.jsx:1686`) but does not pass it to `PlayerDetailModal` (`PlayerDetailTabs.jsx:236-241`); the modal's signature is `{ playerId, myTeamName, onCompare, onNavigateAway }` (`PlayerDetailModal.jsx:74`).
- The rank rail: in-season (`phase.lead === 'current-plus-ros'`) it uses `liveSeasonLines(liveWeeklyRows.weeks, scoringSettings)` + `rankDual(lines, playersMap)` (`PlayerDetailModal.jsx:119-125`, :141-149); otherwise `seasonLinesFromCareer(careerStats[mostRecentSeason])`. Rank column = `rankDual(...).get(id).posRank` (total points, competition ranking).
- Market's window: `availableWindows({ careerStats, currentSeasonTotals, liveUsable })` + `defaultWindow` (`marketWindowStats.js:23-43`; `Market.jsx:295-303`) → `live` when `liveUsable` else the newest completed season. Values: `buildWindowStats({ window, careerStats, currentSeasonTotals, playerMap, gameLogsByYear })` (`Market.jsx:325-329`) → `usage.snapPct`, `usage.tgtShare`, `usage.carryShare`, `usage.rzTgtShare`, `usage.fpShare` — games-played shares (`SHARES`, :60-69, loop :174-189). Market passes `gameLogsByYear` only once its window seasons settle (`Market.jsx:307-311`); the pop-up's §usage passes it raw (`docs/ui.md` §usage "Sources").
- `metricGlossary.js` `GLOSSARY`: `tgtShare` "Target share", `carryShare` "Carry share", `rzTgtShare` "Red-zone target share", `fpShare` "Fantasy point share", `snapPct` "Snap share" (:61-68). Market's DYN cell formats `String(Math.round(score))` (`factViews.js:51-53`).
- `currentSeasonTotalsIsolation.test.js:419-433`: among files calling `useProfileData(`, only `PlayerDetailModal.jsx` may mention `currentSeasonTotals`; :411-417 checks `profileContextValue` passes it raw and never mentions `liveSeasonUsable`. → the new pop-up section must be **props-only** (no `useProfileData`).
- `marketWindowStatsViewOnly.test.js` forbids `App.jsx` and the pipeline files from importing `marketWindowStats`/`marketWeekly`/`marketMetrics`. → all window math stays in components/utils, never in `App.jsx`.
- `olineViewOnly.test.js:31-35` forbids pipeline files importing `nflOline|depthChart` (regex needs the quote right after the name).
- Section-id lists are pinned in three tests: `PlayerDetailModal.environment.test.jsx:152`, `.usageAvailability.test.jsx:137`, `.gameLogDistribution.test.jsx:166`. The old depth list is tested at `.usageAvailability.test.jsx:239-250`.
- No position colour tokens exist in `src/index.css` `@theme` (dp tokens :193-273). Tailwind's default `md` (48rem) is not overridden.
- `playersMap[id].age` exists (`App.jsx:1042`). `TAB_CAP = 4` (`App.jsx:82`); `openPlayerDetail` → `addTab`/`setActiveTab` (`App.jsx:149-152`).
- `defenceWeeklyByYear` loads eagerly once `careerStats`, `nflState` and `leagueData` exist (`App.jsx:1219-1231`), so `selectLiveWeekly(defenceWeeklyByYear, nflState)` is available on the team page too.

## Design decisions (fixed)

- **DD1 One component tree.** `teams/DepthChart.jsx` stays the single entry point for both surfaces. Its offence view renders a new `teams/OffenceFormation.jsx`; the usage split is a new `teams/UsageSplit.jsx`. Only `DepthChart.jsx` imports either. The pop-up gets a props-only wrapper `dp/DepthSection.jsx` (card + title + team resolution) that renders `DepthChart`. No second formation anywhere.
- **DD2 One window per render, Market's default.** `window = careerStats ? defaultWindow(availableWindows({ careerStats, currentSeasonTotals, liveUsable })) : null`. In season that is the live season ("2026 so far"); when the live season is not usable it is the newest completed season — Market's own fallback. Every number on the chart (points, rank, snaps, shares) reads this one window, and the caption names it (`window.label`). Recorded deviation from the binding's "live season": out of season there is no live season, and Market falls back the same way.
- **DD3 Points/rank on the rail's basis.** `live` window → `liveSeasonLines(liveWeeklyRows.weeks, scoringSettings)` only when `liveWeeklyRows?.complete === true && liveWeeklyRows.year === window.seasons[0]`, else `null`; `season` window → `seasonLinesFromCareer(careerStats[window.seasons[0]])`. Ranks = `rankDual(lines, playersMap)`, field `posRank`. These are the exact two bases the rail uses (in-season and off-season). Two accepted divergences from the rail, whose live switch is `seasonPhase(...).lead === 'current-plus-ros'` (`PlayerDetailModal.jsx:118`), not `liveUsable`: (a) transient — in season before `currentSeasonTotals` is usable, the chart shows last season while the rail shows live; it resolves when the load lands. (b) **Playoffs — Anton 2026-12-03 chose option A:** through `season_type 'post'`, until `careerStats` gains the season, `liveUsable` stays true, so the chart keeps the season just played (live lines) while the rail shows the prior season. Recorded deviation from the binding's "same basis as the pop-up's rank rail"; do not align the switch. Test 15 runs in the regular season, where both agree.
- **DD4 Snaps and shares from `buildWindowStats`** for the DD2 window, `playerMap = playersMap`, `gameLogsByYear` passed **raw** (the §usage precedent; no load requests from this view). `snapPct` for RB/WR/TE starters only; QB never shows a snap figure.
- **DD5 Owners** from `buildOwnerIndex(rosterTeams)` (unchanged). `rosterTeams == null` (not loaded) → no owner line at all, never "Free agent".
- **DD6 Pop-up wiring through the context and props.** `profileContextValue` gains `rosterTeams: leagueData?.rosterTeams ?? null`, `oline: olineLive`, `onNeedOline` (+ deps `olineLive`, `onNeedOline`). `PlayerDetailModal` destructures them and passes everything `DepthSection` needs as props (DepthSection never calls `useProfileData` — see the isolation test). `PlayerDetailTabs` passes `onOpenPlayerDetail` to the modal; the modal passes it on. `DepthChart` already calls `onNeedOline?.()` on mount, so opening the pop-up's §depth triggers the same one-shot load as the team page. Missing `oline` (undefined in a test context) is treated as `null` → the OL status block shows `Loading offensive line…` and the rest of the chart renders.
- **DD7 Team page wiring.** `App.jsx` passes `TeamDetail` five new props — `currentSeasonTotals`, `liveUsable={liveSeasonUsable}`, `liveWeeklyRows={selectLiveWeekly(defenceWeeklyByYear, nflState)}`, `scoringSettings={leagueData?.scoringSettings ?? null}`, `gameLogsByYear` — and `TeamDetail` forwards them plus `careerStats` and `playerRows` (both already props) to `DepthChart`. The depth view still renders before `careerStats` exists (D6 of team-depth-chart.md stands): `window == null` → stat lines read `—`, usage split omitted.
- **DD8 Unit switch.** View-local `useState('offense')` inside `DepthChart`, a three-button segmented control `Offense / Defense / Special teams` (testids `dc-unit-offense|defense|special`, `aria-pressed`). Offense = formation + today's `offenceOther`/`olOther` cards (unchanged rendering) + usage split. Defense = today's `defenceRows`. Special teams = today's K/P/LS row + `stOther`. The `unplaced` card renders under whichever view is active, as today at the bottom.
- **DD9 Layout: one DOM, CSS areas.** No duplicate trees (tests rely on unique testids). Add to `src/index.css`, after `@utility bg-dp-bye-hatch`, a plain class:
  ```css
  /* Depth-chart formation (teams/OffenceFormation.jsx). One DOM: a stacked list below md, the field from md. */
  .dc-formation { display: grid; grid-template-columns: 1fr; row-gap: 16px;
    grid-template-areas: "qb" "rb" "lwr" "swr" "rwr" "te" "ol"; }
  @media (width >= 48rem) { .dc-formation { column-gap: 12px; row-gap: 20px;
    grid-template-columns: 1fr 1fr 3fr 1fr 1fr;
    grid-template-areas: "lwr . ol te rwr" ". swr qb . ." ". . . rb ."; } }
  ```
  Each slot block sets `style={{ gridArea: '<area>' }}`. The `ol` area holds the five OL items in a `flex justify-between` row (wraps below md). The dashed line of scrimmage is one absolutely positioned `hidden md:block` element (`border-t border-dashed border-dp-border-raised`, `left-0 right-0`, `pointer-events-none`) at the starters' headshot centre line; OL headshots get a top margin so their centres sit on it. Slot blocks are `flex flex-row items-start gap-3 text-left` below md and `md:flex-col md:items-center md:text-center` from md. Below md each block also shows its slot code (`md:hidden`, mono 10px muted) since there is no field. No card boxes, no background pattern; the field sits in one `bg-dp-card-quiet border border-dp-border rounded-[12px]` panel.
- **DD10 Headshots.** `PlayerHeadshot` (`dp/SleeperImages.jsx`), `shapeClass` default round. Starters `sizeClass="w-9 h-9 md:w-12 md:h-12"`; OL `sizeClass="w-8 h-8"`; backups none. Subject ring: wrapper `span` with `ring-2 ring-dp-text rounded-full` and `data-subject="true"` only when `entry.id === subjectId`; team page passes no `subjectId`.
- **DD11 Starter block** (QB/RB/LWR/SWR/RWR/TE slots; testids keep `dc-slot-<code>` on the block and `dc-player-<id>` on every name button, starter and backup):
  - line 1: name button (`text-[13px] font-semibold text-dp-text`) + injury short code (`injuryShort`, unchanged `dc-injury-<id>` chip with its title).
  - line 2 `dc-rank-<id>`: `${position}${posRank} · ${points.toFixed(1)} pts` (position = `playersMap[id].position`); no line for the player in `lines` (or `lines == null`) → `—`, never `0 pts`.
  - line 3 `dc-meta-<id>`: parts joined ` · `: `Age ${age}` (`Age —` if null); `${Math.round(snapPct*100)}% snaps` for RB/WR/TE (`— snaps` when null; omitted entirely for QB); `Dyn ${Math.round(score)}` where `score = row?.dynastyScore?.score` from the `playerRows` row with that `player_id`; `Dyn —` whenever `score` is not finite — absent row (`playerRows` is relevance-gated), `dynastyScore: null`, or `score: null`. Never `Dyn 0` for a missing score.
  - line 4 `dc-owner-<id>`: `Your team` (`text-dp-accent`) when `myTeamName != null && owner === myTeamName`; owner name (`text-dp-muted`) when owned by someone else; `Free agent` (`text-dp-muted`) when unowned; omitted when `rosterTeams == null`.
  - backups: `<depth n> <name button>` (`n` = index + 1, 11.5px muted), plus ` Your team` in `text-dp-accent` when his. No other backup stats.
  - empty slot: slot code + `—`.
- **DD12 OL block** (`dc-slot-LT` … `dc-slot-RT` kept): headshot (only when `sleeperId` resolves; else the neutral placeholder via `PlayerHeadshot playerId={null}`), last name (`name.split(' ').slice(-1)[0]`), slot label below. A resolved entry's name is a button `dc-ol-<sleeperId>`; unresolved stays text `dc-ol-unmapped`. Formation shows the rank-1 starter only; OL backups are not shown in the formation (they stay reachable on nflverse; noted, not built). OL status (loading / not-yet-accruing / no-baseline) renders in the `ol` area exactly as today's three branches, same copy.
- **DD13 No depth data → `DegradedBlock(no-baseline)`.** In `DepthChart`: when every list in `buildDepthChart`'s result (`slots`, `generic`, `other`, `unplaced`) is empty → `<DegradedBlock kind="no-baseline">No depth chart for {abbr}.</DegradedBlock>` instead of the switch and views. In `DepthSection`: `teamPageCode(player.team) == null` (FA, stale, null) → `<DegradedBlock kind="no-baseline">No depth chart — not on an NFL team.</DegradedBlock>`.
- **DD14 Caption** (`depth-caption`, kept): `Sleeper depth order` + (OL state present ? ` · OL via nflverse, as of ${olState.date}` : '') + (window ? ` · ${window.label}` : '').
- **DD15 Usage split** (`teams/UsageSplit.jsx`, Offense view only, under the formation; omitted when `window == null`):
  - control: four buttons, labels exactly `Targets`, `Carries`, `RZ targets`, `Fantasy points`, metric ids `tgtShare`, `carryShare`, `rzTgtShare`, `fpShare`; default `tgtShare`; testids `dc-usage-tab-<id>`, `aria-pressed`. View-local `useState`.
  - right-aligned caption: `${GLOSSARY[id].label} · ${window.label}`, `title={GLOSSARY[id].definition}`.
  - data: `buildUsageSplit` (below). `null` → `<DegradedBlock kind="no-baseline">No {GLOSSARY[id].label.toLowerCase()} for {abbr} in {window.label}.</DegradedBlock>`.
  - bar: one row, `h-2.5 rounded-full overflow-hidden flex gap-[2px]`; segment `dc-usage-seg-<id>` width `share / scale * 100%`; colour = position token (DD16); the subject's segment uses `bg-dp-up` (pop-up only, matches the mockup); Others `dc-usage-others` `bg-dp-slate`.
  - legend row: per named player `dc-usage-legend-<id>`: swatch + last name + `${Math.round(share*100)}%`; then `Others ${Math.round(others*100)}%` when `others > 0`.
- **DD16 Position colours.** New `@theme` tokens in `src/index.css` beside the dp block: `--color-dp-pos-qb: #a78bfa; --color-dp-pos-rb: #2dd4bf; --color-dp-pos-wr: #64748b; --color-dp-pos-te: #a3a33a;` — literal class map `{ QB: 'bg-dp-pos-qb', RB: 'bg-dp-pos-rb', WR: 'bg-dp-pos-wr', TE: 'bg-dp-pos-te' }` in `UsageSplit.jsx` (no interpolated class names). Values are a starting point; Anton judges them in the visual check.
- **DD17 Others is a residual.** Games-played shares do not partition the team (each player's denominator is only the weeks he played), so `others = max(0, 1 − Σ named shares)` and `scale = max(1, Σ named shares)`. This is honest arithmetic but not a measured "rest of team" — tag it (see Provisional tags).

## 1. `src/utils/depthChartStats.js` (new, pure, view-only)

Header: view-only, never imported by projection/scoring; reuses Market's window and the rail's bases, copies nothing. Imports: `availableWindows`, `defaultWindow`, `buildWindowStats` from `./marketWindowStats`; `liveSeasonLines` from `./liveSeasonLog`; `rankDual`, `seasonLinesFromCareer` from `./weeklyRanks`; `normalizeTeamForSchedule` from `./nflStats`.

```js
export function depthChartWindow({ careerStats, currentSeasonTotals, liveUsable }) // DD2 → window | null
export function depthChartLines({ window, careerStats, liveWeeklyRows, scoringSettings }) // DD3 → lines | null
export function depthChartWindowStats({ window, careerStats, currentSeasonTotals, playersMap, gameLogsByYear }) // DD4 → Map | null (window null → null)
// → Map<id, { position, posRank|null, points|null, age|null, snapPct|null, dyn|null }> for `ids`.
// snapPct is null for QB regardless of data (DD11). dyn from playerRows' dynastyScore.score.
export function buildStarterFacts({ ids, lines, windowStats, playersMap, playerRows })
export const USAGE_SPLIT_METRICS = [
  { id: 'tgtShare', label: 'Targets' }, { id: 'carryShare', label: 'Carries' },
  { id: 'rzTgtShare', label: 'RZ targets' }, { id: 'fpShare', label: 'Fantasy points' },
]
export const USAGE_SPLIT_MIN_SHARE = 0.05
export const USAGE_SPLIT_MAX_NAMED = 5
// Players on `abbr` now (normalizeTeamForSchedule(playersMap[id].team) === abbr) with a finite
// windowStats usage[metric] > 0, sorted desc (ties by id); named = the first MAX_NAMED with share ≥
// MIN_SHARE. → { named: [{ id, name /* last_name ?? full_name ?? id */, position, share }], others, scale } | null
// (null when windowStats is null or named is empty).
export function buildUsageSplit({ windowStats, playersMap, abbr, metric })
```

`buildStarterFacts` computes `rankDual(lines, playersMap)` once per call when `lines` is non-null.

## 2. `src/components/teams/OffenceFormation.jsx` (new)

Props `{ chart, ol, olStatus, facts, owners, ownersKnown, myTeamName, subjectId, onOpen }` where `chart` = `buildDepthChart` result, `ol` = `buildOlSlots` result or `null` (when the OL status block applies), `olStatus` = the status element or `null`, `facts` = `buildStarterFacts` Map, `ownersKnown = rosterTeams != null`. Renders the DD9 grid (`data-testid="dc-formation"`, `className="dc-formation relative …"`), slots per DD11/DD12. Areas: `lwr`→`LWR`, `swr`→`SWR`, `rwr`→`RWR`, `te`→`TE`, `qb`→`QB`, `rb`→`RB`, `ol`→ the five OL items or `olStatus`. Only the formation's QB/RB/WR/TE blocks carry the fantasy layer; no K here.

## 3. `src/components/teams/UsageSplit.jsx` (new)

Props `{ windowStats, playersMap, abbr, window, subjectId }`. DD15–DD17. Testid on the root `dc-usage`.

## 4. `src/components/teams/DepthChart.jsx` (edit)

- New props (defaults keep old callers working): `subjectId = null, careerStats = null, currentSeasonTotals = null, liveUsable = false, liveWeeklyRows = null, scoringSettings = null, gameLogsByYear = null, playerRows = null`.
- Memos: `window`, `lines`, `windowStats` (via §1), `facts` for the formation's starter + backup ids of QB/RB/LWR/SWR/RWR/TE.
- DD13 empty check first; then caption (DD14), the unit switch (DD8), the active view, `unplaced`.
- Offense view = `<OffenceFormation …/>` + today's `offenceOther`/`olOther` row + `<UsageSplit …/>`. Today's offence rows (`wrOrder`, OL cards, QB/RB rows, `:181-191`) are removed; `OlCard` is deleted (the formation renders OL). `SlotCard`, `FantasyEntry`, `Backups`, `OlOtherCard`, `plainCard`, `otherCard` stay for defence/ST/other/unplaced, unchanged.
- OL status: compute today's three branches once (`:142-160`) and hand the element to the formation's `ol` area.
- Header comment: say the offence view is the shared formation (both surfaces), defence/ST keep the cards.

## 5. `src/components/teams/TeamDetail.jsx` (edit)

Accept and forward DD7's five props; pass `careerStats` and `playerRows` to `DepthChart`. No `subjectId`.

## 6. `src/components/dp/DepthSection.jsx` (new, props-only)

Props `{ playerId, team, playersMap, rosterTeams, myTeamName, playerRows, careerStats, currentSeasonTotals, liveUsable, liveWeeklyRows, scoringSettings, gameLogsByYear, oline, onNeedOline, onOpenPlayerDetail, liveSeason }`. Renders the section card body: title `Depth chart` (`text-[13px] font-semibold text-dp-text`, the card's only heading), then `abbr = teamPageCode(team)` → DD13 degraded, or `<DepthChart abbr={abbr} subjectId={playerId} oline={oline ?? null} … />`. Must not call `useProfileData` (header comment says why: the isolation test, and D2 moves it unchanged). **The file must not contain the substring `useProfileData(` anywhere, comments included** — `currentSeasonTotalsIsolation.test.js:430` classifies consumers by that text, and this file names `currentSeasonTotals`. Write the comment as e.g. "props-only; reads no context".

## 7. `src/components/dp/PlayerDetailModal.jsx` (edit)

- `SECTIONS`: insert `{ id: 'depth', label: 'Depth chart' }` after `availability`; update the comment's order list ("nine sections").
- Signature adds `onOpenPlayerDetail = () => {}`.
- Destructure `rosterTeams`, `oline`, `onNeedOline` from `useProfileData()`; drop `teamDepthChart` from the `usePlayerProfile` destructure.
- New `<section id="depth" data-section-id="depth" ref={setSectionRef} className="scroll-mt-4 px-7 pb-6">` directly after the `§availability` section (`:789-801`), wrapping `bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]` around `<DepthSection …/>` with `team={player.team}`, `liveUsable={liveUsable}` (the existing memo, :190-193), `liveSeason={nflState?.season ? parseInt(nflState.season, 10) : null}`.
- `<AvailabilityRoleSection>` loses `teamDepthChart` and `position` props.

## 8. `src/components/dp/AvailabilityRoleSection.jsx` (edit)

Delete the depth block (`:71-95`), the `teamDepthChart`/`position` params, and the now-unused `DegradedBlock` import if unused. Header comment: games-played grid only; the depth chart moved to `§depth` (`dp/DepthSection.jsx`).

## 9. `src/components/dp/PlayerDetailTabs.jsx` (edit)

Pass `onOpenPlayerDetail={onOpenPlayerDetail}` to `<PlayerDetailModal>` (`:236-241`).

## 10. `src/App.jsx` (edit)

- `profileContextValue`: add `rosterTeams: leagueData?.rosterTeams ?? null`, `oline: olineLive`, `onNeedOline` with a one-line comment (view-only, for §depth); deps add `olineLive`, `onNeedOline`. Must not mention `liveSeasonUsable` (isolation test).
- `<TeamDetail>`: DD7's five props.
- Nothing else; no new state.

## 11. `src/index.css` (edit)

DD9's `.dc-formation` block; DD16's four tokens.

## 12. `src/context/ProfileDataContext.jsx` (comment only)

Twenty-one keys; name the three new ones (view-only, `§depth`).

## Provisional tags

- `depthChartStats.js` `buildUsageSplit` and the `UsageSplit.jsx` Others render: `// PROVISIONAL(heuristic): Others is 100% minus the named players' games-played shares · games-played shares do not partition the team's total · a per-player share of the team's season total would make it exact`
- `depthChartStats.js` `depthChartWindowStats`: `// PROVISIONAL(heuristic): shares credit a traded player's weeks to his season team when the window season's gamelogs are not loaded · this view never requests them · complete gamelogs for the window season`

Paste `grep -rn "PROVISIONAL(" src/` into the hand-back.

## Tests

Every test names its defect and red step; Session 2 shows each red, then restores.

New `src/utils/depthChartStats.test.js`:
1. **window** — asserts `depthChartWindow` returns `{ kind: 'live', seasons: [2026] }` when `liveUsable` and the 2025 season window otherwise; fails if the window ignores `liveUsable`. Red: pass `liveUsable: true` unconditionally inside the function.
2. **lines gate** — asserts live-window lines are `null` when `liveWeeklyRows.year !== 2026` or `complete !== true`; fails if a stale year's weekly rows are scored as the live season. Red: drop the `year ===` check.
3. **usage split equals Market** — fixture: a team with `wrA` who played weeks 1–2 of 4 and `wrB` all 4, served `weeklyStats`/`weeklyStatus` so `wrA`'s games-played `tgtShare` differs from his share of the season's team targets. Asserts `buildUsageSplit(...).named` share for `wrA` `===` `buildWindowStats({ window, careerStats, currentSeasonTotals, playerMap, gameLogsByYear }).get('wrA').usage.tgtShare` (Market's value, `Market.jsx:325-329`) and `!==` his season-total share (assert the fixture really differs); fails on a season-total path. Red: compute share as `stats.rec_tgt / Σ team rec_tgt` for the season.
4. **grouping** — asserts a 3% player is not named, `others = 1 − Σ named`, `scale = max(1, Σ named)`, at most 5 named; fails if small shares are listed or Others is the sum of only small shares. Red: set `USAGE_SPLIT_MIN_SHARE = 0`.
5. **QB snaps** — asserts `buildStarterFacts` gives `snapPct: null` for a QB whose window stats carry `usage.snapPct = 0.98`; fails if a QB gets a snap figure. Red: remove the QB guard.
5b. **missing dynasty score** — asserts `dyn` is `null` (renders `Dyn —`) for a `playerRows` row with `dynastyScore: null` and for one with `dynastyScore: { score: null }`, without throwing; fails on `row.dynastyScore.score` (throws) or `Math.round(null)` (prints `Dyn 0`). Red: read `row.dynastyScore.score` with no guard.

Changed `src/components/teams/DepthChart.test.jsx` (fixture gains `qb2`, a null-order `qbN`, `de` etc. as needed; insert `playersMap` keys in **reverse** depth order):
6. **depth order** — asserts in `dc-slot-QB` the starter is the order-1 player, then `2 <order-2>`, then `3 <null-order>`; fails on insertion order. Red: remove `list.sort(compareEntries)` for `slots` in `buildDepthChart`.
7. **Your team** — asserts `dc-owner-qb` is `Your team` with class `text-dp-accent`, `dc-owner-wr` is `Other Squad` (muted), an unrostered starter reads `Free agent`, a backup on My Squad shows `Your team`, and exactly the My Squad players carry `Your team`; fails if every owned player is marked. Red: `mine = owner != null`.
8. **owner unknown** — with `rosterTeams={null}` no `dc-owner-*` renders; fails if unloaded rosters read as Free agent. Red: default owners to `Free agent` when `rosterTeams` is null.
9. **clicks** — clicking a starter `dc-player-qb`, a backup `dc-player-qb2`, and a resolvable OL `dc-ol-mapped` calls `onOpenPlayerDetail` with `'qb'`, `'qb2'`, `'mapped'`; `dc-ol-unmapped` is not a button. Fails if any is dead or passes a name. Red: remove the backup button's `onClick`.
10. **QB has no snap figure** — `dc-meta-qb` does not match `/snaps/`; `dc-meta-wr` does (`88% snaps` from a fixture `snapPct` 0.88). Red: remove the QB branch in the meta line.
11. **no ring on the team page** — with no `subjectId`, no element has `data-subject`. Red: default `subjectId` to the QB starter's id.
12. **unit switch** — default shows `dc-formation` and `dc-usage`, no `dc-slot-LDE`; after clicking `dc-unit-defense`, `dc-slot-LDE` and `dc-generic-DL` render and `dc-formation` does not; `dc-unit-special` shows `dc-slot-K`. Fails if defence leaks into Offense or the switch does nothing. Red: render all views regardless of state. (Existing tests 14 and 15 click `dc-unit-defense` first; existing 16 and 17 (`DepthChart.test.jsx:58-69`) change their OL name assertions from `Oline Leftie` to the DD12 last name `Leftie` (16: `getByText('Leftie')` in `dc-slot-LT`; 17: `dc-ol-unmapped` textContent `Leftie`, and `queryByRole('button', { name: 'Leftie' })` null) — the "Sleeper OL names appear nowhere" and mapped-click assertions stay; existing 18 changes `yours` → `Your team` for the QB, and drops the defender assertions that moved to this test.)
13. **caption and OL states** — existing 19 updated to DD14's text; the three OL branches still render with their copy, inside `dc-formation`; with `oline: null` the WR/QB/RB/TE blocks still render. Red: return early from the formation when `oline == null`.
14. **no depth data** — `abbr="BUF"` with no BUF players renders `NO BASELINE` / `No depth chart for BUF.` and no `dc-unit-*`. Red: drop the DD13 check.

New `src/components/dp/PlayerDetailModal.depth.test.jsx` (fixture modelled on `PlayerDetailModal.seasonPhase.test.jsx`: in-season `nflState`, `liveWeeklyRows` year 2026 complete, `currentSeasonTotals` 2026 `complete: true`, `careerStats` with 2025; `wr1` DAL `LWR` order 1, a DAL QB, `wr2` NYG. The fixture must make `wr1`'s 2025 total-points rank and points **differ** from his live ones — e.g. WR2 live, WR1 in 2025 — so the red step bites):
15. **rank and points equal the rail** — asserts `dc-rank-wr1` text equals `` `WR${rail rank} · ${points} pts` `` where rail rank is the `rail-rank-tot` cell in wr1's rail row and points = `liveSeasonLines(liveWeeklyRows.weeks, scoringSettings).wr1.points.toFixed(1)`; fails on a different basis. Red: in `depthChartLines`, return `seasonLinesFromCareer(careerStats[2025])` for the live window.
16. **ring on the subject only** — exactly one `[data-subject="true"]`, inside `dc-slot-LWR`'s wr1 headshot; the DAL QB has none. Red: set the ring on every starter.
17. **§depth placement** — `section#depth` exists and directly follows `section#availability` in DOM order; the index has `Depth chart`. Fails if placed elsewhere or missing from `SECTIONS`. Red: move the JSX after `§environment`.
18. **availability has no depth list** — inside `section#availability`, no text `/Depth chart/` and no `No depth chart data`; fails if the old list still renders. Red: restore the block. (Replaces `.usageAvailability.test.jsx:239-250`; delete those two tests.)
19. **FA player** — a subject with `team: null` renders `No depth chart — not on an NFL team.` in §depth. Red: skip the `teamPageCode` check.
20. **OL not wired** — context without `oline` renders `Loading offensive line…` and the formation's starters. Red: pass `oline` through without the `?? null` and gate the formation on it.

Changed section-id lists: `PlayerDetailModal.environment.test.jsx:152`, `.usageAvailability.test.jsx:137`, `.gameLogDistribution.test.jsx:166` gain `'depth'` after `'availability'`. Red: remove the `SECTIONS` entry → all three fail.

`src/components/dp/PlayerDetailTabs.test.jsx`:
21. **tab threading** — rendering the tabs with a context whose subject has a DAL depth chart, clicking a teammate's `dc-player-<id>` calls the shell's `onOpenPlayerDetail` with that id; fails if the modal never receives the prop. Red: remove the prop from `PlayerDetailTabs.jsx`. (FIFO/activation is `tabState.js`'s existing `addTab` tests; unchanged.)

New `src/__tests__/depthChartShared.test.js` (source-level):
22. **no fork** — asserts `TeamDetail.jsx` and `dp/DepthSection.jsx` both import `DepthChart` from `teams/DepthChart` (resolved path), that `OffenceFormation` and `UsageSplit` are imported only by `teams/DepthChart.jsx` among `src/**/*.jsx` (non-test), and that the string `dc-formation` appears in exactly one non-test `.jsx` file (`teams/OffenceFormation.jsx`); fails on a fork. Red: copy `OffenceFormation.jsx` to `dp/` and import the copy in `DepthChart`'s place from `DepthSection.jsx`.
23. **view-only** — `src/utils/depthChartStats.js` imports nothing in `olineViewOnly.test.js`'s PIPELINE; extend that test's regex to `(nflOline|depthChart|depthChartStats)` so pipeline files cannot import it. Red: add `import { buildUsageSplit } from './depthChartStats'` to `src/utils/momentum.js` temporarily (a named import — a bare side-effect `import '…'` has no `from` and the regex would not see it).

`src/__tests__/currentSeasonTotalsIsolation.test.js` must stay green unchanged (it enforces DD6's props-only wrapper).

## Docs (same change)

- `docs/ui.md`: pop-up body list → nine sections with `§depth` after `§availability`, one paragraph for `§depth` (formation, window rule DD2/DD3, owners, ring, usage split, degraded paths, oline via context); `§availability` loses its depth sentence; `/teams/:abbr` "Tabs and the Depth chart view" paragraph → the formation + unit switch + usage split, no "fixed-width cards" for offence.
- `docs/nav/components.md`: rows for `teams/DepthChart.jsx` (props), new `teams/OffenceFormation.jsx`, `teams/UsageSplit.jsx`, `dp/DepthSection.jsx`; `teams/TeamDetail.jsx` extra props; `dp/PlayerDetailModal.jsx` "nine sections" + `onOpenPlayerDetail`; `dp/AvailabilityRoleSection.jsx` (grid only).
- `docs/nav/utils.md`: row for `depthChartStats.js`.
- `docs/navigation.md` `ProfileDataContext.jsx` row and Patterns item 2: twenty-one keys.
- Mechanism wording only (`docsAvailabilityClaims.test.js`).
- No `docs/cross-repo-registry.md` change: CR-35's app side is `dataStore.js`'s `isValidOline`, untouched. No signal-registry change (no new signal).

## Copied definitions

None. Window, lines, ranks and shares are imported (`marketWindowStats`, `liveSeasonLog`, `weeklyRanks`).

## Done-definition notes

`npm test`, `npm run lint`, `npm run build` clean. Smoke: `/teams/LA?view=depth` (formation, switch, usage split, no ring) and a pop-up for a WR (`§depth` after `§availability`, ring on him, click a teammate → his tab opens and activates, a 5th open evicts the oldest), plus a phone-width check of the stacked list. Report what was seen. No data-repo backlog expected.

## Plan review (2026-12-03, full, opus)

Five flags (log: `.claude/reviews/popup-depth-chart-d1.plan-reviewer.md`). Applied: OL-name tests 16/17 now named (test 12 note); test 23's red step is a named import; §6 forbids the `useProfileData(` substring in `DepthSection.jsx`; DD11 `Dyn —` for any non-finite score + test 5b. Playoff-window divergence: Anton chose option A (DD3 (b)). No `full` trigger added; depth unchanged.

## Open questions for Anton (not blocking)

1. The K card on Special teams keeps today's `yours` text and highlight (binding: today's card rendering). Change it to `Your team` for consistency? One-line follow-up.
2. OL backups are not shown in the formation (the mockup shows starters only). Fine?

## Later slices

- **D2** (depends on D1 verified): tabbed pop-up (Overview / Game log / Usage / Team / Model), header and fact strip; moves `§depth` (`dp/DepthSection.jsx`) into the Team tab unchanged.

## Fix pass 1

From implementation-reviewer (full, on a475690..064cc95; log `.claude/reviews/popup-depth-chart-d1.implementation-reviewer.md`) and Session 2's hand-back judgment item. Session 1 triage: all three fixed here. Touch only the files named; leave everything else in 064cc95 as is.

1. **Render-site tag (FLAG [invariant]).** `src/components/teams/UsageSplit.jsx`: directly above the named-segment map (`dc-usage-seg-<id>`, ~:52) add, as a JSX comment, the same text as `depthChartStats.js:30`: `PROVISIONAL(heuristic): shares credit a traded player's weeks to his season team when the window season's gamelogs are not loaded · this view never requests them · complete gamelogs for the window season`. One tag covers the segments and the legend percentages (same values); do not touch the Others tag.
2. **UsageSplit component tests (FLAG [untested]).** New `src/components/teams/UsageSplit.test.jsx`, rendering `UsageSplit` directly with a hand-built `windowStats` Map (`usage.tgtShare`/`carryShare` per id), `playersMap` on `KC`, `window = { kind: 'live', seasons: [2026], label: '2026 so far' }`:
   - a. **metric control** — asserts the default caption is `Target share · 2026 so far` with `dc-usage-tab-tgtShare` `aria-pressed="true"`, and after clicking `dc-usage-tab-carryShare` the caption is `Carry share · 2026 so far`, that tab is pressed, and a player's legend % changes from his target share to his carry share; fails if the control is dead or the caption ignores the metric. Red: make the tab `onClick` a no-op.
   - b. **no data** — with `windowStats = new Map()` renders `NO BASELINE` and `No target share for KC in 2026 so far.`, no `dc-usage-seg-*`; fails if an empty split renders an empty bar or crashes. Red: delete the `split == null` branch.
   - c. **subject segment** — with `subjectId='wrA'` only `dc-usage-seg-wrA` has class `bg-dp-up`, other segments carry their position class (`bg-dp-pos-wr` / `bg-dp-pos-rb`); with no `subjectId` no segment has `bg-dp-up`; fails if the subject is not distinguished or every segment is. Red: ignore `subjectId` in the colour function (always position colour).
   - d. **Others** — a fixture whose named shares sum below 1 renders `dc-usage-others` and legend text `Others <n>%` with `n = Math.round((1 − Σ named) × 100)`; a fixture whose named shares sum to ≥ 1 renders no `dc-usage-others`; fails if Others shows at 0% or is missing when positive. Red: drop the `others > 0` guard.
3. **OL suffixes (Session 2 judgment item; DD12 said "last name" but specified the last word).** Add to `src/utils/depthChartStats.js`:
   ```js
   const NAME_SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v'])
   // OL label: the last name, skipping a trailing generational suffix ("Jr.", "III"). One-word names pass through.
   export function olLastName(name)
   ```
   (tokens split on whitespace; drop trailing tokens whose lower-cased, period-stripped form is in the set while more than one token remains; return the last remaining token; `null`/empty → `''`). `OffenceFormation.jsx:115` uses `olLastName(entry.name)` instead of `name.split(' ').slice(-1)[0]`. Test in `src/utils/depthChartStats.test.js`: `'Steve Avila'` → `'Avila'`, `'Rob Havenstein Jr.'` → `'Havenstein'`, `'Joe Smith III'` → `'Smith'`, `'Jr.'` → `'Jr.'`, `null` → `''`; fails if a suffix is shown as the last name. Red: implement as `name.split(' ').slice(-1)[0]`. Update DD12's wording in `docs/ui.md` / `docs/nav/utils.md` only if they quote the old rule (one clause).

Done-definition: `npm test`, `npm run lint`, `npm run build` (the >500 kB chunk warning is pre-existing: a475690 builds 882.7 kB, 064cc95 893.0 kB — Session 1 checked). Each new test shown red with its named red step, then restored. Commit on `main` as one commit, not pushed. Hand back the SHA, files touched, deviations, and per test: assertion / defect / red step / seen red.

## Verification

- Implementation: 064cc95 (Session 2, sonnet). Fix pass 1: 7071553 (fix-applier).
- implementation-reviewer, full (opus, high) on a475690..064cc95: 2 flags — [invariant] missing render-site PROVISIONAL tag in `UsageSplit.jsx` → fixed (FP1.1); [untested] `UsageSplit` component behaviour → fixed (FP1.2, tests a–d). Session 2 judgment item: OL "Jr." labels → fixed (FP1.3, `olLastName`).
- Fix-pass re-review, light (sonnet) on 064cc95..7071553: no flags. (The reviewer overwrote the full-review log with the fix-pass log; the full review's flags are recorded above and in Fix pass 1.)
- Checks at 7071553: npm test 211 files / 3909 pass · lint 0 problems · build clean apart from the >500 kB chunk warning, pre-existing (Session 1 built a475690: 882.7 kB; 064cc95: 893.0 kB).
- Session 2 deviations, accepted: section-id list red step substituted (drop §depth's `data-section-id`; the SECTIONS removal is caught by test 17); test 23 lives in `olineViewOnly.test.js`'s PIPELINE loop; test 20 red = remove `?? null` and gate the formation on `oline`; backups inside the starter's text column; `[text-align:inherit]` on name buttons; section-test titles "nine entries"; a non-QB non-skill starter (FB in RB slot) reads `— snaps`.
- Smoke (Session 2, preview): `/teams/LA?view=depth` formation, caption, line of scrimmage aligned, switch, usage split, no ring; pop-up §depth after §availability, ring on the subject, chart rank matched the rail (WR87), teammate clicks open/activate tabs, 5th evicts the oldest; 375 px stacked list in order. Not judged: whether it looks good (Anton).
- Noted for Anton, not defects: Sleeper gives IR players no depth slot (Nacua absent from the LA field yet leads its split); phone-width pop-up wraps rank lines and scrolls sideways because of §environment; ring only on starters; most OL headshots fall back to the placeholder; open questions 1–2 above.
- Playoff-window divergence from the rail: accepted by Anton 2026-12-03 (DD3 (b)).

## Open-item decisions (Anton 2026-12-04)

- K card "yours" → "Your team": goes into D2's plan.
- A "Not on the depth chart" line for injured-reserve skill players (no Sleeper depth slot): goes into D2's plan.
- OL backups stay off the field.

Signed off by Anton 2026-12-04
