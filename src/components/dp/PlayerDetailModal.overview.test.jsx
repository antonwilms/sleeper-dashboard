// @vitest-environment jsdom
//
// popup-overview-d2b — the Overview's three facts-over-time cards, mounted in the modal (tests 7–13).
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'
import { TIER_BANDS, TIER_BAR, TIER_LABEL, TIER_TEXT } from './tierScale'
import { finishBand } from '../../utils/overviewPerformance'

expect.extend(jestDomMatchers)
afterEach(() => { cleanup(); localStorage.removeItem('market-window') })

const dynastyScore = {
  score: 80, label: 'Elite', confidence: 'high', isRookie: false,
  components: {
    ageAdjusted: { value: 78, weight: 0.28 }, trajectory: { value: 65, weight: 0.25 },
    currentLevel: { value: 90, weight: 0.22 }, reliability: { value: 70, weight: 0.10 },
    opportunityQuality: { value: 85, weight: 0.15 },
  },
  signals: { seasonsOfData: 3, draftCapital: null, ktcInfluenced: false },
}
const rowsFor = playersMap => Object.values(playersMap).map(p => ({
  player_id: p.player_id, position: p.position, full_name: p.full_name, dynastyScore,
  ownerTeamName: null, ktcValue: 5000, divergenceSignal: null, dynRank: 1, ktcRank: 1, positionRank: 1, currentSeasonPPG: 15,
}))
const person = (id, position, team = 'DAL') => ({ player_id: id, position, full_name: `Player ${id}`, age: 25, years_exp: 3, team })

// A completed season with exact league weeks; `weeklyStats` spreads the season stats onto week 1.
const season = (gp, perGame, stats = {}, team = 'DAL') => ({
  gamesPlayed: gp, gamesStarted: gp, fantasyPoints: perGame * gp, team,
  weeklyStatus: Array.from({ length: 18 }, (_, i) => (i < gp ? 'P' : 'X')),
  weeklyPoints: Object.fromEntries(Array.from({ length: gp }, (_, i) => [String(i + 1), perGame])),
  weeklyPointsMethod: 'exact', stats,
  weeklyStats: Object.fromEntries(Array.from({ length: gp }, (_, i) => [i + 1, i === 0 ? stats : {}])),
})

function contextFor({ careerStats, playersMap, ...overrides }) {
  return {
    careerStats, playersMap, playerRows: rowsFor(playersMap),
    positionPeakPPG: { QB: 24, RB: 18, WR: 20, TE: 14 },
    ktcMap: new Map(), historicalShares: {}, collegeStats: {}, seasonProjections: {},
    enrichmentMap: {}, advStats: { byId: {}, year: 2025 },
    gameLogsByYear: {}, nflScheduleByYear: {}, teamContextByYear: {},
    ...overrides,
  }
}
const renderModal = (playerId, ctx) => render(
  <MemoryRouter><ProfileDataContext.Provider value={ctx}>
    <PlayerDetailModal playerId={playerId} myTeamName="My Team" />
  </ProfileDataContext.Provider></MemoryRouter>
)
const openTab = id => fireEvent.click(screen.getByTestId(`body-tab-${id}`))

// ── Performance: total order ≠ per-game order ────────────────────────────────────────────────
const perfPlayers = { a: person('a', 'WR'), b: person('b', 'WR'), c: person('c', 'WR'), k: person('k', 'K') }
const perfCareer = {
  2024: { a: season(10, 20), b: season(16, 14), c: season(16, 10), k: season(16, 8) },
  2025: { a: season(10, 20), b: season(16, 14), c: season(16, 10), k: season(16, 8) },
}
const scoringSettings = { rec_yd: 0.1 }
// a: 3 live games of 20 points; b: 5 games of 14 — more total, lower per game.
const liveWeek = (week, ids) => ({
  week,
  rows: Object.fromEntries(ids.map(id => [id, { team: 'DAL', stats: { gp: 1, rec_yd: id === 'a' ? 200 : 140 } }])),
})
const liveWeeklyRows = {
  year: 2026, complete: true, failedWeeks: [],
  weeks: [liveWeek(1, ['a', 'b']), liveWeek(2, ['a', 'b']), liveWeek(3, ['b']), liveWeek(4, ['b']), liveWeek(5, ['a', 'b'])],
}
const schedule = (year, byeWeek) => ({
  complete: true, year, rowCount: 285,
  games: Array.from({ length: 18 }, (_, i) => i + 1).map(week => (week === byeWeek
    ? { week, gameType: 'REG', homeTeam: 'NYG', awayTeam: 'WAS' }
    : { week, gameType: 'REG', homeTeam: 'DAL', awayTeam: 'NYG' })),
})
const inSeason = { season: '2026', season_type: 'regular', week: 6 }
const offSeason = { season: '2026', season_type: 'off' }
const perfContext = overrides => contextFor({
  careerStats: perfCareer, playersMap: perfPlayers, scoringSettings, liveWeeklyRows,
  nflState: inSeason, nflScheduleByYear: { 2026: schedule(2026, 4) }, ...overrides,
})

