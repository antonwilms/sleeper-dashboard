import { describe, it, expect } from 'vitest'
import { buildInSeasonUsage, usageShareKind, buildLiveWeeklyUsage } from './portfolioUsage'
import { buildSeasonUsage, buildTeamAggregates, buildWeeklyUsageTrend } from './weeklyUsage'
import { buildUsagePool, usagePercentiles } from './usagePercentiles'

// Fixture M's usage inputs (Portfolio.test.jsx): w1 live share 9/30 = 30%, live snap 60%, live games 3/3;
// prior games-played share 30/90 = 33%, season-total share 30/120 = 25%, prior snap 90%, prior games 15/17.
const W = (p, d = 0) => [...Array(p).fill('P'), ...Array(d).fill('D'), ...Array(18 - p - d).fill('X')]
const weeks = (from, to, stat) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, stat]))

const playerMap = { w1: { position: 'WR' }, w2: { position: 'WR' }, q1: { position: 'QB' } }
const liveRows = {
  w1: { gamesPlayed: 3, fantasyPoints: 54, team: 'DAL', weeklyStatus: W(3), stats: { rec_tgt: 9, off_snp: 120, tm_off_snp: 200 }, weeklyStats: weeks(1, 3, { rec_tgt: 3 }) },
  w2: { gamesPlayed: 3, fantasyPoints: 60, team: 'DAL', weeklyStatus: W(3), stats: { rec_tgt: 21 }, weeklyStats: weeks(1, 3, { rec_tgt: 7 }) },
  q1: { gamesPlayed: 3, fantasyPoints: 60, team: 'DAL', weeklyStatus: W(3), stats: { off_snp: 60, tm_off_snp: 60 }, weeklyStats: {} },
}
const careerStats = {
  2025: {
    w1: { gamesPlayed: 10, fantasyPoints: 160, team: 'DAL', weeklyStatus: W(15, 2), stats: { off_snp: 900, tm_off_snp: 1000, rec_tgt: 30 }, weeklyStats: weeks(1, 15, { rec_tgt: 2 }) },
    w2: { gamesPlayed: 10, fantasyPoints: 140, team: 'DAL', weeklyStatus: W(17), stats: { rec_tgt: 90 }, weeklyStats: { ...weeks(1, 15, { rec_tgt: 4 }), ...weeks(16, 17, { rec_tgt: 15 }) } },
  },
}
const args = { ids: ['w1', 'q1'], liveRows, liveSeason: 2026, careerStats, dataSeason: 2025, playerMap, gameLogsByYear: null }

describe('buildInSeasonUsage (T25)', () => {
  it('live is the live season; prior is the games-played share of the data season, not the season-total one', () => {
    const w1 = buildInSeasonUsage(args).get('w1')
    expect(w1.live).toMatchObject({ played: 3, missed: 0 })
    expect(w1.live.share).toBeCloseTo(0.3, 3)
    expect(w1.live.snap).toBeCloseTo(0.6, 3)
    expect(w1.prior).toMatchObject({ played: 15, missed: 2 })
    expect(w1.prior.share).toBeCloseTo(30 / 90, 3) // 33%; the season-total share would be 25%
    expect(w1.prior.snap).toBeCloseTo(0.9, 3)
  })

  it('a quarterback has no share and no snap on either side', () => {
    const q1 = buildInSeasonUsage(args).get('q1')
    expect(q1.live.share).toBeNull()
    expect(q1.live.snap).toBeNull() // live snaps 60/60 would read 100% without the position gate
  })

  it('no live rows → live: null for every id; prior still built', () => {
    const out = buildInSeasonUsage({ ...args, liveRows: null })
    expect(out.get('w1').live).toBeNull()
    expect(out.get('w1').prior.played).toBe(15)
  })

  it('a player with no row on a side has that side null', () => {
    expect(buildInSeasonUsage(args).get('q1').prior).toBeNull()
  })

  it('never mutates its inputs', () => {
    const clone = JSON.parse(JSON.stringify({ liveRows, careerStats, playerMap }))
    buildInSeasonUsage(args)
    expect({ liveRows, careerStats, playerMap }).toEqual(clone)
  })
})

