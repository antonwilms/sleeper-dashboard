// @vitest-environment jsdom
//
// P5c (player-popup-season-phase.md) — the pop-up's season-phase Overview header and the Game
// log's season switcher. Fixture style follows PlayerDetailModal.gameLogDistribution.test.jsx
// (that file stays unedited).
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const makeWeekly = (n, val) => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), val]))
const liveApiRow = (row) => ({ ...row, scoringBasis: 'league', sourceScoringBasis: null, sourceWeeklyPoints: row.weeklyPoints ?? null })

const richDynastyScore = () => ({
  score: 80, label: 'Elite', confidence: 'high', isRookie: false,
  components: {
    ageAdjusted: { value: 78, weight: 0.28 }, trajectory: { value: 65, weight: 0.25 },
    currentLevel: { value: 90, weight: 0.22 }, reliability: { value: 70, weight: 0.10 },
    opportunityQuality: { value: 85, weight: 0.15 },
  },
  signals: { seasonsOfData: 3, draftCapital: null, ktcInfluenced: false },
})

const ids = ['wr1', 'wr2', 'idle', 'sat']
const playersMap = {
  wr1: { player_id: 'wr1', position: 'WR', full_name: 'Test Receiver', age: 24, years_exp: 2, team: 'DAL' },
  wr2: { player_id: 'wr2', position: 'WR', full_name: 'Other Receiver', age: 26, years_exp: 4, team: 'NYG' },
  idle: { player_id: 'idle', position: 'WR', full_name: 'Idle Receiver', age: 25, years_exp: 3, team: 'DAL' },
  sat: { player_id: 'sat', position: 'WR', full_name: 'Sat Out Receiver', age: 27, years_exp: 5, team: 'DAL' },
}

const season = (id, gp) => liveApiRow({ gamesPlayed: gp, fantasyPoints: gp * 15, team: 'DAL', weeklyPoints: makeWeekly(gp, 15) })
const careerStats = {
  2023: Object.fromEntries(ids.map(id => [id, season(id, 15)])),
  2024: Object.fromEntries(ids.map(id => [id, season(id, 16)])),
  2025: {
    wr1: liveApiRow({ gamesPlayed: 1, fantasyPoints: 19.8, team: 'DAL', weeklyStatus: ['P', ...Array(17).fill(undefined)], weeklyPoints: { 1: 19.8 } }),
    wr2: season('wr2', 16),
    idle: liveApiRow({ gamesPlayed: 1, fantasyPoints: 12, team: 'DAL', weeklyStatus: ['P', ...Array(17).fill(undefined)], weeklyPoints: { 1: 12 } }),
    // sat: no 2025 entry — sat out dataSeason
  },
}

const playerRows = ids.map(id => ({
  player_id: id, position: 'WR', full_name: playersMap[id].full_name, dynastyScore: richDynastyScore(),
  ownerTeamName: null, ktcValue: 5000, divergenceSignal: null,
  dynRank: 1, ktcRank: 1, positionRank: 1, currentSeasonPPG: 15,
}))

const wr1Stats = { gp: 1, rec_tgt: 8, rec: 5, rec_yd: 76, rec_td: 1, rec_air_yd: 96 }
const scoringSettings = { rec: 0.5, rec_yd: 0.1, rec_td: 6 }
const team = (abbr, opp) => ({ team: abbr, opponent: opp, stats: {} })
const liveWeek = (week, { dal = true } = {}) => ({
  week,
  rows: {
    ...(dal ? { TEAM_DAL: team('DAL', 'NYG'), wr1: { team: 'DAL', opponent: 'NYG', stats: wr1Stats } } : {}),
    TEAM_NYG: team('NYG', dal ? 'DAL' : 'WAS'),
    wr2: { team: 'NYG', opponent: 'DAL', stats: { gp: 1, rec_tgt: 12, rec: 9, rec_yd: 120, rec_td: 1, rec_air_yd: 100 } },
  },
})
const liveRows = (overrides = {}) => ({
  year: 2026, complete: true, failedWeeks: [],
  weeks: [liveWeek(1), liveWeek(2), liveWeek(3)],
  ...overrides,
})

const sched = (weeks) => weeks.map(w => ({
  week: w, gameType: 'REG', homeTeam: 'DAL', awayTeam: 'NYG', homeScore: 27, awayScore: 20, result: 7,
  spreadLine: -3, totalLine: 45, roof: 'dome', temp: null, wind: null,
}))

const gameLogsByYear = {
  2025: {
    complete: true, year: 2025, rowCount: 5000,
    players: { wr1: { games: [{ week: 1, seasonType: 'REG', team: 'DAL', opponent: 'NYG', targets: 8, receptions: 5, receivingYards: 76, receivingTds: 1, receivingAirYards: 96, receivingEpa: 3.2 }] } },
  },
}
const nflScheduleByYear = {
  2025: { complete: true, year: 2025, rowCount: 285, games: sched([1]) },
  2026: { complete: true, year: 2026, rowCount: 285, games: sched([1, 2, 3]) },
}

