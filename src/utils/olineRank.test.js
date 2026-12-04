import { describe, it, expect } from 'vitest'
import { buildLineRanks, lineRankFor, rankTeams, sackRateOf, ybcPerCarryOf } from './olineRank'
import { rankMetricsTable } from './environment'
import { buildWindowStats } from './marketWindowStats'

const WINDOW = { kind: 'season', seasons: [2025] }
const teamRow = (team, stats) => [`TEAM_${team}`, { team, gamesPlayed: 12, stats }]
const playerRow = (id, team, stats) => [id, { team, gamesPlayed: 12, stats }]
const season = (...entries) => Object.fromEntries(entries)
const build = (rows) => buildLineRanks({ window: WINDOW, careerStats: { 2025: rows } })

// Enough volume to clear both floors.
const full = (sackRate, ybc) => ({
  pass_att: 400 - Math.round(sackRate * 400), pass_sack: Math.round(sackRate * 400),
  rush_att: 100, rush_yd: Math.round(ybc * 100) + 200, rush_yac: 200,
})

describe('buildLineRanks', () => {
  it('1: pass pro is the team\'s sacks over attempts plus sacks, from its own totals', () => {
    const ranks = build(season(
      teamRow('AAA', { pass_att: 380, pass_sack: 20 }),
      playerRow('qb1', 'AAA', { pass_att: 300, pass_sack: 10 }),
      playerRow('qb2', 'AAA', { pass_att: 100, pass_sack: 15 }),
    ))
    expect(ranks.teams.AAA.passPro.value).toBe(0.05)
    expect(ranks.teams.AAA.passPro.volume).toBe(400)
  })

  it('2: run block is carry-weighted from team totals', () => {
    const ranks = build(season(
      teamRow('AAA', { rush_att: 100, rush_yd: 450, rush_yac: 200 }),
      playerRow('rb1', 'AAA', { rush_att: 80, rush_yd: 400, rush_yac: 150 }),
      playerRow('rb2', 'AAA', { rush_att: 20, rush_yd: 50, rush_yac: 50 }),
    ))
    expect(ranks.teams.AAA.runBlock.value).toBe(2.5)
    expect(ranks.teams.AAA.runBlock.volume).toBe(100)
  })

  it('3: fewest sacks and most yards before contact rank first', () => {
    const ranks = build(season(
      teamRow('AAA', full(0.04, 2.9)),
      teamRow('BBB', full(0.06, 2.1)),
      teamRow('CCC', full(0.09, 2.5)),
    ))
    expect(['AAA', 'BBB', 'CCC'].map(t => ranks.teams[t].passPro.rank)).toEqual([1, 2, 3])
    expect(['AAA', 'BBB', 'CCC'].map(t => ranks.teams[t].runBlock.rank)).toEqual([1, 3, 2])
    expect(ranks.of).toEqual({ passPro: 3, runBlock: 3 })
    expect(ranks.season).toBe(2025)
  })

  it('5: a team under the volume floor keeps its value, gets no rank and is not counted', () => {
    const ranks = build(season(
      teamRow('AAA', full(0.04, 2.9)),
      teamRow('BBB', full(0.06, 2.1)),
      teamRow('CCC', full(0.09, 2.5)),
      teamRow('DDD', { pass_att: 94, pass_sack: 5, rush_att: 74, rush_yd: 400, rush_yac: 100 }),
    ))
    for (const e of [ranks.teams.DDD.passPro, ranks.teams.DDD.runBlock]) {
      expect(e.rank).toBeNull()
      expect(e.reason).toBe('volume')
      expect(e.value).not.toBeNull()
    }
    expect(ranks.teams.DDD.passPro.volume).toBe(99)
    expect(ranks.teams.DDD.runBlock.volume).toBe(74)
    expect(ranks.of).toEqual({ passPro: 3, runBlock: 3 })
  })

  it('6: each team\'s figure is its own TEAM row, whatever a traded player\'s row says', () => {
    const make = (qbx) => build(season(
      playerRow('qbX', 'AAA', qbx),
      teamRow('AAA', { pass_att: 435, pass_sack: 32 }),
      teamRow('BBB', { pass_att: 360, pass_sack: 27 }),
    ))
    for (const ranks of [make({ pass_att: 418, pass_sack: 23 }), make({ pass_att: 10, pass_sack: 9 })]) {
      expect(ranks.teams.AAA.passPro.value).toBe(32 / 467)
      expect(ranks.teams.BBB.passPro.value).toBe(27 / 387)
    }
  })

  it('7: a missing rush_yac is no-data; a missing pass_sack is zero sacks', () => {
    const ranks = build(season(
      teamRow('AAA', { rush_att: 100, rush_yd: 450 }),
      teamRow('BBB', { pass_att: 300 }),
    ))
    expect(ranks.teams.AAA.runBlock).toEqual({ value: null, volume: null, rank: null, reason: 'no-data' })
    expect(ranks.teams.BBB.passPro).toEqual({ value: 0, volume: 300, rank: 1, reason: null })
  })

  it('7: no TEAM rows reads no-data; no window reads null', () => {
    const ranks = build(season(playerRow('qb', 'AAA', { pass_att: 400, pass_sack: 10 })))
    const entry = lineRankFor(ranks, 'AAA')
    expect(entry.passPro.reason).toBe('no-data')
    expect(entry.runBlock.reason).toBe('no-data')
    expect(entry.of).toEqual({ passPro: 0, runBlock: 0 })
    expect(buildLineRanks({ window: null, careerStats: null })).toBeNull()
    expect(lineRankFor(null, 'AAA')).toBeNull()
  })

  it('7: a live window reads the live season\'s totals, not careerStats', () => {
    const ranks = buildLineRanks({
      window: { kind: 'live', seasons: [2026] },
      careerStats: { 2025: season(teamRow('AAA', { pass_att: 380, pass_sack: 20 })) },
      currentSeasonTotals: { complete: true, season: 2026, players: season(teamRow('AAA', { pass_att: 270, pass_sack: 30 })) },
    })
    expect(ranks.season).toBe(2026)
    expect(ranks.teams.AAA.passPro.value).toBe(0.1)
  })
})

