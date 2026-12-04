// popup-overview-d2b — test 11 (unit half): the heatmap's numbers are environment.js's own.
import { describe, it, expect } from 'vitest'
import { buildEnvironmentHeatmap } from './overviewEnvironment'
import { computeTeamSeasonMetrics, computeLeagueStanding, SERIES_METRICS } from './environment'

const game = (neutralSeconds, successes) => ({
  week: 1, seasonType: 'REG',
  off: {
    plays: 60, passPlays: 30, proePlays: 60, proeXpassSum: 28, neutralSeconds, neutralGaps: 20,
    successes, successPlays: 60, rzTrips: 3, rzTdTrips: 1,
  },
  def: {},
})
const league = (a, b, c) => ({ NYJ: { games: [a] }, DEN: { games: [b] }, MID: { games: [c] } })
const careerStats = { 2024: { p: { team: 'NYJ' } }, 2025: { p: { team: 'DEN' } }, 2026: { p: { team: 'DEN' } } }
const teamContextByYear = {
  2024: { complete: true, teams: league(game(600, 30), game(500, 20), game(700, 40)) },
  2025: { complete: true, teams: league(game(900, 50), game(400, 10), game(700, 30)) },
  2026: { complete: false, teams: league(game(600, 30), game(500, 20), game(700, 40)) },
}

describe('buildEnvironmentHeatmap (11)', () => {
  const out = buildEnvironmentHeatmap({ careerStats, teamContextByYear, playerId: 'p', envAxisSeasons: [2024, 2025, 2026] })

  it("every non-void cell is computeTeamSeasonMetrics / computeLeagueStanding for that season's team", () => {
    expect(out.rows.map(r => r.id)).toEqual(SERIES_METRICS)
    for (const row of out.rows) {
      for (const [i, season] of [2024, 2025].entries()) {
        const team = careerStats[season].p.team
        const loaded = teamContextByYear[season]
        const { rank, n } = computeLeagueStanding(loaded, row.id, team)
        expect(row.cells[i], `${row.id} ${season}`).toMatchObject({
          season, team, value: computeTeamSeasonMetrics(loaded.teams[team].games)[row.id], rank, n,
          shade: (n - rank) / (n - 1),
        })
      }
      expect(row.cells[2], `${row.id} incomplete`).toEqual({ season: 2026, team: null, value: null, rank: null, n: null, shade: null })
    }
    expect(out).toMatchObject({ traded: true, anyResolved: true, teams: ['NYJ', 'DEN', 'DEN'] })
  })

  it('shades the fastest team brightest on pace', () => {
    const pace = out.rows.find(r => r.id === 'pace')
    expect(pace.cells[1]).toMatchObject({ value: 20, rank: 1, shade: 1 })
  })
})
