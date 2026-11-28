// @vitest-environment jsdom
// myteam-single-table.md §5.2 U4 — copy equality. Original: useWeeklyDecision.js's weekly-map shape (:169) and
// played-week cut (:215–218), which weeklyUsage.js's playedWeeklyMapsFromResult restates for My Team. Both
// sides run over one set of Sleeper weekly rows: /week through the real hook, My Team through App's real
// producer (defenceLoadPlan → loadDefenceWeeklyRows, which filters the rows) into buildLiveWeeklyUsage.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useWeeklyDecision } from '../hooks/useWeeklyDecision'
import { loadDefenceWeeklyRows } from '../api/defenceWeekly'
import { defenceLoadPlan } from '../utils/opponentStrength'
import { playedWeeklyMapsFromResult } from '../utils/weeklyUsage'
import { buildLiveWeeklyUsage, usageShareKind } from '../utils/portfolioUsage'

const { getWeeklyStatRows, getWeeklyProjectionRows } = vi.hoisted(() => ({
  getWeeklyStatRows: vi.fn(() => Promise.resolve({})),
  getWeeklyProjectionRows: vi.fn(() => Promise.resolve({})),
}))
vi.mock('../api/sleeperStats', () => ({ getWeeklyStatRows, getWeeklyProjectionRows }))

const { getMatchups } = vi.hoisted(() => ({ getMatchups: vi.fn(() => Promise.resolve([])) }))
vi.mock('../api/sleeper', () => ({ getMatchups }))

afterEach(() => {
  vi.clearAllMocks()
})

const WR_IDS = Array.from({ length: 16 }, (_, i) => `wr${i + 1}`)
const RB_IDS = Array.from({ length: 16 }, (_, i) => `rb${i + 1}`)
const teamOf = i => (i % 2 === 0 ? 'DAL' : 'PHI')
const playerMap = {
  ...Object.fromEntries(WR_IDS.map(id => [id, { position: 'WR' }])),
  ...Object.fromEntries(RB_IDS.map(id => [id, { position: 'RB' }])),
  qb1: { position: 'QB' }, k1: { position: 'K' }, ol1: { position: 'OL' },
}

// Weeks 1–4: every starter plays, with per-week counts that differ by player and by week.
function rowsFor(week) {
  const rows = {
    TEAM_DAL: { stats: { pass_att: 30 + week, rush_att: 25 + week, off_snp: 60 + week } },
    TEAM_PHI: { stats: { pass_att: 36 + week, rush_att: 22 + week, off_snp: 62 + week } },
    k1: { team: 'DAL', stats: { gp: 1, off_snp: 5, tm_off_snp: 60 + week } },
    ol1: { team: 'PHI', stats: { gp: 1, off_snp: 62, tm_off_snp: 62 + week } },
    qb1: { team: 'DAL', stats: { gp: 1, rush_att: week, off_snp: 55 + week, tm_off_snp: 60 + week } },
  }
  WR_IDS.forEach((id, i) => {
    rows[id] = { team: teamOf(i), stats: { gp: 1, rec_tgt: i + week, rec: 1, off_snp: 20 + i + week, tm_off_snp: 60 + week } }
  })
  RB_IDS.forEach((id, i) => {
    rows[id] = { team: teamOf(i), stats: { gp: 1, rush_att: i * 2 + week, rec_tgt: 16 - i, off_snp: 45 - i + week, tm_off_snp: 60 + week } }
  })
  return rows
}
// Week 5 is the in-progress week: counting it would move every share.
function inProgressRows() {
  const rows = rowsFor(5)
  rows.TEAM_DAL = { stats: { pass_att: 500, rush_att: 500 } }
  rows.TEAM_PHI = { stats: { pass_att: 500, rush_att: 500 } }
  for (const [id, row] of Object.entries(rows)) {
    if (!id.startsWith('TEAM_')) rows[id] = { team: row.team, stats: { ...row.stats, rec_tgt: 99, rush_att: 99, off_snp: 1, tm_off_snp: 100 } }
  }
  return rows
}

const ids = ['wr7', 'rb10', 'qb1']
const starterWeeks = [1, 2, 3, 4].map(week => ({ week, ids: [...WR_IDS, ...RB_IDS, 'qb1'] }))
const myTeam = {
  starterSlots: ids,
  starters: [
    { id: 'wr7', position: 'WR', team: 'DAL', full_name: 'W Seven' },
    { id: 'rb10', position: 'RB', team: 'PHI', full_name: 'R Ten' },
    { id: 'qb1', position: 'QB', team: 'DAL', full_name: 'Q One' },
  ],
  bench: [], taxi: [],
}
// Stable identities across renders, as App.jsx passes them.
const hookArgs = {
  season: 2026, currentWeek: 5, myTeam, rosterPositions: ['WR', 'RB', 'QB'], scoringSettings: {},
  careerStats: { 2025: {} }, defenceAllowed: null, playerMap, starterWeeks,
}

describe('My Team and This Week show the same usage', () => {
  it('U4 share, snap and their league-starter percentiles match for a WR, an RB and a QB', async () => {
    getWeeklyStatRows.mockImplementation((s, w) => Promise.resolve(w <= 4 ? rowsFor(w) : inProgressRows()))

    const hook = renderHook(() => useWeeklyDecision(hookArgs))
    await waitFor(() => expect(hook.result.current.loading).toBe(false))

    const entry = defenceLoadPlan({ dataSeason: 2025, nflState: { season: '2026', season_type: 'regular', week: 5 } })
      .find(e => e.season === 2026)
    const result = await loadDefenceWeeklyRows({ ...entry, playerMap })
    expect(result.complete).toBe(true)
    expect(result.weeks.map(w => w.week)).toEqual([1, 2, 3, 4])

    const mine = buildLiveWeeklyUsage({
      ids, playedWeeklyMaps: playedWeeklyMapsFromResult(result, 2026, 5), starterWeeks, playerMap,
    })

    const rows = [...hook.result.current.lineup.starters, ...hook.result.current.lineup.bench]
    let numericPcts = 0
    for (const id of ids) {
      const kind = usageShareKind(playerMap[id].position)
      const row = rows.find(r => r.player_id === id)
      const weekPct = hook.result.current.usagePctByPlayer[id]
      const got = mine.get(id)
      if (kind == null) {
        expect(got.share, `${id} share`).toBeNull()
        expect(got.sharePct, `${id} sharePct`).toBeNull()
      } else {
        expect(row.usage[kind], `${id} week share`).not.toBeNull()
        expect(got.share, `${id} share`).toBeCloseTo(row.usage[kind], 9)
        if (weekPct[kind] == null) expect(got.sharePct, `${id} sharePct`).toBeNull()
        else expect(got.sharePct, `${id} sharePct`).toBeCloseTo(weekPct[kind], 9)
      }
      expect(got.snap, `${id} snap`).toBeCloseTo(row.usage.snap, 9)
      if (weekPct.snap == null) expect(got.snapPct, `${id} snapPct`).toBeNull()
      else expect(got.snapPct, `${id} snapPct`).toBeCloseTo(weekPct.snap, 9)
      numericPcts += [got.sharePct, got.snapPct].filter(v => typeof v === 'number').length
    }
    expect(numericPcts).toBeGreaterThan(0)
  })
})
