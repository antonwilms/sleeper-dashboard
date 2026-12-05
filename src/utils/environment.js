// dp-v2 Slice 4c — Environment section pure helpers. First rendering consumer anywhere in src/ of
// the teamcontext `off.*`/`def.*` shape (CR-10) — no fixture exists for it, so every field name
// and expression below was verified directly against the served
// nflverse/teamcontext/2025.json (ARI, week 1: plays 61, passPlays 37, proePlays 61,
// proePassPlays 37, proeXpassSum 36.561, stored proe 0.007).
//
// PROE is a DIFFERENCE, not the ratio proeXpassSum ÷ proePlays alone (that's the *expected* pass
// rate, ~0.57). The denominator is proePlays, NOT the also-present proePassPlays: 37/61 − 36.561/61
// = +0.0072 matches the stored proe; 37/61 − 36.561/37 = −0.3816 does not.
//
// Every value sums components across REG weeks only, then divides — never sums a stored rate
// (CR-10's rule), and never includes POST (a Super Bowl team's ~20 rows would dilute plays/points
// -per-game against a non-playoff team's 17, biasing exactly the best teams' league rank — the
// same precedent utils/gameLog.js set for the game log).
//
// Portfolio Slice D added `pointsAllowedPerGame`, `marginPerGame` and `rzTripsPerGame`.
// `def.pointsAllowed` is the family's first app-side read of that field anywhere (CR-10); it is
// summed as a counting component and divided once, and `marginPerGame` is a derived difference of
// two SUMS (pointsScored − pointsAllowed) over one denominator, never two rounded per-game values.
// All three are null unless EVERY REG game row carries the field (see sumRegDef).

import { GLOSSARY } from './metricGlossary'

const OFF_SUM_FIELDS = [
  'plays', 'passPlays', 'proeXpassSum', 'proePlays', 'neutralSeconds', 'neutralGaps',
  'successes', 'successPlays', 'rzTdTrips', 'rzTrips',
  'epaSum', 'epaPlays', 'passEpaSum', 'passEpaPlays', 'rushEpaSum', 'rushEpaPlays', 'pointsScored',
]

function sumRegOff(games) {
  const reg = (games ?? []).filter(g => g.seasonType === 'REG')
  const sums = Object.fromEntries(OFF_SUM_FIELDS.map(f => [f, 0]))
  let rzTripsRows = 0
  for (const g of reg) {
    for (const f of OFF_SUM_FIELDS) sums[f] += g.off?.[f] ?? 0
    // Presence count for rzTrips (see sumRegDef): `?? 0` alone would turn an absent field into a
    // confident 0.0 RZ TRIPS/G.
    if (Number.isFinite(g.off?.rzTrips)) rzTripsRows += 1
  }
  return { sums, games: reg.length, rzTripsRows }
}

function sumRegDef(games) {
  const reg = (games ?? []).filter(g => g.seasonType === 'REG')
  let epaSum = 0, epaPlays = 0, pointsAllowed = 0, pointsRows = 0
  for (const g of reg) {
    epaSum += g.def?.epaSum ?? 0
    epaPlays += g.def?.epaPlays ?? 0
    // Count the rows that actually carry the field. `?? 0` alone would turn an absent or renamed
    // `def.pointsAllowed` into a confident 0.0 PTS ALLOWED for all 32 teams — and a MARGIN exactly
    // equal to PTS/G — with no error and no `—`. There is no teamcontext fixture and no app-side
    // validator for `def.*`, and this is the family's first app-side read of the field, so the
    // presence count is the only thing standing between a schema change and a plausible wrong
    // number. Same reason `rzTripsPerGame` is guarded below.
    if (Number.isFinite(g.def?.pointsAllowed)) { pointsAllowed += g.def.pointsAllowed; pointsRows += 1 }
  }
  return { epaSum, epaPlays, pointsAllowed, pointsRows }
}

function ratio(num, den) {
  return den > 0 ? num / den : null
}

/**
 * One team's season-level Environment metrics, REG-only, components summed then divided.
 * @param {Array<object>} games  getTeamSeasonRows(loaded, team) output (REG+POST; filtered here)
 */
export function computeTeamSeasonMetrics(games) {
  const { sums, games: gameCount, rzTripsRows } = sumRegOff(games)
  const def = sumRegDef(games)

  return {
    proe: (sums.plays > 0 && sums.proePlays > 0)
      ? (sums.passPlays / sums.plays) - (sums.proeXpassSum / sums.proePlays)
      : null,
    pace: ratio(sums.neutralSeconds, sums.neutralGaps),
    successRate: ratio(sums.successes, sums.successPlays),
    rzTdRate: ratio(sums.rzTdTrips, sums.rzTrips),
    epaPerPlay: ratio(sums.epaSum, sums.epaPlays),
    passEpaPerPlay: ratio(sums.passEpaSum, sums.passEpaPlays),
    rushEpaPerPlay: ratio(sums.rushEpaSum, sums.rushEpaPlays),
    playsPerGame: gameCount > 0 ? sums.plays / gameCount : null,
    pointsPerGame: gameCount > 0 ? sums.pointsScored / gameCount : null,
    defEpaPerPlay: ratio(def.epaSum, def.epaPlays),
    pointsAllowedPerGame: (gameCount > 0 && def.pointsRows === gameCount)
      ? def.pointsAllowed / gameCount : null,
    marginPerGame: (gameCount > 0 && def.pointsRows === gameCount)
      ? (sums.pointsScored - def.pointsAllowed) / gameCount : null,
    rzTripsPerGame: (gameCount > 0 && rzTripsRows === gameCount)
      ? sums.rzTrips / gameCount : null,
    games: gameCount,
  }
}