const inSeasonState = { season: '2026', season_type: 'regular', week: 4, season_start_date: '2026-09-09' }

function baseContext(overrides = {}) {
  return {
    careerStats, playersMap, playerRows, positionPeakPPG: { QB: 24, RB: 18, WR: 20, TE: 14 },
    ktcMap: new Map(), historicalShares: {}, collegeStats: {}, seasonProjections: {},
    enrichmentMap: {}, advStats: { byId: {}, year: 2025 },
    gameLogsByYear, nflScheduleByYear,
    nflState: inSeasonState, scoringSettings, liveWeeklyRows: liveRows(), onNeedGameLogSeason: vi.fn(),
    ...overrides,
  }
}
const ui = (playerId, ctx) => (
  <MemoryRouter><ProfileDataContext.Provider value={ctx}>
    <PlayerDetailModal playerId={playerId} myTeamName="My Team" />
  </ProfileDataContext.Provider></MemoryRouter>
)
const renderModal = (playerId, overrides = {}) => render(ui(playerId, baseContext(overrides)))
const openTab = id => fireEvent.click(screen.getByTestId(`body-tab-${id}`))
// Opens a tab straight after rendering.
const renderOn = (tab, playerId, overrides) => {
  const utils = renderModal(playerId, overrides)
  openTab(tab)
  return utils
}

const optionTexts = () => [...screen.getByTestId('game-log-season').querySelectorAll('option')].map(o => o.textContent)
const tileCount = () => document.querySelectorAll('[data-testid^="tile-"]').length

describe('PlayerDetailModal — season-phase header (P5c)', () => {
  it('S-1: in-season shows the so-far block in the rail (label, PPG, rank · games) beside the four Model figures', () => {
    renderModal('wr1')
    const tile = screen.getByTestId('rail-sofar')
    expect(tile.textContent).toContain('2026 SO FAR')
    expect(tile.textContent).toContain('16.1')
    expect(tile.textContent).toContain('WR2 · WR2/g · 3 G')
    openTab('model')
    expect(tileCount()).toBe(4)
  })

  it('S-2: next tile — REST OF SEASON with the prior→value delta; PROJECTED · 2026 without inSeason', () => {
    const inSeasonProj = { wr1: { projectedPPG: 18.7, projectedGames: 17, inSeason: { n: 3, ros: { prior: 20.5, value: 18.7, weight: 0.5, k: 3 } } } }
    const { unmount } = renderOn('model', 'wr1', { seasonProjections: inSeasonProj })
    const next = screen.getByTestId('tile-next')
    expect(next.textContent).toContain('REST OF SEASON')
    expect(next.textContent).toContain('-1.8')
    unmount()
    renderOn('model', 'wr1', { seasonProjections: { wr1: { projectedPPG: 17, projectedGames: 17 } } })
    expect(screen.getByTestId('tile-next').textContent).toContain('PROJECTED · 2026')
  })

  it('S-3: the so-far bar is the only "latest" bar; the 2025 bar is historical', () => {
    renderModal('wr1', { seasonProjections: { wr1: { projectedPPG: 17, projectedGames: 17 } } })
    const liveBar = screen.getByText("'26 so far").parentElement.querySelector('div')
    expect(liveBar.className).toContain('bg-dp-up')
    const label2025 = screen.getAllByText('2025').find(el => el.tagName === 'SPAN' && !el.closest('[data-testid="ceiling-floor"]'))
    expect(label2025.parentElement.querySelector('div').className).not.toContain('bg-dp-up')
  })

  it('S-4: in-season rail is titled by the live season, ranked by total points, player highlighted', () => {
    renderModal('wr1')
    const title = screen.getByText('RANK · 2026 SO FAR')
    const head = screen.getByTestId('rank-rail-head')
    expect([...head.querySelectorAll('span')].map(s => s.textContent).filter(Boolean)).toEqual(['TOT', '/G', 'PPG'])
    const rows = [...title.parentElement.querySelectorAll('div.rounded-md')]
    expect(rows[0].textContent).toContain('Other Receiver')
    expect(rows[1].textContent).toContain('Test Receiver')
    expect(rows[1].className).toContain('bg-dp-up-bg')
  })

  it('S-5: offseason (pre) keeps four Model figures, no so-far block, rail retitled to the data season, no lag note', () => {
    renderModal('wr1', { nflState: { season: '2026', season_type: 'pre' }, liveWeeklyRows: null })
    expect(screen.queryByTestId('rail-sofar')).not.toBeInTheDocument()
    expect(screen.getByText('RANK · 2025')).toBeInTheDocument()
    openTab('model')
    expect(tileCount()).toBe(4)
    expect(screen.queryByTestId('season-lag-note')).not.toBeInTheDocument()
  })

  it('S-6: post — the lag note names both seasons', () => {
    renderOn('model', 'wr1', { nflState: { season: '2026', season_type: 'post' } })
    const note = screen.getByTestId('season-lag-note').textContent
    expect(note).toContain('The 2026 season is over')
    expect(note).toContain('compare 2025 with 2026')
  })

  it('S-10: live rows not loaded in-season → no 2026 option, so-far tile —, rail says none loaded', () => {
    renderModal('wr1', { liveWeeklyRows: null })
    const tile = screen.getByTestId('rail-sofar')
    expect(tile.textContent).toContain('—')
    expect(tile.textContent).toContain('Weekly stats not loaded')
    expect(screen.getByText('No 2026 games loaded.')).toBeInTheDocument()
    openTab('game-log')
    expect(optionTexts().some(t => t.startsWith('2026'))).toBe(false)
  })
})

