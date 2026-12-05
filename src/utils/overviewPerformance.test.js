// @vitest-environment jsdom
// popup-overview-d2b — tests 1–5: tier cutoffs, season rank and gap, weekly finishes, non-played weeks,
// the exact-basis gate.
import { describe, it, expect, afterEach } from 'vitest'
import { createElement } from 'react'
import { render, screen, cleanup } from '@testing-library/react'
import { buildPerformanceSeries, performanceAxes, weeklyStripFromCareer, weeklyStripFromLive } from './overviewPerformance'
import { rankDual, seasonLinesFromCareer } from './weeklyRanks'
import { buildRegWeekIndex } from './weeklySchedule'
import { OverviewPerformance } from '../components/dp/OverviewPerformance'
import { TIER_FILL, TIER_INK } from '../components/dp/tierScale'

afterEach(cleanup)

const pad = n => String(n).padStart(2, '0')

describe('tier cutoffs (1)', () => {
  // 40 WRs, games 8–17: total points rise with games, per-game points fall, so the two orders differ.
  const wrIds = Array.from({ length: 40 }, (_, i) => `w${pad(i)}`)
  const rows = Object.fromEntries(wrIds.map((id, i) => {
    const games = 8 + (i % 10)
    const perGame = 30 - i * 0.5 - (i % 10) * 0.1
    return [id, { gamesPlayed: games, fantasyPoints: perGame * games }]
  }))
  rows.short = { gamesPlayed: 2, fantasyPoints: 90 } // the highest per-game value, under the games floor
  for (const id of ['t1', 't2', 't3']) rows[id] = { gamesPlayed: 16, fantasyPoints: 640 }
  const thirty = Object.fromEntries(wrIds.slice(0, 30).map(id => [id, rows[id]]))
  const careerStats = { 2024: rows, 2025: thirty }
  const playersMap = {
    ...Object.fromEntries([...wrIds, 'short'].map(id => [id, { position: 'WR' }])),
    t1: { position: 'TE' }, t2: { position: 'TE' }, t3: { position: 'TE' },
  }

  const expected = season => {
    const lines = seasonLinesFromCareer(careerStats[season])
    const ranks = rankDual(lines, playersMap)
    return wrIds
      .filter(id => lines[id] && ranks.get(id).posRankPpg != null)
      .sort((a, b) => ranks.get(a).posRankPpg - ranks.get(b).posRankPpg)
      .map(id => lines[id].points / lines[id].games)
  }

  it("are the 12th/24th/36th per-game values of rankDual's per-game-ranked WRs", () => {
    const [full, short] = buildPerformanceSeries({
      careerStats, playersMap, playerId: 'w00', position: 'WR', axisSeasons: [2024, 2025], live: null,
    })
    const per = expected(2024)
    expect(per).toHaveLength(40)
    expect(full.tiers).toEqual({ 12: per[11], 24: per[23], 36: per[35] })
    expect(short.tiers).toEqual({ 12: expected(2025)[11], 24: expected(2025)[23], 36: null })
  })
})

describe('season rank and gap (2)', () => {
  const careerStats = {
    2023: { p: { gamesPlayed: 10, fantasyPoints: 150 }, q: { gamesPlayed: 16, fantasyPoints: 320 } },
    2024: { p: { gamesPlayed: 2, fantasyPoints: 60 }, q: { gamesPlayed: 16, fantasyPoints: 160 } },
    2025: { p: { gamesPlayed: 5, fantasyPoints: null }, q: { gamesPlayed: 16, fantasyPoints: 160 } },
  }
  const playersMap = { p: { position: 'WR' }, q: { position: 'WR' } }
  const series = () => buildPerformanceSeries({
    careerStats, playersMap, playerId: 'p', position: 'WR', axisSeasons: [2023, 2024, 2025], live: null,
  })

  it("carries rankDual's per-game rank, none under the games floor, and no value for a non-finite season", () => {
    const [a, b, c] = series()
    const rankPpg = s => rankDual(seasonLinesFromCareer(careerStats[s]), playersMap).get('p')?.posRankPpg ?? null
    expect(a.rankPpg).toBe(rankPpg(2023))
    expect(a.rankPpg).toBe(2)
    expect(b.fpg).toBe(30)
    expect(b.rankPpg).toBeNull()
    expect(c.fpg).toBeNull()
    expect(c.rankPpg).toBeNull()
  })

  it('renders the missing season as a dash with no point', () => {
    render(createElement(OverviewPerformance, { position: 'WR', series: series(), strip: null, stripSeason: null, stripLabel: null }))
    expect(screen.getByTestId('perf-fpg-s2025').textContent).toBe('—')
    expect(screen.queryByTestId('perf-pt-s2025')).toBeNull()
    expect(screen.getByTestId('perf-pt-s2023')).toBeTruthy()
  })
})

