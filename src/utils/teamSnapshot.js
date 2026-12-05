// Team-tab snapshot (team-tab polish slice C): one team, one season, every Environment metric as a
// value plus its league rank. VIEW-ONLY — never feeds projection or dynasty scoring
// (src/__tests__/teamContextViewOnly.test.js guards the pipeline side). One derivation shared with
// the Overview heatmap: computeTeamSeasonMetrics for values, computeLeagueStanding for ranks.
import { getTeamSeasonRows } from '../api/teamContext'
import { resolvePlayerTeam, eraTeam } from './playerTeam'
import { normalizeTeamForSchedule } from './nflStats'
import {
  computeTeamSeasonMetrics, computeLeagueStanding, deriveDataSeason, SERIES_METRICS, SERIES_METRIC_META,
} from './environment'

/**
 * Which season and team the snapshot shows. The live branch keys on `dataSeason + 1` (the season App
 * loads), reading the player's CURRENT Sleeper team; otherwise the newest completed season on
 * `envAxisSeasons` with a resolved team and a complete load.
 * @returns {{ season: number, team: string, live: boolean } | null}  `team` is the era-accurate teamcontext key
 */
export function pickSnapshotSeason({ careerStats, teamContextByYear, playerId, envAxisSeasons, currentTeam }) {
  const dataSeason = deriveDataSeason(careerStats)
  if (dataSeason != null) {
    const liveSeason = dataSeason + 1
    const loaded = teamContextByYear?.[liveSeason]
    if (loaded?.complete === true) {
      const team = eraTeam(normalizeTeamForSchedule(currentTeam), liveSeason)
      if (team != null && getTeamSeasonRows(loaded, team) != null) return { season: liveSeason, team, live: true }
    }
  }
  for (let i = envAxisSeasons.length - 1; i >= 0; i--) {
    const season = envAxisSeasons[i]
    const team = resolvePlayerTeam({ careerStats }, playerId, season)
    if (team == null) continue
    const loaded = teamContextByYear?.[season]
    if (loaded?.complete !== true || getTeamSeasonRows(loaded, team) == null) continue
    return { season: Number(season), team, live: false }
  }
  return null
}

export const SNAPSHOT_GROUPS = [
  { id: 'passing',    label: 'Passing',     metrics: ['passEpaPerPlay', 'proe'] },
  { id: 'rushing',    label: 'Rushing',     metrics: ['rushEpaPerPlay'] },
  { id: 'offense',    label: 'Offense',     metrics: ['epaPerPlay', 'successRate', 'playsPerGame', 'pace'] },
  { id: 'redZone',    label: 'Red zone',    metrics: ['rzTripsPerGame', 'rzTdRate'] },
  { id: 'gameScript', label: 'Game script', metrics: ['pointsPerGame', 'pointsAllowedPerGame', 'marginPerGame', 'defEpaPerPlay'] },
]

// Defense metrics where lower is better. Declared here, NOT added to environment.js's shared
// LOWER_IS_BETTER: Portfolio ranks defEpaPerPlay through rankMetricsTable and colours it with
// rank 1 = worst defence.
const DEFENSE_LOWER_IS_BETTER = new Set(['pointsAllowedPerGame', 'defEpaPerPlay'])

// Game-script ranks whose fantasy meaning cuts both ways render uncoloured.
export const NEUTRAL_RANK = new Set(['pointsAllowedPerGame', 'marginPerGame', 'defEpaPerPlay'])

const fmtEpa = v => `${v >= 0 ? '+' : ''}${v.toFixed(3)}`
const fmtOne = v => v.toFixed(1)

export const SNAPSHOT_FORMAT = {
  ...Object.fromEntries(SERIES_METRICS.map(id => [id, SERIES_METRIC_META[id].format])),
  epaPerPlay: fmtEpa,
  passEpaPerPlay: fmtEpa,
  rushEpaPerPlay: fmtEpa,
  defEpaPerPlay: fmtEpa,
  playsPerGame: fmtOne,
  pointsPerGame: fmtOne,
  pointsAllowedPerGame: fmtOne,
  rzTripsPerGame: fmtOne,
  marginPerGame: v => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`,
}

export const VOLUME_NOTE = {
  pointsAllowedPerGame: '1st = fewest allowed: a stingy defense means fewer shootouts, so less catch-up passing.',
  marginPerGame: '1st = biggest winning margin: teams that lead run more late, which helps backs and costs receivers volume.',
  defEpaPerPlay: '1st = the most efficient defense: fewer shootouts and less catch-up passing for his offense.',
}

/**
 * @param {{ loaded: {teams:object}, team: string }} args  a complete teamContext season and an era-accurate team
 * @returns {{ groups: Array<{id:string, label:string, tiles: Array<{id:string, value:number|null, rank:number|null, n:number|null, median:number|null}>}> }}
 */
export function buildTeamSnapshot({ loaded, team }) {
  const metrics = computeTeamSeasonMetrics(getTeamSeasonRows(loaded, team))
  const tile = id => {
    const value = metrics[id] ?? null
    if (value == null) return { id, value, rank: null, n: null, median: null }
    const { median, rank, n } = computeLeagueStanding(
      loaded, id, team, DEFENSE_LOWER_IS_BETTER.has(id) ? { lowerIsBetter: true } : undefined)
    return { id, value, rank, n, median }
  }
  return {
    groups: SNAPSHOT_GROUPS.map(g => ({ id: g.id, label: g.label, tiles: g.metrics.map(tile) })),
  }
}