describe('copied definitions', () => {
  it('4: rankTeams ranks ties and direction like environment.js rankMetricsTable', () => {
    const entries = [['AAA', 2], ['BBB', 1], ['CCC', 2], ['DDD', 3]]
    const table = (k) => ({ AAA: { [k]: 2 }, BBB: { [k]: 1 }, CCC: { [k]: 2 }, DDD: { [k]: 3 } })
    expect(rankTeams(entries, false)).toEqual(rankMetricsTable(table('proe'), ['proe']).proe)
    expect(rankTeams(entries, true)).toEqual(rankMetricsTable(table('pace'), ['pace']).pace)
    expect(rankTeams(entries, false)).toEqual({ DDD: 1, AAA: 2, CCC: 3, BBB: 4 })
  })

  it('10: sackRateOf and ybcPerCarryOf equal marketWindowStats.js buildWindowStats', () => {
    const qb = { gamesPlayed: 10, stats: { pass_att: 300, pass_sack: 21 } }
    const rb = { gamesPlayed: 10, stats: { rush_att: 150, rush_yd: 690, rush_yac: 330 } }
    const out = buildWindowStats({
      window: WINDOW, careerStats: { 2025: { qb, rb } },
      playerMap: { qb: { position: 'QB' }, rb: { position: 'RB' } },
    })
    expect(sackRateOf(qb.stats)).toBeCloseTo(out.get('qb').rates.sackRate, 12)
    expect(ybcPerCarryOf(rb.stats)).toBeCloseTo(out.get('rb').rates.ybcPerAtt, 12)
  })
})