const railRankPpg = name => within(
  screen.getByTestId('rank-rail').querySelectorAll('div.rounded-md').values().toArray().find(r => r.textContent.includes(name))
).getByTestId('rail-rank-ppg').textContent

describe('Performance (7, 8)', () => {
  it('7: off-season, the latest season\'s /g rank equals the rail\'s', () => {
    renderModal('b', perfContext({ nflState: offSeason, liveWeeklyRows: null }))
    expect(railRankPpg('Player b')).toBe('2')
    expect(screen.getByTestId('perf-rank-s2025').textContent).toBe('WR2/g')
    expect(screen.queryByTestId('perf-col-live')).toBeNull()
  })

  it('7: in season, the live column\'s /g rank equals the in-season rail\'s, without a season-totals file', () => {
    renderModal('b', perfContext())
    // b leads by total points but is second per game.
    expect(railRankPpg('Player b')).toBe('2')
    expect(screen.getByTestId('perf-rank-live').textContent).toBe('WR2/g')
    expect(screen.getByTestId('perf-label-live').textContent).toBe("'26 so far")
    expect(screen.getByTestId('perf-fpg-live').textContent).toBe('14.0')
  })

  it('7: without complete weekly rows there is no live column and the strip says so', () => {
    renderModal('b', perfContext({ liveWeeklyRows: { ...liveWeeklyRows, complete: false } }))
    expect(screen.queryByTestId('perf-col-live')).toBeNull()
    expect(screen.getByTestId('overview-performance').textContent).toContain('No 2026 weekly stats loaded.')
  })

  it('7: a kicker in season has no live column and the strip names the positions', () => {
    renderModal('k', perfContext())
    expect(screen.queryByTestId('perf-col-live')).toBeNull()
    expect(screen.getByTestId('overview-performance').textContent).toContain('Weekly finishes are shown for QB, RB, WR and TE.')
  })

  it('8: the strip counts played weeks only; bye, dnp and future weeks draw no bar and no number', () => {
    renderModal('a', perfContext())
    // Weeks 1, 2, 5 played; 3 DNP (DAL plays); 4 bye; 6–18 future.
    expect(screen.queryByTestId('perf-strip-caption')).toBeNull()
    const legends = screen.getAllByTestId('perf-legend')
    expect(legends).toHaveLength(1)
    for (const band of TIER_BANDS) {
      expect(legends[0].querySelector(`.${TIER_BAR[band]}`), band).not.toBeNull()
      expect(legends[0].textContent).toContain(TIER_LABEL[band])
    }
    for (const [week, kind] of [[3, 'dnp'], [4, 'bye'], [6, 'future']]) {
      const col = screen.getByTestId(`perf-week-${week}`)
      expect(col).toHaveAttribute('data-kind', kind)
      expect(within(col).queryByTestId(`perf-week-${week}-bar`)).toBeNull()
      // The only digits are the week number under the column.
      expect(col.textContent.replace(new RegExp(`${week}$`), '')).not.toMatch(/\d/)
    }
    expect(screen.getByTestId('perf-week-1')).toHaveAttribute('data-band', 'top12')
    expect(screen.getByTestId('perf-week-1-bar')).toHaveClass(TIER_BAR.top12)
  })
})

