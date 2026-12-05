// @vitest-environment jsdom
// Team-tab polish slice C — the snapshot card rendered directly.
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup } from '@testing-library/react'
import { EnvironmentSection } from './EnvironmentSection'
import { TIER_TEXT } from './tierScale'
import { finishBand } from '../../utils/overviewPerformance'
import { SNAPSHOT_GROUPS } from '../../utils/teamSnapshot'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const IDS = SNAPSHOT_GROUPS.flatMap(g => g.metrics)

function game(k, { allowed = true } = {}) {
  return {
    week: 1, seasonType: 'REG', opponent: 'X',
    off: {
      plays: 60, passPlays: 30, proePlays: 60, proeXpassSum: 28,
      epaSum: 100 - k, epaPlays: 60, passEpaSum: 100 - k, passEpaPlays: 30, rushEpaSum: 100 - k, rushEpaPlays: 30,
      successes: 24, successPlays: 60, rzTrips: 3, rzTdTrips: 1,
      neutralSeconds: 600 + k, neutralGaps: 20, pointsScored: 100 - k,
    },
    def: { epaSum: k, epaPlays: 60, ...(allowed ? { pointsAllowed: 10 + k } : {}) },
  }
}

// Team Tk scores 100 − k points, so its points-per-game rank is exactly k.
const code = k => `T${String(k).padStart(2, '0')}`
const league = (n, opts) => ({
  complete: true,
  teams: Object.fromEntries(Array.from({ length: n }, (_, i) => [code(i + 1), { games: [game(i + 1, opts)] }])),
})

function renderCard(rank, { n = 26, pack = league(n), teamContextByYear } = {}) {
  return render(
    <EnvironmentSection
      careerStats={{ 2025: { p: { team: code(rank) } } }}
      teamContextByYear={teamContextByYear ?? { 2025: pack }}
      playerId="p"
      envAxisSeasons={['2025']}
      phaseLiveSeason={null}
      phaseLiveSeasonComplete={false}
      currentTeam="FA"
    />
  )
}

describe('EnvironmentSection', () => {
  it('N7: tier classes at ranks 12, 13, 24 and 25', () => {
    for (const [rank, cls] of [[12, 'text-dp-scale-5'], [13, 'text-dp-scale-4'], [24, 'text-dp-scale-4'], [25, 'text-dp-muted']]) {
      renderCard(rank)
      const el = screen.getByTestId('env-rank-pointsPerGame')
      expect(el).toHaveTextContent(String(rank))
      expect(el, `rank ${rank}`).toHaveClass(cls)
      expect(el, `rank ${rank}`).toHaveClass(TIER_TEXT[finishBand(rank)])
      cleanup()
    }
  })

  it('N7b: game-script ranks whose volume meaning cuts both ways stay neutral', () => {
    renderCard(2)
    for (const id of ['marginPerGame', 'pointsAllowedPerGame', 'defEpaPerPlay']) {
      const el = screen.getByTestId(`env-rank-${id}`)
      expect(el, id).toHaveClass('text-dp-text-2')
      expect(el.className, id).not.toMatch(/text-dp-scale-|text-dp-muted/)
    }
    expect(screen.getByTestId('env-rank-pointsPerGame').className).toMatch(/text-dp-scale-|text-dp-muted/)
  })

  it('N8: a missing metric reads — with no rank', () => {
    renderCard(2, { pack: league(3, { allowed: false }) })
    expect(screen.getByTestId('env-value-pointsAllowedPerGame').textContent).toBe('—')
    expect(screen.getByTestId('env-value-marginPerGame').textContent).toBe('—')
    expect(screen.queryByTestId('env-rank-pointsAllowedPerGame')).toBeNull()
  })

  it('N8b: a resolved team with no complete load says so', () => {
    renderCard(2, { teamContextByYear: { 2025: { complete: false, teams: {} } } })
    expect(screen.getByText('No complete team data loaded for his seasons.')).toBeInTheDocument()
    expect(screen.queryByText(/No seasons in the last/)).toBeNull()
  })

  it('N9: no splits block, and "of N" lives only in the tooltips', () => {
    const { container } = renderCard(2)
    expect(container.textContent).not.toContain('Splits')
    expect(container.textContent).not.toMatch(/ of \d+/)
    for (const id of IDS) {
      expect(screen.getByTestId(`env-rank-${id}`).getAttribute('title'), id)
        .toMatch(/^\d+(st|nd|rd|th) of \d+ · league median /)
    }
  })
})