// A completed-season row with 18 weekly codes; `weeks` = { week: points } for the P weeks.
function exactRow(weeks, codes = {}, extra = {}) {
  const weeklyStatus = Array.from({ length: 18 }, (_, i) => codes[i + 1] ?? (weeks[i + 1] != null ? 'P' : 'X'))
  return {
    gamesPlayed: Object.keys(weeks).length,
    fantasyPoints: Object.values(weeks).reduce((s, v) => s + v, 0),
    weeklyStatus, weeklyPoints: weeks, weeklyPointsMethod: 'exact', ...extra,
  }
}

describe('weekly finishes and ties (3)', () => {
  // Eleven WRs above 20 points in weeks 3 and 4; the subject and x tie in week 3; below ranks after them.
  const above = Array.from({ length: 11 }, (_, i) => `a${pad(i)}`)
  const seasonRows = Object.fromEntries(above.map((id, i) => [id, exactRow({ 3: 40 - i, 4: 40 - i })]))
  seasonRows.subj = exactRow({ 3: 20, 4: 19 })
  seasonRows.x = exactRow({ 3: 20, 4: 20 })
  seasonRows.below = exactRow({ 3: 10, 4: 5 })
  seasonRows.te = exactRow({ 3: 99, 4: 99 })
  const playersMap = {
    ...Object.fromEntries([...above, 'subj', 'x', 'below'].map(id => [id, { position: 'WR' }])),
    te: { position: 'TE' },
  }
  const strip = playerId => weeklyStripFromCareer({ season: 2025, seasonRows, playersMap, playerId, position: 'WR' })

  it('share a competition rank, ignore other positions, and band by finish', () => {
    for (const id of ['subj', 'x']) {
      expect(strip(id).weeks[2]).toMatchObject({ kind: 'played', finish: 12, band: 'top12' })
    }
    expect(strip('below').weeks[2]).toMatchObject({ finish: 14, band: 'top24' })
    expect(strip('subj').weeks[3]).toMatchObject({ finish: 13, band: 'top24' })
  })
})

describe('non-played weeks (4)', () => {
  const playersMap = { p: { position: 'WR' }, o: { position: 'WR' } }

  it('a completed season: bye / dnp / none carry no points and are not counted', () => {
    // 10 played, 1 bye, 2 dnp, 5 X. Four of the played weeks beat the field; the other six sit 13th.
    const others = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [
      `o${pad(i)}`, exactRow(Object.fromEntries(Array.from({ length: 10 }, (_, w) => [w + 1, 20]))),
    ]))
    const played = Object.fromEntries(Array.from({ length: 10 }, (_, w) => [w + 1, w < 4 ? 30 : 5]))
    const seasonRows = { ...others, p: exactRow(played, { 11: 'B', 12: 'D', 13: 'D' }) }
    const map = { p: { position: 'WR' }, ...Object.fromEntries(Object.keys(others).map(id => [id, { position: 'WR' }])) }
    const strip = weeklyStripFromCareer({ season: 2025, seasonRows, playersMap: map, playerId: 'p', position: 'WR' })
    expect(strip.weeks).toHaveLength(18)
    expect(strip.weeks[10]).toEqual({ week: 11, kind: 'bye', points: null, finish: null, band: null })
    expect(strip.weeks[11]).toEqual({ week: 12, kind: 'dnp', points: null, finish: null, band: null })
    expect(strip.weeks[17]).toEqual({ week: 18, kind: 'none', points: null, finish: null, band: null })
    expect(strip.played).toBe(10)
    expect(strip.top12).toBe(4)
  })

  it('a pre-2021 season has 17 weeks', () => {
    const strip = weeklyStripFromCareer({ season: 2019, seasonRows: { p: exactRow({ 1: 10 }) }, playersMap, playerId: 'p', position: 'WR' })
    expect(strip.weeks).toHaveLength(17)
  })

  it('the live season: bye, dnp, failed fetch and future weeks carry no points', () => {
    const row = stats => ({ team: 'DAL', stats })
    const weeks = [1, 2, 3, 5].map(week => ({
      week,
      rows: {
        o: row({ gp: 1, rec_yd: 50 }),
        ...(week === 1 || week === 5 ? { p: row({ gp: 1, rec_yd: 100 }) } : {}),
      },
    }))
    // DAL plays every week but week 2 (another game keeps that week in the index).
    const games = Array.from({ length: 18 }, (_, i) => i + 1).map(week => (week === 2
      ? { week, gameType: 'REG', homeTeam: 'NYG', awayTeam: 'WAS' }
      : { week, gameType: 'REG', homeTeam: 'DAL', awayTeam: 'NYG' }))
    const strip = weeklyStripFromLive({
      weeklyResult: { year: 2026, complete: true, weeks, failedWeeks: [4] },
      scheduleIndex: buildRegWeekIndex({ games }),
      playersMap, playerId: 'p', position: 'WR', playerTeam: 'DAL', scoringSettings: { rec_yd: 0.1 },
      completedWeeks: 5, regularWeeks: 18,
    })
    expect(strip.status).toBe('ok')
    expect(strip.weeks.map(w => w.kind)).toEqual(['played', 'bye', 'dnp', 'none', 'played', ...Array(13).fill('future')])
    for (const w of strip.weeks.filter(w => w.kind !== 'played')) expect(w.points).toBeNull()
    expect(strip.weeks[0]).toMatchObject({ points: 10, finish: 1, band: 'top12' })
    expect(strip.played).toBe(2)
  })
})

