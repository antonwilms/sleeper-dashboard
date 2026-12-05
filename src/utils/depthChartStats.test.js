import { describe, it, expect } from 'vitest'
import {
  depthChartWindow, depthChartLines, depthChartWindowStats, buildStarterFacts, buildUsageSplit, olLastName,
} from './depthChartStats'
import { buildWindowStats } from './marketWindowStats'

const careerStats = { 2024: {}, 2025: {} }
const currentSeasonTotals = { season: 2026, complete: true, players: {} }

describe('depthChartStats', () => {
  it('1: the window is the live season only when it is usable, else the newest completed season', () => {
    expect(depthChartWindow({ careerStats, currentSeasonTotals, liveUsable: true })).toMatchObject({ kind: 'live', seasons: [2026] })
    expect(depthChartWindow({ careerStats, currentSeasonTotals, liveUsable: false })).toMatchObject({ kind: 'season', seasons: [2025] })
  })

  it('2: live lines need complete weekly rows for the window\'s own season', () => {
    const window = { kind: 'live', seasons: [2026] }
    const weeks = [{ week: 1, rows: { a: { stats: { gp: 1, rec: 4 } } } }]
    const lines = (liveWeeklyRows) => depthChartLines({ window, careerStats, liveWeeklyRows, scoringSettings: { rec: 1 } })
    expect(lines({ year: 2026, complete: true, weeks })).toEqual({ a: { points: 4, games: 1 } })
    expect(lines({ year: 2025, complete: true, weeks })).toBeNull()
    expect(lines({ year: 2026, complete: false, weeks })).toBeNull()
    expect(lines(null)).toBeNull()
  })

  it('3: the usage split reads Market\'s games-played share, not a season-total share', () => {
    const row = (played) => ({
      gamesPlayed: played.length,
      fantasyPoints: 0,
      team: 'DAL',
      stats: { gp: played.length, rec_tgt: 5 * played.length },
      weeklyStatus: [1, 2, 3, 4].map(w => (played.includes(w) ? 'P' : 'D')),
      weeklyStats: Object.fromEntries(played.map(w => [w, { rec_tgt: 5 }])),
    })
    const stats = { 2025: { wrA: row([1, 2]), wrB: row([1, 2, 3, 4]) } }
    const playersMap = {
      wrA: { position: 'WR', team: 'DAL', last_name: 'Alpha' },
      wrB: { position: 'WR', team: 'DAL', last_name: 'Bravo' },
    }
    const window = depthChartWindow({ careerStats: stats, currentSeasonTotals: null, liveUsable: false })
    const windowStats = depthChartWindowStats({ window, careerStats: stats, currentSeasonTotals: null, playersMap, gameLogsByYear: {} })
    const market = buildWindowStats({ window, careerStats: stats, currentSeasonTotals: null, playerMap: playersMap, gameLogsByYear: {} })
    const split = buildUsageSplit({ windowStats, playersMap, abbr: 'DAL', metric: 'tgtShare' })
    const share = split.named.find(p => p.id === 'wrA').share
    const seasonTotalShare = 10 / 30
    expect(market.get('wrA').usage.tgtShare).not.toBeCloseTo(seasonTotalShare)
    expect(share).toBe(market.get('wrA').usage.tgtShare)
    expect(share).not.toBeCloseTo(seasonTotalShare)
  })

  const splitOf = (shares) => buildUsageSplit({
    windowStats: new Map(Object.entries(shares).map(([id, v]) => [id, { usage: { tgtShare: v } }])),
    playersMap: Object.fromEntries(Object.keys(shares).map(id => [id, { position: 'WR', team: 'DAL', last_name: id }])),
    abbr: 'DAL',
    metric: 'tgtShare',
  })

  it('4: small shares are grouped, Others is the residual, players from 2% are named', () => {
    const small = splitOf({ a: 0.4, b: 0.2, c: 0.1, d: 0.03 })
    expect(small.named.map(p => p.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(small.others).toBeCloseTo(0.27)
    expect(small.scale).toBe(1)
    const many = splitOf({ a: 0.3, b: 0.2, c: 0.15, d: 0.12, e: 0.1, f: 0.06 })
    expect(many.named.map(p => p.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(many.others).toBeCloseTo(0.07)
    const over = splitOf({ a: 0.7, b: 0.6 })
    expect(over.others).toBe(0)
    expect(over.scale).toBeCloseTo(1.3)
  })

  it('N1: a deep room names eight players from 2% up', () => {
    const nine = splitOf({ a: 0.3, b: 0.15, c: 0.12, d: 0.1, e: 0.08, f: 0.06, g: 0.04, h: 0.02, i: 0.019 })
    expect(nine.named.map(p => p.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])
    expect(nine.named).toHaveLength(8)
    expect(nine.others).toBeCloseTo(1 - nine.named.reduce((t, p) => t + p.share, 0))
    const ten = splitOf(Object.fromEntries('abcdefghij'.split('').map(id => [id, 0.05])))
    expect(ten.named).toHaveLength(8)
  })

  it('N2: each metric carries its own window count; a null total and fantasy points carry none', () => {
    const usage = { tgtShare: 0.2, carryShare: 0.2, rzTgtShare: 0.2, fpShare: 0.2 }
    const windowStats = new Map([['a', { usage, totals: { rec_tgt: 74, rush_att: 12, rec_rz_tgt: null }, fp: 140 }]])
    const playersMap = { a: { position: 'WR', team: 'DAL', last_name: 'a' } }
    const count = (metric) => buildUsageSplit({ windowStats, playersMap, abbr: 'DAL', metric }).named[0].count
    expect(count('tgtShare')).toBe(74)
    expect(count('carryShare')).toBe(12)
    expect(count('rzTgtShare')).toBeNull()
    expect(count('fpShare')).toBeNull()
  })

  it('N11: games is the window\'s games played, not the share\'s basis, and null when absent', () => {
    const playersMap = { a: { position: 'WR', team: 'DAL', last_name: 'a' } }
    const entry = { usage: { tgtShare: 0.2, fpShare: 0.2 }, totals: { rec_tgt: 33 }, gp: 6, basisGp: { tgtShare: 5 } }
    const games = (stats, metric) => buildUsageSplit({ windowStats: new Map([['a', stats]]), playersMap, abbr: 'DAL', metric }).named[0].games
    expect(games(entry, 'tgtShare')).toBe(6)
    expect(games(entry, 'fpShare')).toBe(6)
    expect(games({ ...entry, gp: undefined }, 'tgtShare')).toBeNull()
  })

  const facts = (id, extra = {}) => buildStarterFacts({
    ids: [id],
    lines: null,
    windowStats: new Map([['q', { usage: { snapPct: 0.98 } }], ['w', { usage: { snapPct: 0.88 } }]]),
    playersMap: { q: { position: 'QB' }, w: { position: 'WR' }, a: { position: 'WR' }, b: { position: 'WR' }, c: { position: 'WR' } },
    playerRows: [],
    ...extra,
  }).get(id)

  it('5: a QB gets no snap figure even when the window stats carry one', () => {
    expect(facts('q').snapPct).toBeNull()
    expect(facts('w').snapPct).toBe(0.88)
  })

  it('5b: a missing dynasty score is null, never 0 and never a throw', () => {
    const playerRows = [
      { player_id: 'a', dynastyScore: null },
      { player_id: 'b', dynastyScore: { score: null } },
    ]
    for (const id of ['a', 'b', 'c']) expect(facts(id, { playerRows }).dyn).toBeNull()
  })
})

describe('olLastName', () => {
  it('shows the last name, skipping a trailing generational suffix', () => {
    expect(olLastName('Steve Avila')).toBe('Avila')
    expect(olLastName('Rob Havenstein Jr.')).toBe('Havenstein')
    expect(olLastName('Joe Smith III')).toBe('Smith')
    expect(olLastName('Jr.')).toBe('Jr.')
    expect(olLastName(null)).toBe('')
  })
})
