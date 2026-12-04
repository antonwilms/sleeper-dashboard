// @vitest-environment jsdom
//
// The facts-first pop-up (popup-tabs-d2a): header, five body tabs, Model last, and the move of every
// former section into a tab with nothing dropped.
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'

expect.extend(jestDomMatchers)
afterEach(() => { cleanup(); localStorage.removeItem('market-window') })

const makeWeekly = (n, val) => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), val]))
const season = (ppg) => ({ gamesPlayed: 16, fantasyPoints: ppg * 16, team: 'DAL', weeklyPoints: makeWeekly(16, ppg), stats: { rec_tgt: 100 } })
const careerStats = {
  2022: { a1: season(12), b1: season(12) },
  2023: { a1: season(14), b1: season(14) },
  2024: { a1: season(18), b1: season(17) },
}
const person = (id, full_name) => ({ player_id: id, position: 'WR', full_name, age: 26, years_exp: 5, team: 'DAL', status: 'Active', depth_chart_position: id === 'a1' ? 'LWR' : 'RWR', depth_chart_order: 1 })
const playersMap = { a1: person('a1', 'Alpha Receiver'), b1: person('b1', 'Bravo Receiver') }

const dynastyScore = {
  score: 83, label: 'Elite', confidence: 'high', isRookie: false,
  components: {
    ageAdjusted: { value: 78, weight: 0.28 }, trajectory: { value: 65, weight: 0.25 },
    currentLevel: { value: 90, weight: 0.22 }, reliability: { value: 70, weight: 0.10 },
    opportunityQuality: { value: 85, weight: 0.15 },
  },
  signals: { isBreakout: true, seasonsOfData: 3, draftCapital: null, ktcInfluenced: false },
}
const playerRows = [{
  player_id: 'a1', position: 'WR', full_name: 'Alpha Receiver', dynastyScore, ownerTeamName: 'My Team',
  ktcValue: 7654, divergenceSignal: null, dynRank: 1, ktcRank: 1, positionRank: 1, currentSeasonPPG: 18,
}]

const context = {
  careerStats, playersMap, playerRows,
  positionPeakPPG: { QB: 24, RB: 18, WR: 20, TE: 14 },
  ktcMap: new Map([['a1', { value: 7654 }]]), historicalShares: {}, collegeStats: {},
  seasonProjections: { a1: { projectedPPG: 21.3, projectedGames: 16, confidence: 'high', factors: {}, adjustmentSummary: ['Age curve: entering prime'] } },
  enrichmentMap: {}, advStats: { byId: {}, year: 2024 },
  gameLogsByYear: {}, nflScheduleByYear: {}, teamContextByYear: {},
  rosterTeams: [{ teamName: 'My Team', starters: [{ id: 'a1' }], bench: [], reserve: [], taxi: [] }],
}

const renderModal = (playerId = 'a1') => render(
  <MemoryRouter><ProfileDataContext.Provider value={context}>
    <PlayerDetailModal playerId={playerId} myTeamName="My Team" />
  </ProfileDataContext.Provider></MemoryRouter>
)
const openTab = id => fireEvent.click(screen.getByTestId(`body-tab-${id}`))
const panel = id => screen.getByTestId(`body-panel-${id}`)
const BADGE = '⚡ Breakout'

