// @vitest-environment jsdom
// myteam-single-table.md §5.3 — in-season SHARE/SNAP through the real Portfolio: /week's own usage values,
// coloured by the league-starter pool. Fixture shaped on PortfolioWeeklyStrip.test.jsx's Fixture W.
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup } from '@testing-library/react'
import { Portfolio } from './Portfolio'
import { buildInSeasonUsage, buildLiveWeeklyUsage } from '../../utils/portfolioUsage'
import { buildSeasonUsage, playedWeeklyMapsFromResult } from '../../utils/weeklyUsage'
import { scaleCss } from '../../utils/percentileColour'
import { buildUsagePool, usagePercentiles, USAGE_POOL_MIN_WEEKS } from '../../utils/usagePercentiles'
import { parseKtcPickRows } from '../../utils/ktcPicks'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const baseRow = overrides => ({
  player_id: 'x', position: 'WR', full_name: 'X Player', age: null, years_exp: null, nfl_team: null,
  ownerTeamName: null, ktcValue: null, projectedPPG: null, ...overrides,
})
const NFL_WK5 = { season: '2026', season_type: 'regular', week: 5, season_start_date: '2026-09-09' }

// Mine: w1 (WR starter), r1 (RB starter), q1 (QB starter), w2 (WR, bench, two played weeks only).
// POOL_WR / POOL_RB: sixteen other rostered starters at each position, so a colour can be computed.
const mine = {
  w1: { position: 'WR', team: 'DAL', proj: 18, name: 'Wes Wideout' },
  r1: { position: 'RB', team: 'PHI', proj: 14, name: 'Rex Runner' },
  q1: { position: 'QB', team: 'DAL', proj: 22, name: 'Quin Passer' },
  w2: { position: 'WR', team: 'DAL', proj: 5, name: 'Walt Short' },
}
const POOL_WR = Array.from({ length: 16 }, (_, i) => `pw${i + 1}`)
const POOL_RB = Array.from({ length: 16 }, (_, i) => `pr${i + 1}`)
const spec = {
  ...Object.fromEntries(Object.entries(mine).map(([id, s]) => [id, { ...s, owner: 'My Team' }])),
  ...Object.fromEntries(POOL_WR.map(id => [id, { position: 'WR', team: 'PHI', proj: 3, name: id, owner: 'Other Team' }])),
  ...Object.fromEntries(POOL_RB.map(id => [id, { position: 'RB', team: 'DAL', proj: 3, name: id, owner: 'Other Team' }])),
}
const ids = Object.keys(spec)
const entry = id => ({ id, slot: 'Bench', full_name: spec[id].name, position: spec[id].position, team: spec[id].team, age: 25 })
const playerRows = ids.map(id => baseRow({
  player_id: id, position: spec[id].position, full_name: spec[id].name, nfl_team: spec[id].team,
  ownerTeamName: spec[id].owner, projectedPPG: spec[id].proj,
}))
const rosterTeams = [
  { rosterId: 1, teamName: 'My Team', reserve: [], starters: [], bench: Object.keys(mine).map(entry) },
  { rosterId: 2, teamName: 'Other Team', reserve: [], starters: [], bench: [...POOL_WR, ...POOL_RB].map(entry) },
]
const seasonProjections = Object.fromEntries(ids.map(id => [id, { projectedPPG: spec[id].proj }]))
const playerMap = Object.fromEntries(ids.map(id => [id, { position: spec[id].position, full_name: spec[id].name }]))

// Weekly rows: w1 3 targets of 12 DAL pass attempts, 40 of 50 snaps. r1 carries 6 of PHI's 20 and is
// targeted more than most pool backs, so his rush and target percentiles differ.
const weekRows = week => {
  const row = (team, stats) => ({ team, stats: { gp: 1, ...stats } })
  const rows = {
    TEAM_DAL: { stats: { pass_att: 12, rush_att: 40, off_snp: 50 } },
    TEAM_PHI: { stats: { pass_att: 40, rush_att: 20, off_snp: 60 } },
    w1: row('DAL', { rec_tgt: 3, off_snp: 40, tm_off_snp: 50 }),
    r1: row('PHI', { rush_att: 6, rec_tgt: 7, off_snp: 30, tm_off_snp: 60 }),
    q1: row('DAL', { rush_att: 2, off_snp: 45, tm_off_snp: 50 }),
  }
  if (week <= 2) rows.w2 = row('DAL', { rec_tgt: 2, off_snp: 20, tm_off_snp: 50 })
  POOL_WR.forEach((id, i) => { rows[id] = row('PHI', { rec_tgt: i + 1, off_snp: 10 + i * 3, tm_off_snp: 60 }) })
  POOL_RB.forEach((id, i) => { rows[id] = row('DAL', { rush_att: i + 1, rec_tgt: i === 0 ? 5 : 0, off_snp: 10 + i * 2, tm_off_snp: 50 }) })
  return rows
}
const W = { year: 2026, complete: true, failedWeeks: [], weeks: [1, 2, 3, 4].map(week => ({ week, rows: weekRows(week) })) }
const starterWeeks = [1, 2, 3, 4].map(week => ({ week, ids }))