// ── Usage ────────────────────────────────────────────────────────────────────────────────────
const wrStats = (tgt, air = 8) => ({ rec_tgt: tgt, rec_air_yd: tgt * air, rec_rz_tgt: Math.ceil(tgt / 10), off_snp: 600, tm_off_snp: 1000 })
const usagePlayers = {
  w1: person('w1', 'WR'), w2: person('w2', 'WR'), gate: person('gate', 'WR'), qb: person('qb', 'QB'), qb2: person('qb2', 'QB'),
}
const qbStats = att => ({ pass_att: att, pass_cmp: Math.round(att * 0.65), pass_yd: att * 7, pass_td: 20, pass_int: 5, pass_sack: 20 })
const usageCareer = Object.fromEntries([2023, 2024, 2025].map(y => [y, {
  w1: season(16, 12, wrStats(80)),
  w2: season(16, 10, wrStats(60)),
  gate: season(4, 15, wrStats(200)), // under the games gate, the best target share
  qb: season(16, 18, qbStats(100)), // under the pass-attempt floor
  qb2: season(16, 20, qbStats(500)),
}]))
const usageContext = (careerStats = usageCareer) => contextFor({ careerStats, playersMap: usagePlayers })

const usageTabCell = (metric, year) => document.querySelector(
  `[data-testid="body-panel-usage"] [data-testid="usage-cell"][data-metric="${metric}"][data-season="${year}"]`
)

describe('Usage (9, 10)', () => {
  it('9: every mini\'s value and rank equal the Usage tab\'s latest cell', () => {
    renderModal('w1', usageContext())
    const metrics = ['targetShare', 'airYardsShare', 'aDOT', 'snapShare', 'recRzShare']
    const minis = Object.fromEntries(metrics.map(id => [id, {
      value: screen.getByTestId(`usage-mini-${id}-value`).textContent,
      rank: screen.queryByTestId(`usage-mini-${id}-rank`)?.textContent ?? null,
    }]))
    openTab('usage')
    for (const id of metrics) {
      const [value, rank] = [...usageTabCell(id, 2025).children].map(c => c.textContent)
      expect(minis[id].value, id).toBe(value)
      expect(`${minis[id].rank} of`, id).toBe(rank.slice(0, rank.indexOf(' of') + 3))
    }
    expect(minis.targetShare.rank).toBe('WR1')
  })

  it('9: a low-volume latest cell has a marker and no rank', () => {
    renderModal('qb', usageContext())
    expect(screen.queryByTestId('usage-mini-cmpPct-rank')).toBeNull()
    expect(screen.getByTestId('usage-mini-cmpPct').textContent).toContain('low vol')
  })

  it('10: a missing middle season splits the line, and aDOT has no band or rank colour', () => {
    // 2024 stays on his axis (a row with games) but has no snap counts and no targets: snap share and
    // average depth have no value there. (A share of a covered season would be a measured 0, not a gap.)
    const gap = { ...usageCareer, 2024: { ...usageCareer[2024], w1: season(16, 12, {}) } }
    renderModal('w1', usageContext(gap))
    expect(screen.getAllByTestId('usage-mini-snapShare-seg')).toHaveLength(2)
    expect(screen.getAllByTestId('usage-mini-aDOT-seg')).toHaveLength(2)
    expect(screen.queryByTestId('usage-mini-aDOT-band')).toBeNull()
    expect(screen.getByTestId('usage-mini-snapShare-band')).toBeInTheDocument()
    expect(screen.getByTestId('usage-mini-aDOT-rank')).toHaveClass('text-dp-muted')
    const snap = screen.getByTestId('usage-mini-snapShare-rank')
    expect(snap).toHaveClass(TIER_TEXT[finishBand(Number(snap.textContent.replace(/^\D+/, '')))])
    expect(screen.getByTestId('overview-usage').querySelectorAll('[class*="dp-up"]')).toHaveLength(0)
  })
})

// ── Environment ──────────────────────────────────────────────────────────────────────────────
const envGame = (neutralSeconds, successes) => ({
  week: 1, seasonType: 'REG',
  off: {
    plays: 60, passPlays: 30, proePlays: 60, proeXpassSum: 28, neutralSeconds, neutralGaps: 20,
    successes, successPlays: 60, rzTrips: 3, rzTdTrips: 1, epaSum: 1, epaPlays: 60, pointsScored: 20,
  },
  def: {},
})
const envLeague = { complete: true, teams: { DEN: { games: [envGame(400, 10)] }, SLOW: { games: [envGame(900, 50)] }, MID: { games: [envGame(700, 30)] }, NYJ: { games: [envGame(650, 20)] } } }
const envPlayers = { trd: person('trd', 'WR', 'DEN'), stay: person('stay', 'WR', 'DEN') }
const envCareer = {
  2024: { trd: season(16, 12, {}, 'NYJ'), stay: season(16, 11, {}, 'DEN') },
  2025: { trd: season(16, 13, {}, 'DEN'), stay: season(16, 11, {}, 'DEN') },
}
const envContext = () => contextFor({ careerStats: envCareer, playersMap: envPlayers, teamContextByYear: { 2024: envLeague, 2025: envLeague } })