describe('PlayerDetailModal — body tabs', () => {
  it('1: every former section and figure is in exactly its tab', () => {
    renderModal()
    const places = {
      overview: [
        'testid:overview-performance', 'testid:overview-usage', 'testid:overview-environment',
        'testid:rank-rail', 'text:Games played', 'testid:overview-model-link',
      ],
      'game-log': ['text:Game log', 'text:Distribution'],
      usage: ['text:Usage & efficiency', 'testid:usage-opp-live'],
      team: ['text:Depth chart'],
      model: [
        'testid:tile-dynasty', 'testid:tile-market', 'testid:tile-next', 'testid:tile-floor', 'testid:ceiling-floor',
        'testid:career-chart-model', 'testid:chart-bar-proj', 'text:What drives the score', 'testid:model-signals',
        'text:Why next season', 'text:Closest career comps', 'text:POSITION IN PORTFOLIO',
      ],
    }
    const found = (scope, key) => {
      const [kind, value] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)]
      // "Game log" is also the tab's own label, so text lookups are scoped to the panel.
      return kind === 'testid' ? scope.queryAllByTestId(value) : scope.queryAllByText(value)
    }
    for (const tab of Object.keys(places)) {
      openTab(tab)
      const scope = within(panel(tab))
      // The Overview heatmap card is titled Environment too, so Team's card is counted inside Team only.
      if (tab === 'team') expect(scope.queryAllByText('Environment').length, 'text:Environment on team').toBe(1)
      for (const [owner, keys] of Object.entries(places)) {
        for (const key of keys) {
          expect(found(scope, key).length, `${key} on ${tab}`).toBe(owner === tab ? 1 : 0)
        }
      }
    }
  })

  it('2: "Shop this asset" is gone from every tab and from the empty state', () => {
    renderModal()
    for (const tab of ['overview', 'game-log', 'usage', 'team', 'model']) {
      openTab(tab)
      expect(screen.queryByText('Shop this asset')).toBeNull()
    }
    cleanup()
    renderModal('b1')
    expect(screen.getByText('No dynasty data available for this player.')).toBeInTheDocument()
    expect(screen.queryByText('Shop this asset')).toBeNull()
  })

  it('3: Overview first and selected, Model last, one panel mounted', () => {
    renderModal()
    expect(screen.getAllByRole('tab').map(t => t.textContent)).toEqual(['Overview', 'Game log', 'Usage', 'Team', 'Model'])
    expect(screen.getByTestId('body-tab-overview')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getAllByRole('tabpanel')).toEqual([panel('overview')])
  })

  it('4: no model figure shows in the header or on Overview', () => {
    renderModal()
    for (const scope of [screen.getByTestId('popup-header'), panel('overview')]) {
      expect(scope.querySelector('[data-testid^="tile-"]')).toBeNull()
      expect(within(scope).queryByTestId('model-signals')).toBeNull()
      expect(within(scope).queryByTestId('chart-bar-proj')).toBeNull()
      for (const forbidden of ['7,654', 'DYNASTY SCORE', 'MARKET VALUE', 'FLOOR RISK', '21.3', BADGE]) {
        expect(scope.textContent).not.toContain(forbidden)
      }
    }
    // The strings checked above do render on Model, so their absence here means something.
    openTab('model')
    for (const present of ['7,654', 'DYNASTY SCORE', 'MARKET VALUE', 'FLOOR RISK', '21.3', BADGE]) {
      expect(panel('model').textContent).toContain(present)
    }
  })

  it('5: the Overview link opens Model', () => {
    renderModal()
    fireEvent.click(screen.getByTestId('overview-model-link'))
    expect(panel('model')).toBeInTheDocument()
    expect(screen.getByTestId('body-tab-model')).toHaveAttribute('aria-selected', 'true')
  })

  it('6: the rail is a sibling of the main column, so scrolling the column does not take it away', () => {
    renderModal()
    const main = screen.getByTestId('overview-main')
    const rail = screen.getByTestId('overview-rail')
    expect(main.contains(rail)).toBe(false)
    fireEvent.scroll(main, { target: { scrollTop: 800 } })
    expect(screen.getByTestId('rank-rail')).toBeInTheDocument()
  })

  it('7: with no dynasty row the header still states the facts, with no tabs and no guessed owner', () => {
    renderModal('b1')
    expect(screen.getByTestId('popup-header').textContent).toContain('Bravo Receiver')
    expect(screen.getByTestId('fact-strip')).toBeInTheDocument()
    expect(screen.getByTestId('fact-fpPerG-value').textContent).toBe('17.0')
    expect(screen.getByText('No dynasty data available for this player.')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByText(/Owned by|Unowned/)).toBeNull()
  })
})
