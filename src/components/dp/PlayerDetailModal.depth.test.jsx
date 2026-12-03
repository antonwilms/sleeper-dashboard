// @vitest-environment jsdom
//
// The pop-up's §depth (dp/DepthSection.jsx). In-season fixture modelled on
// PlayerDetailModal.seasonPhase.test.jsx: wr1 is WR1 in 2025 and WR2 in the live season, so a chart
// reading the wrong basis cannot agree with the rail.
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'
import { liveSeasonLines } from '../../utils/liveSeasonLog'

expect.extend(jestDomMatchers)
afterEach(cleanup)

vi.stubGlobal('IntersectionObserver', class {
  observe() {}
  disconnect() {}
})
Element.prototype.scrollIntoView = vi.fn()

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

const renderModal = (playerId) => render(
  <MemoryRouter><ProfileDataContext.Provider value={context}>
    <PlayerDetailModal playerId={playerId} myTeamName="My Team" />
  </ProfileDataContext.Provider></MemoryRouter>
)

describe('PlayerDetailModal — §depth', () => {
  it('15: rank and points are the rank rail\'s', () => {
    renderModal('wr1')
    const railRow = [...screen.getByText('RANK · 2026 SO FAR').parentElement.querySelectorAll('div.rounded-md')]
      .find(r => r.textContent.includes('Test Receiver'))
    const railRank = within(railRow).getByTestId('rail-rank-tot').textContent
    expect(railRank).toBe('2')
    const points = liveSeasonLines(liveWeeklyRows.weeks, scoringSettings).wr1.points.toFixed(1)
    expect(screen.getByTestId('dc-rank-wr1').textContent).toBe(`WR${railRank} · ${points} pts`)
  })

  it('16: only the subject\'s headshot is ringed', () => {
    const { container } = renderModal('wr1')
    const ringed = container.querySelectorAll('[data-subject="true"]')
    expect(ringed).toHaveLength(1)
    expect(screen.getByTestId('dc-slot-LWR').contains(ringed[0])).toBe(true)
    expect(ringed[0].className).toContain('ring-2')
    expect(screen.getByTestId('dc-slot-QB').querySelector('[data-subject]')).toBeNull()
  })

  it('17: §depth sits directly after §availability and is in the index', () => {
    const { container } = renderModal('wr1')
    const depth = container.querySelector('section#depth')
    expect(depth).not.toBeNull()
    expect(container.querySelector('section#availability').nextElementSibling).toBe(depth)
    expect(screen.getByRole('button', { name: 'Depth chart' })).toBeInTheDocument()
  })

  it('18: §availability no longer carries a depth list', () => {
    const { container } = renderModal('wr1')
    const availability = within(container.querySelector('section#availability'))
    expect(availability.queryByText(/Depth chart/)).toBeNull()
    expect(availability.queryByText(/No depth chart data/)).toBeNull()
  })

  it('19: a player on no NFL team reads degraded in §depth', () => {
    const { container } = renderModal('fa')
    const depth = within(container.querySelector('section#depth'))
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
