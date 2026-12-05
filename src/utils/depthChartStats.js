// Numbers for the offence depth-chart formation (teams/DepthChart.jsx, on both surfaces). View-only,
// pure, never imported by projection/scoring. It reuses Market's window and games-played shares
// (marketWindowStats) and the pop-up rank rail's two bases (liveSeasonLines / seasonLinesFromCareer
// through rankDual); it copies none of them.

import { availableWindows, defaultWindow, buildWindowStats } from './marketWindowStats'
import { liveSeasonLines } from './liveSeasonLog'
import { rankDual, seasonLinesFromCareer } from './weeklyRanks'
import { normalizeTeamForSchedule } from './nflStats'

// Market's default window: the live season when usable, else the newest completed season.
export function depthChartWindow({ careerStats, currentSeasonTotals, liveUsable }) {
  if (!careerStats) return null
  return defaultWindow(availableWindows({ careerStats, currentSeasonTotals, liveUsable }))
}

// { [id]: { points, games } } on the rank rail's basis for the window; null when the live window's
// weekly rows are absent, incomplete or belong to another season.
export function depthChartLines({ window, careerStats, liveWeeklyRows, scoringSettings }) {
  if (!window) return null
  if (window.kind === 'live') {
    if (liveWeeklyRows?.complete !== true || liveWeeklyRows.year !== window.seasons[0]) return null
    return liveSeasonLines(liveWeeklyRows.weeks, scoringSettings)
  }
  return seasonLinesFromCareer(careerStats?.[window.seasons[0]])
}

export function depthChartWindowStats({ window, careerStats, currentSeasonTotals, playersMap, gameLogsByYear }) {
  if (!window) return null
  // PROVISIONAL(heuristic): shares credit a traded player's weeks to his season team when the window season's gamelogs are not loaded · this view never requests them · complete gamelogs for the window season
  return buildWindowStats({ window, careerStats, currentSeasonTotals, playerMap: playersMap, gameLogsByYear })
}

// → Map<id, { position, posRank|null, points|null, age|null, snapPct|null, dyn|null }> for `ids`.
// snapPct is null for a QB whatever the data says. `dyn` is null whenever the score is not finite.
export function buildStarterFacts({ ids, lines, windowStats, playersMap, playerRows }) {
  const ranks = lines ? rankDual(lines, playersMap) : null
  const rowById = new Map((playerRows ?? []).map(r => [r.player_id, r]))
  const out = new Map()
  for (const id of ids ?? []) {
    const info = playersMap?.[id]
    const position = info?.position ?? null
    const points = lines?.[id]?.points
    const score = rowById.get(id)?.dynastyScore?.score
    out.set(id, {
      position,
      posRank: ranks?.get(id)?.posRank ?? null,
      points: Number.isFinite(points) ? points : null,
      age: info?.age ?? null,
      snapPct: position === 'QB' ? null : (windowStats?.get(id)?.usage?.snapPct ?? null),
      dyn: Number.isFinite(score) ? score : null,
    })
  }
  return out
}

// `count` is the window total shown beside the share (a WINDOW_TOTAL_KEYS key), `unit` its suffix.
// Each row also carries `games`, the window's games played.
// Fantasy points has none: windowStats.fp reads 0 for a row with no finite fantasyPoints.
export const USAGE_SPLIT_METRICS = [
  { id: 'tgtShare', label: 'Targets', count: 'rec_tgt', unit: 'tgt' },
  { id: 'carryShare', label: 'Carries', count: 'rush_att', unit: 'car' },
  { id: 'rzTgtShare', label: 'RZ targets', count: 'rec_rz_tgt', unit: 'RZ tgt' },
  { id: 'fpShare', label: 'Fantasy points', count: null, unit: null },
]
export const USAGE_SPLIT_MIN_SHARE = 0.02 // Anton-approved default 2026-12-05 (deep league).
export const USAGE_SPLIT_MAX_NAMED = 8 // Anton-approved default 2026-12-05 (deep league).

// Players on `abbr` now with a positive games-played share, biggest first; `named` is the first
// USAGE_SPLIT_MAX_NAMED at or above USAGE_SPLIT_MIN_SHARE. null when there is nobody to name.
export function buildUsageSplit({ windowStats, playersMap, abbr, metric }) {
  if (!windowStats) return null
  const countKey = USAGE_SPLIT_METRICS.find(m => m.id === metric)?.count ?? null
  const candidates = []
  for (const [id, stats] of windowStats) {
    const info = playersMap?.[id]
    if (normalizeTeamForSchedule(info?.team) !== abbr) continue
    const share = stats?.usage?.[metric]
    if (!Number.isFinite(share) || !(share > 0)) continue
    // The player's window total: matches the share's numerator except for weeks whose team is unresolved.
    const total = countKey ? stats.totals?.[countKey] : null
    const count = Number.isFinite(total) ? total : null
    // `gp` (not basisGp): games over the same season rows `totals` sums, so it is the count's basis.
    const games = Number.isFinite(stats?.gp) ? stats.gp : null
    candidates.push({ id, name: info.last_name ?? info.full_name ?? id, position: info.position ?? null, share, count, games })
  }
  candidates.sort((a, b) => b.share - a.share || String(a.id).localeCompare(String(b.id)))
  const named = candidates.filter(c => c.share >= USAGE_SPLIT_MIN_SHARE).slice(0, USAGE_SPLIT_MAX_NAMED)
  if (named.length === 0) return null
  const sum = named.reduce((a, c) => a + c.share, 0)
  // PROVISIONAL(heuristic): Others is 100% minus the named players' games-played shares · games-played shares do not partition the team's total · a per-player share of the team's season total would make it exact
  return { named, others: Math.max(0, 1 - sum), scale: Math.max(1, sum) }
}

const NAME_SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v'])

// OL label: the last name, skipping a trailing generational suffix ("Jr.", "III"). One-word names pass through.
export function olLastName(name) {
  const tokens = String(name ?? '').split(/\s+/).filter(Boolean)
  while (tokens.length > 1 && NAME_SUFFIXES.has(tokens[tokens.length - 1].toLowerCase().replace(/\./g, ''))) tokens.pop()
  return tokens.length ? tokens[tokens.length - 1] : ''
}