const status = (p, d, x) => [...Array(p).fill('P'), ...Array(d).fill('D'), ...Array(x).fill('X')]
const wkStats = (from, to, stat) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, stat]))
// The Market path's live line for w1 would read 60% snaps and a 30% target share — neither matches the weekly rows.
const live = (stats, weeklyStats, team) => ({ gamesPlayed: 3, fantasyPoints: 30, team, weeklyStatus: status(3, 0, 15), stats, weeklyStats })
const liveSeasonTotals = { season: 2026, complete: true, players: {
  w1: live({ rec_tgt: 9, off_snp: 120, tm_off_snp: 200 }, wkStats(1, 3, { rec_tgt: 3 }), 'DAL'),
  w2: live({ rec_tgt: 21, off_snp: 20, tm_off_snp: 200 }, wkStats(1, 3, { rec_tgt: 7 }), 'DAL'),
  r1: live({ off_snp: 30, tm_off_snp: 200 }, {}, 'PHI'),
  q1: live({ off_snp: 180, tm_off_snp: 180 }, {}, 'DAL'),
} }
const prior = (team, weeklyStats, stats = {}) => ({ gamesPlayed: 15, fantasyPoints: 100, team, weeklyStatus: status(15, 2, 1), stats, weeklyStats })
const careerStats = { 2025: {
  w1: prior('DAL', wkStats(1, 15, { rec_tgt: 2 }), { off_snp: 900, tm_off_snp: 1000, rec_tgt: 30 }),
  w2: prior('DAL', wkStats(1, 15, { rec_tgt: 4 }), { rec_tgt: 60 }),
  r1: prior('PHI', wkStats(1, 15, { rush_att: 5 }), { rush_att: 75, off_snp: 500, tm_off_snp: 1000 }),
  q1: prior('DAL', wkStats(1, 15, { rush_att: 1 }), { rush_att: 15 }),
} }

const base = {
  playerRows, rosterTeams, seasonProjections, myTeamName: 'My Team', careerStats, playerMap,
  rosterPositions: ['QB', 'RB', 'WR', 'TE', 'BN'], scoringSettings: { rec: 1 },
  tradedPicks: [], ktcPickTable: parseKtcPickRows([]), firstLiveDraftSeason: 2027, draftRounds: 2,
  nflState: NFL_WK5, liveSeasonTotals, liveWeeklyRows: W, starterWeeks,
}

const expected = buildLiveWeeklyUsage({
  ids: Object.keys(mine), playedWeeklyMaps: playedWeeklyMapsFromResult(W, 2026, 5), starterWeeks, playerMap,
})

const rowFor = name => [...document.querySelectorAll('[data-testid="col-player"]')]
  .find(c => c.textContent.includes(name))?.closest('tr')
const cellOf = (name, key) => rowFor(name).querySelector(`[data-testid="${key}"]`)
const shareOf = (name, key) => cellOf(name, key).querySelector('[data-testid="usage-share"]')
const pctText = v => `${Math.round(v * 100)}%`