// myteam-single-table.md §5.1 U2 — 16 WR and 16 RB league starters, each four played weeks, on one team; one
// quarterback; `w_low` (a WR starter) played two weeks only. RB targets run opposite to RB carries, so a
// percentile read from the wrong share kind cannot match.
const WR_IDS = Array.from({ length: 16 }, (_, i) => `wr${i + 1}`)
const RB_IDS = Array.from({ length: 16 }, (_, i) => `rb${i + 1}`)
const liveMap = {
  ...Object.fromEntries(WR_IDS.map(id => [id, { position: 'WR' }])),
  ...Object.fromEntries(RB_IDS.map(id => [id, { position: 'RB' }])),
  q9: { position: 'QB' }, w_low: { position: 'WR' },
}
const liveWeek = week => {
  const row = stats => ({ team: 'DAL', stats: { gp: 1, tm_off_snp: 60, ...stats } })
  const rows = { TEAM_DAL: { stats: { pass_att: 200, rush_att: 200 } } }
  WR_IDS.forEach((id, i) => { rows[id] = row({ rec_tgt: i + 1, off_snp: 20 + i }) })
  RB_IDS.forEach((id, i) => { rows[id] = row({ rush_att: i + 1, rec_tgt: 16 - i, off_snp: 40 - i }) })
  rows.q9 = row({ rush_att: 3, off_snp: 55 })
  if (week <= 2) rows.w_low = row({ rec_tgt: 9, off_snp: 30 })
  return { week, rows, teamAggregates: buildTeamAggregates(rows) }
}
const liveMaps = [1, 2, 3, 4].map(liveWeek)
const liveStarters = [{ week: 1, ids: [...WR_IDS, ...RB_IDS, 'q9', 'w_low'] }]
const liveArgs = { ids: ['wr5', 'rb12', 'q9', 'w_low'], playedWeeklyMaps: liveMaps, starterWeeks: liveStarters, playerMap: liveMap }

describe('buildLiveWeeklyUsage (U2)', () => {
  const pool = buildUsagePool({ starterWeeks: liveStarters, playedWeeklyMaps: liveMaps, playerMap: liveMap })
  const expected = (id) => {
    const position = liveMap[id].position
    const { usage, playedWeeks } = buildSeasonUsage(liveMaps, id, position)
    return { usage, playedWeeks, pct: usagePercentiles(pool, position, usage, playedWeeks) }
  }

  it('a WR carries /week\'s target share and its league-starter percentile', () => {
    const got = buildLiveWeeklyUsage(liveArgs).get('wr5')
    const e = expected('wr5')
    expect(got.share).toBe(e.usage.target)
    expect(got.share).toBeCloseTo(20 / 800, 9)
    expect(got.sharePct).toBe(e.pct.target)
    expect(got.sharePct).not.toBeNull()
    expect(got.snap).toBe(e.usage.snap)
    expect(got.snapPct).toBe(e.pct.snap)
    expect(got.playedWeeks).toBe(4)
  })

  it('an RB carries the rush share and the rush percentile', () => {
    const got = buildLiveWeeklyUsage(liveArgs).get('rb12')
    const e = expected('rb12')
    expect(e.pct.rush).not.toBe(e.pct.target)
    expect(got.share).toBe(e.usage.rush)
    expect(got.sharePct).toBe(e.pct.rush)
    expect(got.sharePct).not.toBeNull()
  })

  it('a quarterback has no share and keeps his snap share', () => {
    const got = buildLiveWeeklyUsage(liveArgs).get('q9')
    expect(got.share).toBeNull()
    expect(got.sharePct).toBeNull()
    expect(got.snap).toBe(expected('q9').usage.snap)
    expect(got.snap).toBeCloseTo(55 / 60, 9)
  })

  it('a player under three played weeks has values and no colour', () => {
    const got = buildLiveWeeklyUsage(liveArgs).get('w_low')
    expect(got.playedWeeks).toBe(2)
    expect(got.share).not.toBeNull()
    expect(got.snap).not.toBeNull()
    expect(got.sharePct).toBeNull()
    expect(got.snapPct).toBeNull()
  })

  it('no played weekly maps → an empty Map', () => {
    expect(buildLiveWeeklyUsage({ ...liveArgs, playedWeeklyMaps: null }).size).toBe(0)
  })
})

// U3 — copy equality; original: weeklyUsage.js buildWeeklyUsageTrend's shareKind rule.
describe('usageShareKind (U3)', () => {
  it('matches buildWeeklyUsageTrend\'s shareKind for every position', () => {
    for (const p of ['QB', 'RB', 'WR', 'TE', 'K', null]) {
      expect(usageShareKind(p), String(p)).toBe(buildWeeklyUsageTrend([], 'x', p, 0).shareKind)
    }
  })
})
