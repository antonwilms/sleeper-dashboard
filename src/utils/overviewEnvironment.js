// The pop-up Overview's Environment heatmap: his team's series metrics each season with the league rank.
// View-only, pure, no React: never feeds projection or scoring. Values and ranks (direction included)
// are environment.js's; this module only lays them out by season.

import { resolvePlayerTeam } from './playerTeam'
import { computeTeamSeasonMetrics, computeLeagueStanding, SERIES_METRICS } from './environment'
import { getTeamSeasonRows } from '../api/teamContext'

const VOID_CELL = { value: null, rank: null, n: null, shade: null }

// → { seasons, teams, traded, anyResolved, rows: [{ id, cells: [{ season, team, value, rank, n, shade }] }] }.
// A void cell has every field but `season` null. shade: 1 = league best, 0 = last.
export function buildEnvironmentHeatmap({ careerStats, teamContextByYear, playerId, envAxisSeasons }) {
  const seasons = envAxisSeasons ?? []
  const teams = seasons.map(season => resolvePlayerTeam({ careerStats }, playerId, season))
  const loaded = seasons.map(season => teamContextByYear?.[season])
  const metrics = seasons.map((_, i) => {
    if (!teams[i] || !loaded[i]?.complete) return null
    const games = getTeamSeasonRows(loaded[i], teams[i])
    return games ? computeTeamSeasonMetrics(games) : null
  })

  const rows = SERIES_METRICS.map(id => ({
    id,
    cells: seasons.map((season, i) => {
      const value = metrics[i]?.[id] ?? null
      if (value == null) return { season, team: null, ...VOID_CELL }
      const { rank, n } = computeLeagueStanding(loaded[i], id, teams[i])
      const shade = rank == null ? null : n > 1 ? (n - rank) / (n - 1) : 1
      return { season, team: teams[i], value, rank, n, shade }
    }),
  }))

  const resolved = new Set(teams.filter(t => t != null))
  return { seasons, teams, traded: resolved.size > 1, anyResolved: resolved.size > 0, rows }
}