describe('Environment (11)', () => {
  it('the latest column equals the Team tab\'s value and rank, with the team line for a traded player', () => {
    renderModal('trd', envContext())
    expect(screen.getByTestId('env-team-2024').textContent).toBe('NYJ')
    expect(screen.getByTestId('env-team-2025').textContent).toBe('DEN')
    const cells = ['proe', 'pace', 'successRate', 'rzTdRate'].map(id => {
      const cell = screen.getByTestId(`env-cell-${id}-2025`)
      return { id, text: cell.textContent, title: cell.getAttribute('title') }
    })
    const ranks = Object.fromEntries(['proe', 'pace', 'successRate', 'rzTdRate'].map(id =>
      [id, screen.getByTestId(`env-cell-${id}-2025`).getAttribute('data-rank')]))
    openTab('team')
    const team = within(screen.getByTestId('body-panel-team'))
    for (const { id, text, title } of cells) {
      expect(text.split(' #')[0], id).toBe(team.getByTestId(`env-value-${id}`).textContent)
      const rank = team.getByTestId(`env-rank-${id}`)
      expect(String(parseInt(rank.textContent, 10)), id).toBe(ranks[id])
      expect(title, id).toBe(`${rank.textContent} of 4`)
      expect(rank.getAttribute('title').startsWith(title), id).toBe(true)
    }
  })

  it('the brightest pace cell holds the lowest seconds, and an untraded player has no team line', () => {
    renderModal('trd', envContext())
    const pace = ['2024', '2025'].map(y => screen.getByTestId(`env-cell-pace-${y}`))
    const brightest = [...pace].sort((a, b) => Number(b.dataset.shade) - Number(a.dataset.shade))[0]
    const seconds = pace.map(c => parseFloat(c.textContent))
    expect(parseFloat(brightest.textContent)).toBe(Math.min(...seconds))
    cleanup()
    renderModal('stay', envContext())
    expect(screen.queryByTestId('env-team-2025')).toBeNull()
    expect(screen.getByTestId('env-season-2025')).toBeInTheDocument()
  })
})

// ── Shape of the tab ─────────────────────────────────────────────────────────────────────────
const CARDS = ['overview-performance', 'overview-usage', 'overview-environment']

describe('Overview cards (12, 13)', () => {
  it('12: no interim chart; the three cards in order; Model keeps its chart with the projection', () => {
    renderModal('w1', contextFor({
      careerStats: usageCareer, playersMap: usagePlayers, seasonProjections: { w1: { projectedPPG: 13, projectedGames: 16, adjustmentSummary: [] } },
    }))
    expect(screen.queryByTestId('career-chart')).toBeNull()
    const main = screen.getByTestId('overview-main')
    expect([...main.querySelectorAll('[data-testid^="overview-"]')].map(e => e.dataset.testid)).toEqual(CARDS)
    openTab('model')
    expect(within(screen.getByTestId('career-chart-model')).getByTestId('chart-bar-proj')).toBeInTheDocument()
  })

  it('13: changing the Window moves the fact strip, not the three cards', () => {
    const career = { ...usageCareer, 2025: { ...usageCareer[2025], w1: season(16, 17, wrStats(90)) } }
    renderModal('w1', usageContext(career))
    const snapshot = () => CARDS.map(id => screen.getByTestId(id).textContent)
    const before = snapshot()
    const fpg = screen.getByTestId('fact-fpPerG-value').textContent
    const select = screen.getByTestId('popup-window')
    const other = [...select.options].map(o => o.value).filter(v => v !== select.value)
    expect(other.length).toBeGreaterThan(0)
    let moved = false
    for (const value of other) {
      fireEvent.change(select, { target: { value } })
      expect(snapshot()).toEqual(before)
      moved ||= screen.getByTestId('fact-fpPerG-value').textContent !== fpg
    }
    expect(moved).toBe(true)
  })
})