// The four series metrics (§4.1) — the player-detail pop-up's Environment section. Pace is
// lower-is-better — every other metric here is higher-is-better — so rank direction must branch on
// this set, never assume one direction for all four. Deliberately DIFFERENT from FILTER_METRICS
// below (dp-v2 Slice 5c) — this list carries `successRate` (not a Market filter) and lacks
// `epaPerPlay` (which is one). Do not reconcile the two into a single list.
export const SERIES_METRICS = ['proe', 'pace', 'successRate', 'rzTdRate']

// label and note come from metricGlossary.js; mode/format/field stay here.
const g = gid => ({ glossaryId: gid, label: GLOSSARY[gid].label, note: GLOSSARY[gid].definition })

// The series metrics' labels and formats, shared by the pop-up's Team-tab Environment card and the
// Overview heatmap.
export const SERIES_METRIC_META = {
  proe: {
    ...g('proe'), mode: 'signed',
    format: v => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`,
    field: '(off.passPlays ÷ off.plays) − (off.proeXpassSum ÷ off.proePlays)',
  },
  pace: {
    ...g('pace'), mode: 'scaled', domain: null,
    format: v => `${v.toFixed(1)}s`,
    field: 'Σ off.neutralSeconds ÷ Σ off.neutralGaps',
  },
  successRate: {
    ...g('successRate'), mode: 'scaled', domain: [0, 1],
    format: v => `${(v * 100).toFixed(1)}%`,
    field: 'off.successes ÷ off.successPlays',
  },
  rzTdRate: {
    ...g('rzTdRate'), mode: 'scaled', domain: [0, 1],
    format: v => `${(v * 100).toFixed(1)}%`,
    field: 'off.rzTdTrips ÷ off.rzTrips',
  },
}

// Market's four environment filters (dp-v2 Slice 5c — Team PROE/pace/off. EPA-play/RZ TD rate).
// Deliberately DIFFERENT from SERIES_METRICS above, not a subset/superset relationship worth
// reconciling: this list swaps `successRate` for `epaPerPlay`. Both lists share `LOWER_IS_BETTER`
// below, which already contains exactly `pace` and needs no change for this set.
export const FILTER_METRICS = ['proe', 'pace', 'epaPerPlay', 'rzTdRate']

const LOWER_IS_BETTER = new Set(['pace'])

function median(sortedAscending) {
  const n = sortedAscending.length
  if (n === 0) return null
  const mid = Math.floor(n / 2)
  return n % 2 === 0 ? (sortedAscending[mid - 1] + sortedAscending[mid]) / 2 : sortedAscending[mid]
}

/**
 * League-wide standing for one metric within one loaded teamContext season: every team's
 * REG-aggregated value (§4.2 — all 32 teams, the same loaded season as the value being ranked,
 * no extra fetch), the median, and `team`'s rank (1 = best; direction per LOWER_IS_BETTER).
 * @param {{teams:object}} loaded  loadTeamContext(year) result
 * @param {string} metricId  a computeTeamSeasonMetrics key
 * @param {string} team  era-accurate code to rank
 * @param {{ lowerIsBetter?: boolean }} [opts]  overrides the LOWER_IS_BETTER direction for this call only
 * @returns {{ median: number|null, rank: number|null, n: number }}
 */
export function computeLeagueStanding(loaded, metricId, team, { lowerIsBetter } = {}) {
  const teams = loaded?.teams ?? {}
  const entries = Object.entries(teams)
    .map(([abbr, t]) => [abbr, computeTeamSeasonMetrics(t.games)[metricId]])
    .filter(([, v]) => v != null)

  if (entries.length === 0) return { median: null, rank: null, n: 0 }

  const values = entries.map(([, v]) => v).sort((a, b) => a - b)
  const lowerBetter = lowerIsBetter ?? LOWER_IS_BETTER.has(metricId)
  const rankedDesc = [...entries].sort((a, b) => (lowerBetter ? a[1] - b[1] : b[1] - a[1]))
  const idx = rankedDesc.findIndex(([abbr]) => abbr === team)

  return {
    median: median(values),
    rank: idx >= 0 ? idx + 1 : null,
    n: entries.length,
  }
}

/**
 * A full-league rank table for one loaded teamContext season (dp-v2 Slice 5c) — built ONCE per
 * season regardless of how many rows/metrics consume it. `computeLeagueStanding` re-runs
 * `computeTeamSeasonMetrics` for all 32 teams on every call, which is fine for the pop-up's single
 * team-per-render use but far too expensive inside a Market filter predicate evaluated over ~600
 * rows × several metrics on every keystroke (`computeLeagueStanding` itself is left unchanged —
 * this is an additive alternative, not a replacement, and refactoring the pop-up to share this
 * table is a separate cleanup). Computes `computeTeamSeasonMetrics` exactly once per team, then
 * ranks each requested metric from that one pass, honouring `LOWER_IS_BETTER`.
 * @param {{teams:object}} loaded  loadTeamContext(year) result
 * @param {string[]} metricIds  e.g. FILTER_METRICS
 * @returns {{ [metricId:string]: { [team:string]: number } }}  1 = best; a team with a null metric
 *   for that id is absent from that metric's map (unranked), not defaulted to first/last.
 */
export function buildLeagueRankTable(loaded, metricIds) {
  return rankMetricsTable(buildTeamMetricsTable(loaded), metricIds)
}

/**
 * Ranks over an ALREADY-COMPUTED metrics table (dp-v2 / Portfolio Slice D) — the additive
 * counterpart to buildLeagueRankTable, which starts from a loaded season and recomputes.
 * Honours the same LOWER_IS_BETTER set. 1 = best; a team with a null value for a metric is absent
 * from that metric's map, never defaulted to first or last.
 * @param {ReturnType<typeof buildTeamMetricsTable>} metricsTable
 * @param {string[]} metricIds
 * @returns {{ [metricId:string]: { [team:string]: number } }}
 */
export function rankMetricsTable(metricsTable, metricIds) {
  const metricsByTeam = Object.entries(metricsTable ?? {})

  const table = {}
  for (const metricId of metricIds) {
    const entries = metricsByTeam
      .map(([abbr, m]) => [abbr, m[metricId]])
      .filter(([, v]) => v != null)
    const lowerBetter = LOWER_IS_BETTER.has(metricId)
    const ranked = [...entries].sort((a, b) => (lowerBetter ? a[1] - b[1] : b[1] - a[1]))
    const rankByTeam = {}
    ranked.forEach(([abbr], idx) => { rankByTeam[abbr] = idx + 1 })
    table[metricId] = rankByTeam
  }
  return table
}

export function ordinal(n) {
  const j = n % 10, k = n % 100
  if (k >= 11 && k <= 13) return `${n}th`
  if (j === 1) return `${n}st`
  if (j === 2) return `${n}nd`
  if (j === 3) return `${n}rd`
  return `${n}th`
}

// The latest REG week at or before `currentWeek - 1` for which `team` has a teamcontext row — per team,
// because byes differ — and that one game's margin (off.pointsScored − def.pointsAllowed), never summed.
// Moved from /week's former offences panel (myteam-m2a-offences.md D6). `team` is the era-accurate teamcontext key.
export function lastWeekMargin(loaded, team, currentWeek) {
  const games = loaded?.teams?.[team]?.games ?? []
  let row = null
  for (const g of games) {
    if (g.seasonType !== 'REG') continue
    if (g.week > currentWeek - 1) continue
    if (row == null || g.week > row.week) row = g
  }
  if (row == null) return null
  const ps = row.off?.pointsScored
  const pa = row.def?.pointsAllowed
  return { week: row.week, margin: ps != null && pa != null ? ps - pa : null }
}

/**
 * Every team's season metrics for one loaded teamContext season (dp-v2 Slice 6a — the Teams
 * index). Additive alternative to `computeLeagueStanding`/`buildLeagueRankTable`, neither of which
 * return VALUES (only a single team's rank, or a full rank table) — the index renders and sorts on
 * the metric values themselves, not ranks. One `computeTeamSeasonMetrics` call per team, same as
 * `buildLeagueRankTable`'s single pass.
 * @param {{teams:object}} loaded  loadTeamContext(year) result
 * @returns {{ [team:string]: ReturnType<typeof computeTeamSeasonMetrics> }}
 */
export function buildTeamMetricsTable(loaded) {
  const teams = loaded?.teams ?? {}
  const table = {}
  for (const [abbr, t] of Object.entries(teams)) {
    table[abbr] = computeTeamSeasonMetrics(t.games)
  }
  return table
}

/**
 * The "most-recent season with data" choice every nflverse side-load (teamContext/gameLogs/
 * schedule) keys on in App.jsx — NOT `nflState.season` (see CLAUDE.md → "dataSeason — the
 * loader-season choice"). Market re-derives this locally (`Market.jsx:372-384`); this is the
 * single shared helper so a third slice doesn't add a third copy (dp-v2 Slice 6a §2).
 * @param {object|null} careerStats
 * @returns {number|null}
 */
export function deriveDataSeason(careerStats) {
  const seasons = Object.keys(careerStats ?? {}).map(Number).sort((a, b) => b - a)
  return seasons[0] ?? null
}