describe('My Team in-season SHARE / SNAP', () => {
  it('precondition: the prior season gives w1 a SNAP line and a SHARE value', () => {
    const w1 = buildInSeasonUsage({
      ids: ['w1'], liveRows: null, liveSeason: null, careerStats, dataSeason: 2025, playerMap, gameLogsByYear: null,
    }).get('w1')
    expect(w1.prior.snap).toBe(0.9)
    expect(w1.prior.share).not.toBeNull()
  })

  it('C1 the main values are /week\'s, coloured by league-starter rank; the grey prior line is uncoloured', () => {
    render(<Portfolio {...base} />)
    const e = expected.get('w1')
    expect(e.snap).toBeCloseTo(0.8, 9)
    expect(e.share).toBeCloseTo(0.25, 9)
    for (const [key, value, pct] of [['col-snap', e.snap, e.snapPct], ['col-share', e.share, e.sharePct]]) {
      expect(pct, key).not.toBeNull()
      const el = shareOf('Wes Wideout', key)
      expect(el.textContent, key).toBe(pctText(value))
      expect(el.dataset.pct, key).toBe(String(Math.round(pct * 100)))
      expect(el.style.backgroundColor, key).toBe(scaleCss(pct))
    }
    const sub = cellOf('Wes Wideout', 'col-snap').querySelector('[data-testid="prior-share"]')
    expect(sub).not.toBeNull()
    expect(sub.textContent).toBe('2025 90%')
    expect(sub.style.backgroundColor).toBe('')
    expect(sub.dataset.pct).toBeUndefined()
  })

  it('C2 a player under the games floor shows his value uncoloured', () => {
    render(<Portfolio {...base} />)
    expect(expected.get('w2').playedWeeks).toBeLessThan(USAGE_POOL_MIN_WEEKS)
    for (const [key, value] of [['col-share', expected.get('w2').share], ['col-snap', expected.get('w2').snap]]) {
      const el = shareOf('Walt Short', key)
      expect(el.textContent, key).toBe(pctText(value))
      expect(el.dataset.pct, key).toBeUndefined()
      expect(el.style.backgroundColor, key).toBe('')
      expect(el.className, key).toContain('text-dp-muted')
    }
  })

  it('C3 an RB is ranked on carry share; a QB has no SHARE and shows his snap share', () => {
    render(<Portfolio {...base} />)
    const r1 = expected.get('r1')
    expect(r1.share).toBeCloseTo(6 / 20, 9)
    const rb = shareOf('Rex Runner', 'col-share')
    expect(rb.textContent).toBe(pctText(r1.share))
    // the rush percentile read straight from the pool, not through buildLiveWeeklyUsage
    const maps = playedWeeklyMapsFromResult(W, 2026, 5)
    const season = buildSeasonUsage(maps, 'r1', 'RB')
    const pct = usagePercentiles(buildUsagePool({ starterWeeks, playedWeeklyMaps: maps, playerMap }), 'RB', season.usage, season.playedWeeks)
    expect(Math.round(pct.rush * 100)).not.toBe(Math.round(pct.target * 100))
    expect(rb.dataset.pct).toBe(String(Math.round(pct.rush * 100)))
    expect(cellOf('Quin Passer', 'col-share').textContent).toBe('—')
    expect(shareOf('Quin Passer', 'col-snap').textContent).toBe('90%')
  })

  it('C4 SHARE has no grey prior line', () => {
    render(<Portfolio {...base} />)
    expect(cellOf('Wes Wideout', 'col-share').querySelector('[data-testid="prior-share"]')).toBeNull()
  })

  it('C5 an incomplete weekly load reads — and keeps the SNAP grey line', () => {
    render(<Portfolio {...base} liveWeeklyRows={{ ...W, complete: false }} />)
    for (const name of ['Wes Wideout', 'Rex Runner', 'Quin Passer', 'Walt Short']) {
      for (const key of ['col-share', 'col-snap']) {
        expect(shareOf(name, key), `${name} ${key}`).toBeNull()
      }
      expect(cellOf(name, 'col-share').textContent, name).toBe('—')
      expect(cellOf(name, 'col-snap').textContent.startsWith('—'), name).toBe(true)
    }
    expect(cellOf('Wes Wideout', 'col-snap').querySelector('[data-testid="prior-share"]').textContent).toBe('2025 90%')
  })

  it('C6 the in-season legend explains the colour and drops the unsplit caption', () => {
    render(<Portfolio {...base} />)
    const legend = screen.getByTestId('starting-ten-legend').textContent
    expect(legend).toContain('A coloured share is how it ranks among this league\'s starters at his position this season')
    expect(legend).toContain(`played ${USAGE_POOL_MIN_WEEKS}`)
    expect(legend).not.toContain('not split')
  })
})
