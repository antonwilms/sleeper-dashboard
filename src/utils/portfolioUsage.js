// My Team's in-season usage lines (myteam-m1-live-season.md §3.1). View-only, pure: never feeds
// projection, scoring, snapshots or `factors`. Imports `buildWindowStats` (./marketWindowStats),
// `buildAvailabilityGrid` (./availabilityGrid), `buildSeasonUsage` (./weeklyUsage) and `buildUsagePool` /
// `usagePercentiles` (./usagePercentiles) only — buildInSeasonUsage's SHARE is Market's games-played share
// (CR-34 keys), used in both phases: in season live + prior; out of season the prior line only.
// In season the SHARE/SNAP main value is This Week's (buildLiveWeeklyUsage), not Market's.
import { buildWindowStats } from './marketWindowStats'
import { buildAvailabilityGrid } from './availabilityGrid'
import { buildSeasonUsage } from './weeklyUsage'
import { buildUsagePool, usagePercentiles } from './usagePercentiles'

/**
 * @param {{ ids: Iterable<string>, liveRows: object|null, liveSeason: number|null, careerStats: object|null,
 *   dataSeason: number|null, playerMap: object|null, gameLogsByYear: object|null }} args
 * @returns {Map<string, { live: UsageLine|null, prior: UsageLine|null }>}
 * UsageLine = { weeks: Array<'P'|'D'|'B'|'X'>|null, played: number|null, missed: number|null,
 *               share: number|null, snap: number|null }
 */
export function buildInSeasonUsage({ ids, liveRows, liveSeason, careerStats, dataSeason, playerMap, gameLogsByYear }) {
  const hasLive = liveRows != null && Number.isFinite(liveSeason)
  const priorRows = Number.isFinite(dataSeason) ? (careerStats?.[dataSeason] ?? null) : null

  const liveStats = hasLive
    ? buildWindowStats({
      window: { id: 'live', kind: 'live', seasons: [liveSeason] }, careerStats,
      currentSeasonTotals: { season: liveSeason, complete: true, players: liveRows }, playerMap, gameLogsByYear,
    })
    : null
  const priorStats = priorRows != null
    ? buildWindowStats({
      window: { id: String(dataSeason), kind: 'season', seasons: [dataSeason] }, careerStats,
      currentSeasonTotals: null, playerMap, gameLogsByYear,
    })
    : null

  const line = (rows, stats, season, id, position) => {
    const row = rows?.[id]
    const entry = stats?.get(id)
    if (row == null && entry == null) return null
    const weeks = Array.isArray(row?.weeklyStatus)
      ? buildAvailabilityGrid({ [season]: rows }, id, [season]).rows[0].weeks
      : null
    return {
      weeks,
      played: weeks ? weeks.filter(w => w === 'P').length : null,
      missed: weeks ? weeks.filter(w => w === 'D').length : null,
      share: position === 'RB' ? (entry?.usage.carryShare ?? null)
        : position === 'WR' || position === 'TE' ? (entry?.usage.tgtShare ?? null) : null,
      snap: position === 'RB' || position === 'WR' || position === 'TE' ? (entry?.usage.snapPct ?? null) : null,
    }
  }

  const out = new Map()
  for (const id of ids) {
    const position = playerMap?.[id]?.position
    out.set(id, {
      live: hasLive ? line(liveRows, liveStats, liveSeason, id, position) : null,
      prior: priorRows != null ? line(priorRows, priorStats, dataSeason, id, position) : null,
    })
  }
  return out
}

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
