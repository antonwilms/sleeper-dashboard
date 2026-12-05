// @vitest-environment jsdom
//
// The pop-up's depth chart card (dp/DepthSection.jsx). In-season fixture modelled on
// PlayerDetailModal.seasonPhase.test.jsx: wr1 is WR1 in 2025 and WR2 in the live season, so a chart
// reading the wrong basis cannot agree with the rail.
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'
import { liveSeasonLines } from '../../utils/liveSeasonLog'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const playersMap = {
  wr1: { player_id: 'wr1', position: 'WR', full_name: 'Test Receiver', age: 24, years_exp: 2, team: 'DAL', depth_chart_position: 'LWR', depth_chart_order: 1 },
  qb1: { player_id: 'qb1', position: 'QB', full_name: 'Test Passer', age: 28, years_exp: 5, team: 'DAL', depth_chart_position: 'QB', depth_chart_order: 1 },
  wr2: { player_id: 'wr2', position: 'WR', full_name: 'Other Receiver', age: 26, years_exp: 4, team: 'NYG' },
  fa: { player_id: 'fa', position: 'WR', full_name: 'Free Receiver', age: 27, years_exp: 5, team: null },
}
const season = (fantasyPoints) => ({ gamesPlayed: 16, fantasyPoints, team: 'DAL', weeklyStatus: Array(18).fill('P') })
const careerStats = { 2025: { wr1: season(300), wr2: season(200), qb1: season(320), fa: season(100) } }
const currentSeasonTotals = { season: 2026, complete: true, players: {} }

const scoringSettings = { rec: 0.5, rec_yd: 0.1, rec_td: 6 }
const week = (n) => ({
  week: n,
  rows: {
    wr1: { team: 'DAL', opponent: 'NYG', stats: { gp: 1, rec: 5, rec_yd: 76, rec_td: 1 } },
    wr2: { team: 'NYG', opponent: 'DAL', stats: { gp: 1, rec: 9, rec_yd: 120, rec_td: 1 } },
  },
})
const liveWeeklyRows = { year: 2026, complete: true, failedWeeks: [], weeks: [week(1), week(2), week(3)] }

const dynastyScore = {
  score: 80, label: 'Elite', confidence: 'high', isRookie: false, components: null,
  signals: { seasonsOfData: 3, draftCapital: null, ktcInfluenced: false },
}
const playerRows = Object.values(playersMap).map(p => ({
  player_id: p.player_id, position: p.position, full_name: p.full_name, dynastyScore,
  ownerTeamName: null, ktcValue: 5000, divergenceSignal: null,
  dynRank: 1, ktcRank: 1, positionRank: 1, currentSeasonPPG: 15,
}))

// No `oline` key: the context of a surface that never wired it.
const context = {
  careerStats, playersMap, playerRows, positionPeakPPG: { QB: 24, RB: 18, WR: 20, TE: 14 },
  ktcMap: new Map(), historicalShares: {}, collegeStats: {}, seasonProjections: {},
  enrichmentMap: {}, advStats: { byId: {}, year: 2025 },
  gameLogsByYear: {}, nflScheduleByYear: {},
  nflState: { season: '2026', season_type: 'regular', week: 4, season_start_date: '2026-09-09' },
  scoringSettings, liveWeeklyRows, currentSeasonTotals, rosterTeams: [], onNeedGameLogSeason: vi.fn(),
}

const openTab = id => fireEvent.click(screen.getByTestId(`body-tab-${id}`))
const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
// Adds DAL players to the fixture's playersMap.
const withPlayers = (extra) => ({
  ...context,
  playersMap: { ...playersMap, ...extra },
  playerRows: [...playerRows, ...Object.values(extra).map(p => ({ ...playerRows[0], player_id: p.player_id, full_name: p.full_name }))],
})
const dalWr = (id, order, more = {}) => ({ [id]: { player_id: id, position: 'WR', full_name: `Receiver ${id}`, age: 25, years_exp: 2, team: 'DAL', depth_chart_position: 'LWR', depth_chart_order: order, ...more } })
// Opens the Team tab, where the depth chart card is.
const renderModal = (playerId, value = context) => {
  const utils = render(
    <MemoryRouter><ProfileDataContext.Provider value={value}>
      <PlayerDetailModal playerId={playerId} myTeamName="My Team" />
    </ProfileDataContext.Provider></MemoryRouter>
  )
  openTab('team')
  return utils
}