describe('PlayerDetailModal — dual ranks in season', () => {
  const railRows = () => [...screen.getByText('RANK · 2026 SO FAR').parentElement.querySelectorAll('div.rounded-md')]
  const without = (week, id) => {
    const wk = liveWeek(week)
    delete wk.rows[id]
    return wk
  }
  const cell = (row, id) => within(row).getByTestId(id).textContent

  it('S-18: rail and tile rank by total points with a diverging per-game rank', () => {
    const weeks = [liveWeek(1), liveWeek(2), liveWeek(3), without(4, 'wr2'), without(5, 'wr2')]
    renderModal('wr1', { liveWeeklyRows: liveRows({ weeks }) })
    const rows = railRows()
    expect(rows[0].textContent).toContain('Test Receiver')
    expect([cell(rows[0], 'rail-rank-tot'), cell(rows[0], 'rail-rank-ppg')]).toEqual(['1', '2'])
    expect(rows[1].textContent).toContain('Other Receiver')
    expect([cell(rows[1], 'rail-rank-tot'), cell(rows[1], 'rail-rank-ppg')]).toEqual(['2', '1'])
    const perGame = within(rows[0]).getByTestId('rail-rank-ppg')
    expect(perGame.classList.contains('text-dp-muted')).toBe(true)
    expect(perGame.classList.contains('text-dp-muted-2')).toBe(false)
    const tile = screen.getByTestId('rail-sofar').textContent
    expect(tile).toContain('WR1 · WR2/g')
    expect(tile).toContain('5 G')
  })

  it('S-19: under 3 games the per-game rank reads — in the rail and tile', () => {
    renderModal('wr2', { liveWeeklyRows: liveRows({ weeks: [liveWeek(1), liveWeek(2), without(3, 'wr2')] }) })
    const row = railRows().find(r => r.textContent.includes('Other Receiver'))
    expect(cell(row, 'rail-rank-ppg')).toBe('—')
    const tile = screen.getByTestId('rail-sofar').textContent
    expect(tile).toContain('WR2 · —/g')
    expect(tile).toContain('2 G')
  })
})

