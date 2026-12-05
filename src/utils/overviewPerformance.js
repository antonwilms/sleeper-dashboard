// The pop-up Overview's Performance card derivations: per-season points per game against that season's
// position tiers, and the weekly position finishes. View-only, pure, no React: never feeds projectedPPG,
// the dynasty score, a `factors` entry or a snapshot. Every rank is weeklyRanks.js's rankDual; the live
// week kinds are weeklySeasonGrid.js's buildSeasonGrid (My Team's strip).

import { rankDual, seasonLinesFromCareer } from './weeklyRanks'
import { liveSeasonLines } from './liveSeasonLog'
import { buildSeasonGrid } from './weeklySeasonGrid'
import { resolveDisplayWeeklyPoints } from './outlookConsistency'
import { regularSeasonWeeks } from './seasonPhase'

export const TIER_RANKS = [12, 24, 36]

// → { 12, 24, 36 }: the k-th highest points per game among the position's per-game-ranked players
// (the games floor is rankDual's), null when fewer than k.
export function tierCutoffs(lines, ranks, playersMap, position) {
  const perGame = Object.entries(lines ?? {})
    .filter(([id]) => playersMap?.[id]?.position === position && ranks?.get(id)?.posRankPpg != null)
    .map(([, line]) => line.points / line.games)
    .sort((a, b) => b - a)
  return Object.fromEntries(TIER_RANKS.map(k => [k, perGame[k - 1] ?? null]))
}

function seriesItem({ key, season, label, lines, ranks, playersMap, playerId, position }) {
  const line = lines?.[playerId]
  return {
    key, season, label,
    // PROVISIONAL(no-data): FP/G and total gap — no finite season points for this player · the row's fantasyPoints is not finite, or he has no live line · a scored row for that season
    fpg: line ? line.points / line.games : null,
    games: line?.games ?? null,
    total: Number.isFinite(line?.points) ? line.points : null,
    rankTotal: ranks?.get(playerId)?.posRank ?? null,
    rankPpg: ranks?.get(playerId)?.posRankPpg ?? null,
    tiers: tierCutoffs(lines, ranks, playersMap, position),
  }
}

// One item per axis season (ascending), then the live item when `live` = { season, label, lines, ranks }.
export function buildPerformanceSeries({ careerStats, playersMap, playerId, position, axisSeasons, live }) {
  const series = [...(axisSeasons ?? [])].sort((a, b) => a - b).map(season => {
    const lines = seasonLinesFromCareer(careerStats?.[season])
    return seriesItem({
      key: `s${season}`, season, label: String(season), lines, ranks: rankDual(lines, playersMap),
      playersMap, playerId, position,
    })
  })
  if (live) series.push(seriesItem({ key: 'live', ...live, playersMap, playerId, position }))
  return series
}

const PPG_STEPS = [1, 2, 5, 10]
const TOTAL_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
export const PPG_INTERVALS = 4

// The smallest step from `steps` × a power of ten that is ≥ raw; 1 when raw is not positive.
export function niceStep(raw, steps = PPG_STEPS) {
  if (!(raw > 0)) return 1
  const mag = 10 ** Math.floor(Math.log10(raw))
  return steps.find(s => s * mag >= raw - 1e-9) * mag
}

const ticksOf = (step, n) => Array.from({ length: n + 1 }, (_, i) => Number((i * step).toFixed(6)))

// The season chart's two axes, both from 0. Left: points per game over the player's values and every
// tier cutoff, 10% headroom, 1/2/5 steps. Right: season total points on the same number of intervals,
// so its ticks sit on the left axis's gridlines (finer steps keep the bars from looking short).
// → { ppg: { top, ticks }, total: { top, ticks } | null }, or null with no finite PPG value.
export function performanceAxes(series) {
  const ppgValues = series.flatMap(s => [s.fpg, ...TIER_RANKS.map(k => s.tiers[k])]).filter(Number.isFinite)
  if (ppgValues.length === 0) return null
  const ppgMax = Math.max(...ppgValues) * 1.1
  const step = niceStep(ppgMax / PPG_INTERVALS)
  const n = Math.max(1, Math.ceil(ppgMax / step - 1e-9))
  const totals = series.map(s => s.total).filter(v => Number.isFinite(v) && v > 0)
  const totalStep = totals.length ? niceStep(Math.max(...totals) / n, TOTAL_STEPS) : null
  return {
    ppg: { top: n * step, ticks: ticksOf(step, n) },
    total: totalStep == null ? null : { top: n * totalStep, ticks: ticksOf(totalStep, n) },
  }
}

