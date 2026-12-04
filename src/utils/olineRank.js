// Team-level offensive-line ranks for the depth chart (teams/DepthChart.jsx, on both surfaces): pass
// protection (team sack rate) and run blocking (team yards before contact per carry). View-only, pure,
// never imported by projection/scoring (guarded by olineViewOnly.test.js).
//
// CR-02: reads the `TEAM_*` rows of the season totals (`team`, `pass_att`, `pass_sack`, `rush_att`,
// `rush_yd`, `rush_yac`) as Sleeper's whole-team totals, counted only in games played for that team.
// Player rows are never read, and no row is summed with another.
import { windowSeasonRows } from './marketWeekly'
import { resolvePlayerTeam } from './playerTeam'
import { isTeamAggregateId } from './teamContext'

export const PASS_PRO_MIN_DROPBACKS = 100
export const RUN_BLOCK_MIN_CARRIES = 75

const NO_DATA = Object.freeze({ value: null, volume: null, rank: null, reason: 'no-data' })

// COPY of marketWindowStats.js buildWindowStats' rates.sackRate, over one stats object. Sleeper omits
// zero-valued keys, so an absent pass_sack is 0 sacks.
export function sackRateOf(s) {
  if (!Number.isFinite(s?.pass_att)) return null
  const sacks = Number.isFinite(s.pass_sack) ? s.pass_sack : 0
  const dropbacks = s.pass_att + sacks
  return dropbacks > 0 ? sacks / dropbacks : null
}

// COPY of marketWindowStats.js buildWindowStats' rates.ybcPerAtt, over one stats object. An absent
// rush_yac is untracked, never 0 (0 would turn it into yards per carry).
export function ybcPerCarryOf(s) {
  if (!Number.isFinite(s?.rush_att) || !Number.isFinite(s.rush_yd) || !Number.isFinite(s.rush_yac)) return null
  return s.rush_att > 0 ? (s.rush_yd - s.rush_yac) / s.rush_att : null
}

// COPY of computeLeagueStanding / rankMetricsTable's rule (environment.js): entries [[team, value]] in
// the given order, stable-sorted (ascending when lowerBetter, else descending), rank = index + 1; ties
// keep input order. → { [team]: rank }
export function rankTeams(entries, lowerBetter) {
  const ranked = [...entries].sort((a, b) => (lowerBetter ? a[1] - b[1] : b[1] - a[1]))
  const rankByTeam = {}
  ranked.forEach(([team], idx) => { rankByTeam[team] = idx + 1 })
  return rankByTeam
}

function entryFor(value, volume, floor) {
  if (value == null) return { ...NO_DATA }
  return { value, volume, rank: null, reason: volume < floor ? 'volume' : null }
}

// Ranks the eligible teams of one metric in place, entries ordered by team code. → number ranked
function rankMetric(teams, key, lowerBetter) {
  const entries = Object.keys(teams)
    .sort((a, b) => a.localeCompare(b))
    .filter(t => teams[t][key].value != null && teams[t][key].reason == null)
    .map(t => [t, teams[t][key].value])
  const ranks = rankTeams(entries, lowerBetter)
  for (const [t] of entries) teams[t][key].rank = ranks[t]
  return entries.length
}

// → null without a window; else { season, of: { passPro, runBlock }, teams: { [team]: { passPro: Entry,
// runBlock: Entry } } }, Entry = { value, volume, rank, reason: null|'volume'|'no-data' }.
export function buildLineRanks({ window, careerStats, currentSeasonTotals }) {
  if (!window) return null
  const season = window.seasons[0]
  const rows = windowSeasonRows(season, careerStats, currentSeasonTotals)
  const teams = {}
  for (const [id, row] of Object.entries(rows)) {
    if (!isTeamAggregateId(id)) continue
    const team = resolvePlayerTeam({ careerStats: { [season]: rows } }, id, season)
    if (team == null) continue
    const s = row.stats ?? {}
    // PROVISIONAL(heuristic): team sack rate and yards before contact stand in for line grades · no per-lineman grading source · a blocking grade per lineman
    const sackRate = sackRateOf(s)
    const ybc = ybcPerCarryOf(s)
    teams[team] = {
      passPro: entryFor(sackRate, sackRate == null ? null : s.pass_att + (Number.isFinite(s.pass_sack) ? s.pass_sack : 0), PASS_PRO_MIN_DROPBACKS),
      runBlock: entryFor(ybc, ybc == null ? null : s.rush_att, RUN_BLOCK_MIN_CARRIES),
    }
  }
  const of = {
    passPro: rankMetric(teams, 'passPro', true),
    runBlock: rankMetric(teams, 'runBlock', false),
  }
  return { season, of, teams }
}

// → { passPro: Entry, runBlock: Entry, of } for `abbr` (schedule-domain current code); `no-data` for a
// team without a TEAM row; null when `ranks` is null.
export function lineRankFor(ranks, abbr) {
  if (!ranks) return null
  const team = ranks.teams[abbr]
  return {
    passPro: team?.passPro ?? { ...NO_DATA },
    runBlock: team?.runBlock ?? { ...NO_DATA },
    of: ranks.of,
  }
}