describe('PlayerDetailModal — game-log season switcher (P5c)', () => {
  it('S-7: defaults to the live season; live table has AVG DP, no EPA, caption states source; bye renders', () => {
    // Week 2 with no TEAM_DAL row and no wr1 row = DAL on bye.
    const weeks = [liveWeek(1), liveWeek(2, { dal: false }), liveWeek(3)]
    renderOn('game-log', 'wr1', { liveWeeklyRows: liveRows({ weeks }) })
    const select = screen.getByTestId('game-log-season')
    expect(optionTexts().slice(0, 2)).toEqual(['2026 · so far', '2025'])
    expect(optionTexts()).toEqual(['2026 · so far', '2025', '2024', '2023'])
    expect(select.value).toBe('2026')
    const log = within(screen.getByTestId('body-panel-game-log'))
    expect(log.getByText('AVG DP')).toBeInTheDocument()
    expect(log.queryByText('EPA/TGT')).not.toBeInTheDocument()
    const basis = screen.getByTestId('game-log-basis').textContent
    expect(basis).toContain("Sleeper's weekly stats through week 3")
    expect(basis).toContain('no EPA')
    expect(log.getByText(/WK 2 · BYE/)).toBeInTheDocument()
  })

  it('S-8: switching to dataSeason restores EPA and the gamelogs values without a load request', () => {
    const onNeed = vi.fn()
    renderOn('game-log', 'wr1', { onNeedGameLogSeason: onNeed })
    fireEvent.change(screen.getByTestId('game-log-season'), { target: { value: '2025' } })
    const log = within(screen.getByTestId('body-panel-game-log'))
    expect(log.getByText('EPA/TGT')).toBeInTheDocument()
    expect(log.getByText('76')).toBeInTheDocument()
    expect(onNeed).not.toHaveBeenCalled()
  })

  it('S-9: an older season requests its load, shows the loading line, then renders when the maps fill', () => {
    const onNeed = vi.fn()
    const ctx = baseContext({ onNeedGameLogSeason: onNeed })
    const { rerender } = render(ui('wr1', ctx))
    openTab('game-log')
    fireEvent.change(screen.getByTestId('game-log-season'), { target: { value: '2024' } })
    expect(onNeed).toHaveBeenCalledWith(2024)
    expect(screen.getByTestId('game-log-loading').textContent).toContain('Loading the 2024 game log')
    const filled = {
      ...ctx,
      gameLogsByYear: { ...gameLogsByYear, 2024: { ...gameLogsByYear[2025], year: 2024 } },
      nflScheduleByYear: { ...nflScheduleByYear, 2024: { ...nflScheduleByYear[2025], year: 2024 } },
    }
    rerender(ui('wr1', filled))
    expect(screen.queryByTestId('game-log-loading')).not.toBeInTheDocument()
    expect(within(screen.getByTestId('body-panel-game-log')).getByText('EPA/TGT')).toBeInTheDocument()
  })

  it('S-11: a failed week is named in the caption', () => {
    renderOn('game-log', 'wr1', { liveWeeklyRows: liveRows({ failedWeeks: [2], weeks: [liveWeek(1), liveWeek(3)] }) })
    expect(screen.getByTestId('game-log-basis').textContent).toContain("Week 2 couldn't be loaded.")
  })

  it('S-12: a player with no live games has no live option, opens on dataSeason, so-far note says no games', () => {
    renderModal('idle')
    expect(screen.getByTestId('rail-sofar').textContent).toContain('No games yet')
    openTab('game-log')
    expect(optionTexts().some(t => t.startsWith('2026'))).toBe(false)
    expect(screen.getByTestId('game-log-season').value).toBe('2025')
  })

  it('S-13: a player who sat out dataSeason still opens on it (degraded copy), no load request', () => {
    const onNeed = vi.fn()
    renderOn('game-log', 'sat', { onNeedGameLogSeason: onNeed })
    expect(optionTexts()).toContain('2025')
    expect(screen.getByTestId('game-log-season').value).toBe('2025')
    expect(screen.getByText(/No recorded games for Sat Out Receiver in 2025/)).toBeInTheDocument()
    expect(onNeed).not.toHaveBeenCalled()
  })

  it('S-14: no loader in context → an unloaded older season degrades, never loads forever', () => {
    renderOn('game-log', 'wr1', { onNeedGameLogSeason: undefined })
    fireEvent.change(screen.getByTestId('game-log-season'), { target: { value: '2024' } })
    expect(screen.queryByTestId('game-log-loading')).not.toBeInTheDocument()
    expect(screen.getByText(/isn.t available/)).toBeInTheDocument()
  })

  it('S-15: in the post phase the live option drops the "so far" suffix', () => {
    renderOn('game-log', 'wr1', { nflState: { season: '2026', season_type: 'post' } })
    expect(optionTexts()[0]).toBe('2026')
  })

  it('S-16: live schedule not ready → the live log degrades, no table', () => {
    renderOn('game-log', 'wr1', {
      nflScheduleByYear: { ...nflScheduleByYear, 2026: { games: [], year: null, complete: false, rowCount: 0 } },
    })
    expect(screen.getByTestId('game-log-season').value).toBe('2026')
    const log = screen.getByTestId('body-panel-game-log')
    expect(log.textContent).toContain("isn't available")
    expect(log.querySelector('table')).toBeNull()
  })

  it('S-17: a live did-not-play week renders the opponent with production and PTS as —', () => {
    // Week 2: TEAM_DAL has an opponent but wr1 has no row.
    const dnp = { week: 2, rows: { TEAM_DAL: team('DAL', 'NYG'), TEAM_NYG: team('NYG', 'DAL') } }
    renderOn('game-log', 'wr1', { liveWeeklyRows: liveRows({ weeks: [liveWeek(1), dnp, liveWeek(3)] }) })
    const row = [...screen.getByTestId('body-panel-game-log').querySelectorAll('tbody tr')].find(tr => tr.querySelector('td')?.textContent === '2')
    expect(row).toBeTruthy()
    const cells = [...row.querySelectorAll('td')].map(td => td.textContent)
    expect(cells[1]).toBe('NYG')
    // WR columns: tgt, rec, yds, td, aDOT — then PTS last.
    expect(cells.slice(-6)).toEqual(['—', '—', '—', '—', '—', '—'])
  })
})