describe('PlayerDetailModal — depth chart (Team tab)', () => {
  it('15: rank and points are the rank rail\'s', () => {
    renderModal('wr1')
    openTab('overview')
    const railRow = [...screen.getByText('RANK · 2026 SO FAR').parentElement.querySelectorAll('div.rounded-md')]
      .find(r => r.textContent.includes('Test Receiver'))
    const railRank = within(railRow).getByTestId('rail-rank-tot').textContent
    expect(railRank).toBe('2')
    openTab('team')
    const points = liveSeasonLines(liveWeeklyRows.weeks, scoringSettings).wr1.points.toFixed(1)
    expect(screen.getByTestId('dc-rank-wr1').textContent).toBe(`WR${railRank}`)
    expect(screen.getByTestId('dc-points-wr1').textContent).toBe(`${points} pts`)
  })

  it('16: only the subject\'s card is ringed', () => {
    const { container } = renderModal('wr1')
    const ringed = container.querySelectorAll('[data-subject="true"]')
    expect(ringed).toHaveLength(1)
    expect(screen.getByTestId('dc-slot-LWR').contains(ringed[0])).toBe(true)
    expect(ringed[0].className).toContain('ring-2')
    expect(screen.getByTestId('dc-slot-QB').querySelector('[data-subject]')).toBeNull()
    expect(ringed[0]).toBe(screen.getByTestId('dc-card-wr1'))
    expect(within(ringed[0]).getByTestId('dc-player-wr1')).toBeInTheDocument()
    const others = [...container.querySelectorAll('[data-testid^="dc-card-"]')].filter(el => el !== ringed[0])
    expect(others.length).toBeGreaterThan(0)
    expect(others.filter(el => el.className.includes('ring-2'))).toEqual([])
  })

  it('N7: the subject is ringed as a backup tile and as an injured tile', () => {
    const value = withPlayers({
      ...dalWr('wrS', 2),
      ...dalWr('wrI', null, { depth_chart_position: null, injury_status: 'IR' }),
    })
    for (const [id, testId] of [['wrS', 'dc-backup-wrS'], ['wrI', 'dc-injured-wrI']]) {
      const { container } = renderModal(id, value)
      const ringed = container.querySelectorAll('[data-subject="true"]')
      expect(ringed).toHaveLength(1)
      expect(ringed[0]).toBe(screen.getByTestId(testId))
      expect(ringed[0].className).toContain('ring-2')
      cleanup()
    }
  })

  it('N7: a subject hidden behind the expander opens his slot; the starter does not', () => {
    const value = withPlayers({ ...dalWr('wrS', 2), ...dalWr('wr3', 3), ...dalWr('wr4', 4) })
    renderModal('wr4', value)
    expect(screen.getByTestId('dc-more-LWR')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('dc-backup-wr4')).toHaveAttribute('data-subject', 'true')
    expect(screen.getByTestId('dc-backup-wr4').className).toContain('ring-2')
    cleanup()
    renderModal('wr1', value)
    expect(screen.getByTestId('dc-more-LWR')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('dc-backup-wr4')).toBeNull()
  })

  it('N8: the pop-up\'s Team tab renders the backup tiles', () => {
    renderModal('wr1', withPlayers(dalWr('wrS', 2)))
    const tile = within(screen.getByTestId('body-panel-team')).getByTestId('dc-backup-wrS')
    expect(within(tile).getByTestId('dc-points-wrS')).toBeInTheDocument()
    expect(within(tile).getByTestId('dc-owner-wrS').textContent).toBe('Free agent')
  })

  it('17: the depth chart sits above Environment on the Team tab', () => {
    renderModal('wr1')
    const panel = screen.getByTestId('body-panel-team')
    const text = panel.textContent
    expect(within(panel).getByTestId('dc-formation')).toBeInTheDocument()
    expect(text.indexOf('Depth chart')).toBeGreaterThan(-1)
    expect(text.indexOf('Depth chart')).toBeLessThan(text.indexOf('Environment'))
    expect(follows(within(panel).getByTestId('dc-usage-block'), within(panel).getByTestId('dc-depth-block'))).toBe(true)
    expect(follows(within(panel).getByTestId('dc-depth-block'), within(panel).getByTestId('env-title'))).toBe(true)
    expect(screen.queryByTestId('depth-caption')).toBeNull()
  })

  it('N5: the usage block stays when the pop-up switches to Defense', () => {
    renderModal('wr1')
    fireEvent.click(screen.getByTestId('dc-unit-defense'))
    const usage = screen.getByTestId('dc-usage-block')
    expect(follows(usage, screen.getByTestId('dc-depth-block'))).toBe(true)
  })

  it('18: the games-played grid carries no depth list', () => {
    renderModal('wr1')
    openTab('overview')
    const overview = within(screen.getByTestId('body-panel-overview'))
    expect(overview.getByText('Games played')).toBeInTheDocument()
    expect(overview.queryByText(/Depth chart/)).toBeNull()
    expect(overview.queryByText(/No depth chart data/)).toBeNull()
  })

  it('19: a player on no NFL team reads degraded in the depth chart card', () => {
    renderModal('fa')
    const depth = within(screen.getByTestId('body-panel-team'))
    expect(depth.getByText('No depth chart — not on an NFL team.')).toBeInTheDocument()
    expect(depth.queryByTestId('dc-formation')).toBeNull()
  })

  it('20: with no oline wired the line reads loading and the starters still render', () => {
    renderModal('wr1')
    expect(screen.getByText('Loading offensive line…')).toBeInTheDocument()
    expect(screen.getByTestId('dc-player-wr1')).toBeInTheDocument()
    expect(screen.getByTestId('dc-player-qb1')).toBeInTheDocument()
  })
})
