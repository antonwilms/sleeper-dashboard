// @vitest-environment jsdom
//
// The pop-up's fact strip and Window select against Market over the same data. Fixture shape follows
// Market.factViews.test.jsx.
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'
import { PlayerDetailTabs } from './PlayerDetailTabs'
import { Market } from '../market/Market'
import { usableLiveSeason } from '../../utils/inSeasonEvidence'
import { deriveDataSeason } from '../../utils/environment'

expect.extend(jestDomMatchers)
afterEach(() => {
  cleanup()
  for (const k of ['market-sort', 'market-column-set', 'market-window', 'market-stats-mode', 'market-filters']) {
    localStorage.removeItem(k)
  }
})

const SNAP = { off_snp: 800, tm_off_snp: 1000 }
const row = (gp, fp, stats, team = 'DAL') => ({
  gamesPlayed: gp, gamesStarted: gp, fantasyPoints: fp, scoringBasis: 'league', team, stats: { ...SNAP, ...stats },
})
const wr = (gp, fp, recYd) => row(gp, fp, { rec_tgt: 100, rec: 70, rec_yd: recYd, rec_td: 5, rush_att: 2, rush_yd: 10 })
const careerStats = {
  2023: {
    w1: wr(14, 210, 800), w2: wr(3, 30, 150), w3: wr(17, 170, 700),
    q1: row(17, 340, { pass_att: 500, pass_cmp: 330, pass_yd: 3800, pass_td: 28, rush_att: 40, rush_yd: 150 }, 'KC'),
    r1: row(17, 180, { rush_att: 220, rush_yd: 900, rush_td: 6, rec_tgt: 40, rec: 30, rec_yd: 200 }, 'SF'),
  },
  2024: {
    w1: wr(26, 260, 900), w2: wr(17, 340, 1000), w3: wr(17, 255, 800), w4: wr(5, 50, 300),
    q1: row(17, 374, { pass_att: 550, pass_cmp: 370, pass_yd: 4000, pass_td: 32, rush_att: 45, rush_yd: 200 }, 'KC'),
    r1: row(17, 190, { rush_att: 240, rush_yd: 1000, rush_td: 8, rec_tgt: 45, rec: 35, rec_yd: 250 }, 'SF'),
  },
}
const liveTotals = {
  season: 2025, complete: true,
  players: { w1: wr(5, 60, 300), w2: wr(5, 100, 400), q1: row(5, 110, { pass_att: 150, pass_cmp: 100, pass_yd: 1200, pass_td: 9 }, 'KC') },
}
const playerMap = {
  q1: { player_id: 'q1', position: 'QB', full_name: 'Quarterback One', team: 'KC' },
  r1: { player_id: 'r1', position: 'RB', full_name: 'Running Back One', team: 'SF' },
  w1: { player_id: 'w1', position: 'WR', full_name: 'Receiver One', team: 'DAL' },
  w2: { player_id: 'w2', position: 'WR', full_name: 'Receiver Two', team: 'DAL' },
  w3: { player_id: 'w3', position: 'WR', full_name: 'Receiver Three', team: 'DAL' },
  w4: { player_id: 'w4', position: 'WR', full_name: 'Receiver Four', team: 'DAL' },
}
const playerRows = Object.values(playerMap).map((p, i) => ({
  player_id: p.player_id, position: p.position, full_name: p.full_name, nfl_team: 'DAL',
  dynastyScore: { score: 50 + i, label: 'Solid', confidence: 'high' }, ktcValue: 1000 + i, ownerTeamName: null,
}))

const contextFor = totals => ({
  careerStats, playersMap: playerMap, playerRows, currentSeasonTotals: totals,
  ktcMap: new Map(), historicalShares: {}, collegeStats: {}, seasonProjections: {},
  enrichmentMap: {}, advStats: { byId: {}, year: 2024 }, gameLogsByYear: {}, nflScheduleByYear: {},
})
// Market's live input is the same value the pop-up derives from the totals.
const marketFor = totals => (
  <Market
    playerRows={playerRows} loaded careerStats={careerStats} playerMap={playerMap} currentSeasonTotals={totals}
    liveSeasonUsable={usableLiveSeason(totals, deriveDataSeason(careerStats))}
    myTeamName="Me" onOpenPlayerDetail={vi.fn()}
  />
)
const withContext = (totals, children) => (
  <MemoryRouter><ProfileDataContext.Provider value={contextFor(totals)}>{children}</ProfileDataContext.Provider></MemoryRouter>
)
const renderModal = (playerId, totals = liveTotals) =>
  render(withContext(totals, <PlayerDetailModal playerId={playerId} myTeamName="Me" />))