export function finishBand(finish) {
  if (finish <= 12) return 'top12'
  return finish <= 24 ? 'top24' : 'rest'
}

const emptyWeek = (week, kind) => ({ week, kind, points: null, finish: null, band: null })

function playedWeek(week, points, finish) {
  return { week, kind: 'played', points, finish, band: finishBand(finish) }
}

function stripResult(weeks) {
  const played = weeks.filter(w => w.kind === 'played')
  return { status: 'ok', weeks, played: played.length, top12: played.filter(w => w.band === 'top12').length }
}

// A completed season's strip. Finishes rank the whole position, so every pool row must carry exact
// league weeks — a mixed basis is never ranked.
export function weeklyStripFromCareer({ season, seasonRows, playersMap, playerId, position }) {
  const pool = Object.entries(seasonRows ?? {})
    .filter(([id, row]) => playersMap?.[id]?.position === position && row?.gamesPlayed > 0)
    .map(([id, row]) => ({ id, row, display: resolveDisplayWeeklyPoints(row) }))
  const missing = pool.filter(p => p.display.basis !== 'league_exact').length
  if (missing > 0) return { status: 'unavailable', missing }

  const subject = seasonRows?.[playerId]
  const subjectPoints = resolveDisplayWeeklyPoints(subject).weeklyPoints
  const weeks = Array.from({ length: regularSeasonWeeks(season) }, (_, i) => {
    const week = i + 1
    const code = subject?.weeklyStatus?.[i]
    const points = subjectPoints?.[String(week)]
    if (code === 'P' && Number.isFinite(points)) {
      const lines = {}
      for (const { id, row, display } of pool) {
        const v = display.weeklyPoints?.[String(week)]
        if (row.weeklyStatus?.[i] === 'P' && Number.isFinite(v)) lines[id] = { points: v, games: 1 }
      }
      return playedWeek(week, points, rankDual(lines, playersMap).get(playerId).posRank)
    }
    if (code === 'B') return emptyWeek(week, 'bye')
    if (code === 'D') return emptyWeek(week, 'dnp')
    // PROVISIONAL(no-data): week with no recorded game · served season-totals record real byes as X; a live week whose fetch failed or that the schedule cannot place · a B code in served weeklyStatus / a successful fetch and a complete schedule
    return emptyWeek(week, 'none')
  })
  return stripResult(weeks)
}

const LIVE_KINDS = { bye: 'bye', dnp: 'dnp', unknown: 'none', projected: 'future', future: 'future' }

// The live season's strip: the week kinds are My Team's own buildSeasonGrid cells.
export function weeklyStripFromLive({
  weeklyResult, scheduleIndex, playersMap, playerId, position, playerTeam, scoringSettings,
  completedWeeks, regularWeeks,
}) {
  const grid = buildSeasonGrid({
    groups: [{ key: 'starters', players: [{ id: playerId, name: null, team: playerTeam, position }] }],
    weeklyMaps: weeklyResult.weeks, failedWeeks: weeklyResult.failedWeeks, scheduleIndex,
    projections: null, scoringSettings, currentWeek: completedWeeks + 1,
  })
  const weeks = grid[0].rows[0].cells.slice(0, regularWeeks).map(cell => {
    if (cell.kind !== 'played') return emptyWeek(cell.week, LIVE_KINDS[cell.kind])
    const entry = weeklyResult.weeks.find(w => w.week === cell.week)
    const lines = liveSeasonLines([entry], scoringSettings)
    return playedWeek(cell.week, cell.points, rankDual(lines, playersMap).get(playerId).posRank)
  })
  return stripResult(weeks)
}