describe('unavailable basis (5)', () => {
  const seasonRows = {
    p: exactRow({ 1: 10 }), w: exactRow({ 1: 12 }, {}, { weeklyPointsMethod: 'scaled' }), t: exactRow({ 1: 12 }),
  }
  const playersMap = { p: { position: 'WR' }, w: { position: 'WR' }, t: { position: 'TE' } }
  const build = rows => weeklyStripFromCareer({ season: 2025, seasonRows: rows, playersMap, playerId: 'p', position: 'WR' })

  it('one pool row without exact league weeks degrades the strip; another position does not', () => {
    expect(build(seasonRows)).toEqual({ status: 'unavailable', missing: 1 })
    const scaledTe = { p: seasonRows.p, t: { ...seasonRows.t, weeklyPointsMethod: 'scaled' } }
    expect(build(scaledTe).status).toBe('ok')
  })
})

describe('slice 2: totals, axes and chart marks', () => {
  it('a season carries its total points and total rank; so does the live item', () => {
    const careerStats = {
      2023: { p: { gamesPlayed: 10, fantasyPoints: 150 }, q: { gamesPlayed: 16, fantasyPoints: 320 } },
      2024: { p: { gamesPlayed: 2, fantasyPoints: 60 }, q: { gamesPlayed: 16, fantasyPoints: 160 } },
      2025: { p: { gamesPlayed: 5, fantasyPoints: null }, q: { gamesPlayed: 16, fantasyPoints: 160 } },
    }
    const playersMap = { p: { position: 'WR' }, q: { position: 'WR' } }
    const args = { careerStats, playersMap, playerId: 'p', position: 'WR', axisSeasons: [2023, 2024, 2025] }
    const [a, b, c] = buildPerformanceSeries({ ...args, live: null })
    expect(a).toMatchObject({ total: 150, rankTotal: 2 })
    expect(b).toMatchObject({ total: 60, rankTotal: 2 })
    expect(c.total).toBeNull()
    expect(c.rankTotal).toBeNull()
    expect(a.rankTotal).toBe(rankDual(seasonLinesFromCareer(careerStats[2023]), playersMap).get('p').posRank)

    const lines = { p: { points: 42, games: 3 }, q: { points: 30, games: 3 } }
    const live = buildPerformanceSeries({
      ...args, live: { season: 2026, label: "'26 so far", lines, ranks: rankDual(lines, playersMap) },
    }).find(s => s.key === 'live')
    expect(live).toMatchObject({ total: 42, rankTotal: 1 })
  })

  const tiers = { 12: 14, 24: 11, 36: 9 }
  const item = (season, fpg, games, rankTotal, rankPpg, t = tiers) => ({
    key: `s${season}`, season, label: String(season), fpg, games,
    total: fpg == null ? null : fpg * games, rankTotal, rankPpg, tiers: t,
  })
  const hand = [item(2023, 16.5, 16, 5, 7), item(2024, 12, 16, 18, 20), item(2025, 8, 10, 30, 40), item(2026, null, null, null, null)]
  const renderChart = (series = hand) => render(createElement(OverviewPerformance, {
    position: 'RB', series, strip: null, stripSeason: null, stripLabel: null,
  }))

  it('axes start at 0 with rounded ticks', () => {
    expect(performanceAxes(hand)).toEqual({
      ppg: { top: 20, ticks: [0, 5, 10, 15, 20] }, total: { top: 320, ticks: [0, 80, 160, 240, 320] },
    })
    const low = performanceAxes([item(2025, 3, 15, 50, 55, { 12: 9.5, 24: 7, 36: 5.5 })])
    expect(low.ppg.ticks[0]).toBe(0)
    expect(low.ppg.top).toBeGreaterThanOrEqual(9.5)
    expect(low.ppg.ticks).toEqual([0, 5, 10, 15])
    expect(performanceAxes(hand.map(s => ({ ...s, total: null }))).total).toBeNull()
    expect(performanceAxes([item(2026, null, null, null, null, { 12: null, 24: null, 36: null })])).toBeNull()
  })

  it('the rendered axis has a 0 tick, gridlines and right-axis labels', () => {
    renderChart()
    for (const t of [0, 5, 10, 15, 20]) {
      expect(screen.getByTestId(`perf-ytick-${t}`).textContent).toBe(String(t))
      expect(screen.getByTestId(`perf-grid-${t}`)).toBeTruthy()
    }
    for (const t of [0, 80, 160, 240, 320]) expect(screen.getByTestId(`perf-ttick-${t}`)).toBeTruthy()
    expect(screen.queryByTestId('perf-ytick-25')).toBeNull()
  })

  it('total points are bars behind the line', () => {
    renderChart()
    const first = screen.getByTestId('perf-bar-s2023')
    expect(first.getAttribute('data-total')).toBe('264.0')
    expect(Number(first.getAttribute('height'))).toBeCloseTo((264 / 320) * 204, 1)
    expect(screen.queryByTestId('perf-bar-s2026')).toBeNull()
    const bars = ['s2023', 's2024', 's2025'].map(k => screen.getByTestId(`perf-bar-${k}`))
    const marks = [...screen.getAllByTestId('perf-line'), ...screen.getAllByTestId(/^perf-pt-/)]
    for (const bar of bars) {
      for (const mark of marks) expect(bar.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('rank labels and bands take the tier scale, never dp-up', () => {
    renderChart()
    const cases = [
      ['s2023', 'RB5', 'RB7/g', TIER_INK.top12],
      ['s2024', 'RB18', 'RB20/g', TIER_INK.top24],
      ['s2025', 'RB30', 'RB40/g', TIER_INK.rest],
    ]
    for (const [key, total, perGame, ink] of cases) {
      for (const [id, text] of [[`perf-rank-total-${key}`, total], [`perf-rank-${key}`, perGame]]) {
        const el = screen.getByTestId(id)
        expect(el.textContent, id).toBe(text)
        expect(el.getAttribute('class').split(' '), id).toContain(ink)
      }
    }
    expect(screen.queryByTestId('perf-rank-total-s2026')).toBeNull()
    expect(screen.queryByTestId('perf-rank-s2026')).toBeNull()

    const fills = id => [...screen.getByTestId(id).querySelectorAll('polygon')].map(p => p.getAttribute('class'))
    expect(fills('perf-col-s2026')).toEqual(Object.values(TIER_FILL))
    for (const key of ['s2023', 's2024', 's2025']) expect(fills(`perf-col-${key}`)).toHaveLength(6)
    for (const [band, text] of [['top12', 'RB1'], ['top24', 'RB2'], ['rest', 'RB3']]) {
      const label = screen.getByTestId(`perf-band-label-${band}`)
      expect(label.textContent).toBe(text)
      expect(label.getAttribute('class').split(' ')).toContain(TIER_INK[band])
    }
    expect(screen.getByTestId('perf-chart').querySelectorAll('[class*="dp-up"]')).toHaveLength(0)
  })

  it('a band too thin at the first column gets no inline label', () => {
    renderChart([item(2024, 16.5, 16, 5, 7, { 12: 14, 24: 13.5, 36: 9 }), item(2025, 12, 16, 18, 20)])
    expect(screen.getByTestId('perf-band-label-top12')).toBeTruthy()
    expect(screen.getByTestId('perf-band-label-rest')).toBeTruthy()
    expect(screen.queryByTestId('perf-band-label-top24')).toBeNull()
  })

  it("each season column's hover names games, total, PPG and both ranks", () => {
    renderChart()
    const title = id => screen.getByTestId(id).querySelector('title').textContent
    expect(title('perf-hit-s2023')).toBe('2023 · 16 games · 264.0 pts · 16.5 per game · RB5 · RB7/g')
    expect(title('perf-hit-s2026')).toBe('2026 · no scored games')
  })
})