// Market's FP/G cell: the value is the cell's first text node, the rank its titled span.
function marketFpPerG(playerName, totals = liveTotals) {
  render(marketFor(totals))
  const headers = screen.getAllByRole('columnheader').map(h => h.textContent.trim().replace(/ [↑↓]$/, ''))
  const cell = screen.getByText(playerName).closest('tr').querySelectorAll('td')[headers.indexOf('FP/G')]
  const rank = cell.querySelector('span[title]')
  const out = { value: cell.firstChild.textContent, rank: rank ? Number(rank.textContent.replace('#', '')) : null }
  cleanup()
  return out
}
function stripFpPerG(playerId) {
  renderModal(playerId)
  const rank = screen.queryByTestId('fact-fpPerG-rank')
  const out = {
    value: screen.getByTestId('fact-fpPerG-value').textContent,
    rank: rank ? Number(rank.textContent.replace(/^WR/, '')) : null,
    track: screen.queryByTestId('fact-fpPerG-track') != null,
  }
  cleanup()
  return out
}

describe('PlayerDetailModal — fact strip against Market', () => {
  it('8: FP/G value and rank equal Market\'s in the default window', () => {
    const market = marketFpPerG('Receiver One')
    const strip = stripFpPerG('w1')
    expect(market.rank).not.toBeNull()
    expect(strip.value).toBe(market.value)
    expect(strip.rank).toBe(market.rank)
  })

  it('8b: the Career window applies Market\'s games floor', () => {
    localStorage.setItem('market-window', 'career')
    // Max career games 45 (w1) → half-of-max floor 23; Career's floor is 32. w2 has 25, w3 34.
    const under = marketFpPerG('Receiver Two')
    const underStrip = stripFpPerG('w2')
    expect(under.rank).toBeNull()
    expect(underStrip.value).toBe(under.value)
    expect(underStrip.rank).toBeNull()
    expect(underStrip.track).toBe(false)

    const over = marketFpPerG('Receiver Three')
    const overStrip = stripFpPerG('w3')
    expect(over.rank).not.toBeNull()
    expect(overStrip.value).toBe(over.value)
    expect(overStrip.rank).toBe(over.rank)
  })

  it('9: the window is shared with Market, and a stale stored id is left alone', () => {
    const both = totals => withContext(totals, (
      <>
        <div data-testid="market-host">{marketFor(totals)}</div>
        <PlayerDetailTabs
          tabs={['w1']} activeTab="w1" onSelectTab={vi.fn()} onCloseTab={vi.fn()} onCloseAll={vi.fn()}
          onOpenPlayerDetail={vi.fn()} myTeamName="Me"
        />
      </>
    ))
    const marketSelect = () => within(screen.getByTestId('market-host')).getByRole('combobox', { name: 'Window' })

    render(both(liveTotals))
    fireEvent.change(screen.getByTestId('popup-window'), { target: { value: '2023' } })
    expect(localStorage.getItem('market-window')).toBe('2023')
    expect(marketSelect().value).toBe('2023')
    cleanup()

    localStorage.setItem('market-window', '2024')
    render(both(liveTotals))
    expect(screen.getByTestId('popup-window').value).toBe('2024')
    cleanup()

    localStorage.setItem('market-window', 'live')
    render(both({ ...liveTotals, complete: false }))
    expect(screen.getByTestId('popup-window').value).toBe('2024')
    expect(marketSelect().value).toBe('2024')
    expect(localStorage.getItem('market-window')).toBe('live')
  })

  it('10: each position gets its own set; no rank under the floor; no value reads —', () => {
    const ids = () => [...screen.getByTestId('fact-strip').children].map(el => el.dataset.testid.replace('fact-', ''))
    renderModal('q1')
    expect(ids()).toEqual(['fpPerG', 'fp', 'passAttPerG', 'carryShare', 'looksPerG'])
    expect(screen.queryByTestId('fact-snapPct')).toBeNull()
    cleanup()

    renderModal('r1')
    expect(ids()).toContain('carryShare')
    expect(ids()).not.toContain('tgtShare')
    cleanup()

    // 2024: w4 has 5 games, under half of the pool's 26.
    localStorage.setItem('market-window', '2024')
    renderModal('w4')
    expect(screen.getByTestId('fact-fpPerG-value').textContent).toBe('10.0')
    expect(screen.queryByTestId('fact-fpPerG-rank')).toBeNull()
    expect(screen.queryByTestId('fact-fpPerG-track')).toBeNull()
    cleanup()

    // The live window holds no row for w3.
    localStorage.setItem('market-window', 'live')
    renderModal('w3')
    expect(screen.getByTestId('fact-fpPerG-value').textContent).toBe('—')
    expect(screen.queryByTestId('fact-fpPerG-rank')).toBeNull()
  })
})
