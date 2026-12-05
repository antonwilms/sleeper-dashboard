// Team-tab polish slice C — the snapshot's values, ranks and groups.
import { describe, it, expect } from 'vitest'
import { buildTeamSnapshot, SNAPSHOT_GROUPS, SNAPSHOT_FORMAT } from './teamSnapshot'
import { computeTeamSeasonMetrics } from './environment'

function team({ passPlays, plays, xpass, passEpa, rushEpa, epa, successes, secs, trips, tdTrips, points, allowed, defEpa }) {
  return {
    games: [{
      week: 1, seasonType: 'REG', opponent: 'X',
      off: {
        plays, passPlays, proePlays: 60, proeXpassSum: xpass,
        epaSum: epa, epaPlays: 60, passEpaSum: passEpa, passEpaPlays: 30, rushEpaSum: rushEpa, rushEpaPlays: 30,
        successes, successPlays: 60, rzTrips: trips, rzTdTrips: tdTrips,
        neutralSeconds: secs, neutralGaps: 20, pointsScored: points,
      },
      def: { epaSum: defEpa, epaPlays: 60, pointsAllowed: allowed },
    }],
  }
}

// DEN is the LOWEST on pace, points allowed, def EPA and points scored.
const pack = {
  complete: true,
  teams: {
    DEN: team({ plays: 60, passPlays: 36, xpass: 30, passEpa: 3, rushEpa: 6, epa: 6, successes: 40, secs: 400, trips: 5, tdTrips: 1, points: 10, allowed: 14, defEpa: -6 }),
    AAA: team({ plays: 70, passPlays: 42, xpass: 24, passEpa: 6, rushEpa: 3, epa: 3, successes: 30, secs: 600, trips: 3, tdTrips: 2, points: 24, allowed: 20, defEpa: 0 }),
    BBB: team({ plays: 50, passPlays: 25, xpass: 30, passEpa: 0, rushEpa: 0, epa: 12, successes: 20, secs: 800, trips: 4, tdTrips: 2, points: 31, allowed: 28, defEpa: 6 }),
  },
}

const EXPECTED_DEN_RANKS = {
  passEpaPerPlay: 2, proe: 2, rushEpaPerPlay: 1, epaPerPlay: 2, successRate: 1, playsPerGame: 2, pace: 1,
  rzTripsPerGame: 1, rzTdRate: 3, pointsPerGame: 3, pointsAllowedPerGame: 1, marginPerGame: 3, defEpaPerPlay: 1,
}

describe('buildTeamSnapshot', () => {
  it('N5: every tile carries the shared season value and the expected rank', () => {
    const metrics = computeTeamSeasonMetrics(pack.teams.DEN.games)
    const tiles = buildTeamSnapshot({ loaded: pack, team: 'DEN' }).groups.flatMap(g => g.tiles)
    expect(tiles.map(t => t.id)).toEqual(SNAPSHOT_GROUPS.flatMap(g => g.metrics))
    for (const t of tiles) {
      expect(t.value, t.id).toBe(metrics[t.id])
      expect(t.rank, t.id).toBe(EXPECTED_DEN_RANKS[t.id])
      expect(t.n, t.id).toBe(3)
    }
  })

  it('N6: the groups cover exactly the planned 13 metrics, in order, each with a format', () => {
    expect(SNAPSHOT_GROUPS).toEqual([
      { id: 'passing', label: 'Passing', metrics: ['passEpaPerPlay', 'proe'] },
      { id: 'rushing', label: 'Rushing', metrics: ['rushEpaPerPlay'] },
      { id: 'offense', label: 'Offense', metrics: ['epaPerPlay', 'successRate', 'playsPerGame', 'pace'] },
      { id: 'redZone', label: 'Red zone', metrics: ['rzTripsPerGame', 'rzTdRate'] },
      { id: 'gameScript', label: 'Game script', metrics: ['pointsPerGame', 'pointsAllowedPerGame', 'marginPerGame', 'defEpaPerPlay'] },
    ])
    for (const id of SNAPSHOT_GROUPS.flatMap(g => g.metrics)) expect(typeof SNAPSHOT_FORMAT[id], id).toBe('function')
  })
})
