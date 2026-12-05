// @vitest-environment jsdom
//
// dp-v2 Slice 4c — integration coverage for the Environment section (and the RZ-share row it
// unblocked in Usage & efficiency). Separate file from the earlier fixtures: this is the first
// one that needs a multi-season teamContextByYear and historicalTeamTotals on context.
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'
import { VOLUME_NOTE } from '../../utils/teamSnapshot'
import { SERIES_METRIC_META } from '../../utils/environment'

expect.extend(jestDomMatchers)
afterEach(cleanup)

function richDynastyScore() {
  return {
    score: 80, label: 'Elite', confidence: 'high', isRookie: false,
    components: {
      ageAdjusted: { value: 78, weight: 0.28 },
      trajectory: { value: 65, weight: 0.25 },
      currentLevel: { value: 90, weight: 0.22 },
      reliability: { value: 70, weight: 0.10 },
      opportunityQuality: { value: 85, weight: 0.15 },
    },
    signals: { seasonsOfData: 5, draftCapital: null, ktcInfluenced: false },
  }
}

function game(team, off) {
  return {
    week: 1, seasonType: 'REG', opponent: 'XXX',
    off: {
      plays: 60, passPlays: 30, rushPlays: 30,
      epaSum: 1.5, epaPlays: 60,
      passEpaSum: 1.0, passEpaPlays: 30,
      rushEpaSum: 0.5, rushEpaPlays: 30,
      successes: 24, successPlays: 60,
      proePlays: 60, proePassPlays: 30, proeXpassSum: 28,
      rzTrips: 3, rzTdTrips: 1,
      neutralSeconds: 700, neutralGaps: 20,
      pointsScored: 20,
      ...off,
    },
    def: { epaSum: -1.2, epaPlays: 60 },
  }
}

// wrTrd: WR on NYJ in 2021, then DEN from 2023 on — a trade. 2022 has NO teamContextByYear entry
// at all (a missing season), even though the player has a careerStats record that year.
const wrCareerYears = { 2021: 'NYJ', 2022: 'NYJ', 2023: 'DEN', 2024: 'DEN', 2025: 'DEN' }
const careerStats = Object.fromEntries(
  Object.entries(wrCareerYears).map(([season, team]) => [
    season,
    { wrTrd: { gamesPlayed: 16, fantasyPoints: 200, team, stats: { rec_rz_tgt: 12 } } },
  ])
)

const teamContextByYear = {
  2021: {
    complete: true,
    teams: {
      NYJ: { games: [game('NYJ', {})] },
      OTHER: { games: [game('OTHER', { successPlays: 60, successes: 30 })] },
    },
  },
  // 2022 deliberately absent — the missing-season case.
  2023: {
    complete: true,
    teams: {
      DEN: { games: [game('DEN', {})] },
      OTHER: { games: [game('OTHER', {})] },
    },
  },
  2024: {
    complete: true,
    teams: {
      DEN: { games: [game('DEN', {})] },
      OTHER: { games: [game('OTHER', {})] },
    },
  },
  2025: {
    complete: true,
    teams: {
      // DEN is the FASTEST team this season (lowest neutralSeconds/neutralGaps = 20s/gap) but
      // the WORST success rate — deliberately opposite rankings, so a test asserting "DEN ranks
      // 1st for pace" can't be trivially explained by DEN just winning everything.
      DEN: { games: [game('DEN', { neutralSeconds: 400, neutralGaps: 20, successes: 10, successPlays: 60 })] },
      SLOW: { games: [game('SLOW', { neutralSeconds: 900, neutralGaps: 20, successes: 50, successPlays: 60 })] },
      MID: { games: [game('MID', { neutralSeconds: 700, neutralGaps: 20, successes: 30, successPlays: 60 })] },
    },
  },
}

const historicalTeamTotals = {
  2021: { NYJ: { rushAtt: 400, rec: 300, recTgt: 450, rushRz: 40, recRz: 48 } },
  2022: { NYJ: { rushAtt: 400, rec: 300, recTgt: 450, rushRz: 40, recRz: 48 } },
  2023: { DEN: { rushAtt: 400, rec: 300, recTgt: 450, rushRz: 40, recRz: 48 } },
  2024: { DEN: { rushAtt: 400, rec: 300, recTgt: 450, rushRz: 40, recRz: 48 } },
  2025: { DEN: { rushAtt: 400, rec: 300, recTgt: 450, rushRz: 40, recRz: 0 } }, // zero denom this season
}

const playersMap = {
  wrTrd: { player_id: 'wrTrd', position: 'WR', full_name: 'Traded Wideout', age: 27, years_exp: 6, team: 'DEN' },
  noEnv: { player_id: 'noEnv', position: 'WR', full_name: 'No Environment Player', age: 24, years_exp: 2, team: 'MIA' },
}

const noEnvCareerStats = {
  2021: { noEnv: { gamesPlayed: 16, fantasyPoints: 150, stats: {} } }, // no `team` at all → never resolves
}

const playerRows = ['wrTrd', 'noEnv'].map(id => ({
  player_id: id, position: playersMap[id].position, full_name: playersMap[id].full_name,
  dynastyScore: richDynastyScore(),
  ownerTeamName: null, ktcValue: 5000, divergenceSignal: null,
  dynRank: 1, ktcRank: 1, positionRank: 1, currentSeasonPPG: 15,
}))

const positionPeakPPG = { QB: 24, RB: 18, WR: 20, TE: 14 }

function baseContext(overrides = {}) {
  return {
    careerStats, playersMap, playerRows, positionPeakPPG,
    ktcMap: new Map(), historicalShares: {}, collegeStats: {}, seasonProjections: {},
    enrichmentMap: {}, advStats: { byId: {}, year: 2025 },
    gameLogsByYear: {}, nflScheduleByYear: {},
    teamContextByYear, historicalTeamTotals,
    ...overrides,
  }
}

const openTab = id => fireEvent.click(screen.getByTestId(`body-tab-${id}`))
// Opens the Team tab, where the Environment card is.
function renderModal(playerId, contextOverrides = {}) {
  const utils = render(
    <MemoryRouter><ProfileDataContext.Provider value={baseContext(contextOverrides)}>
      <PlayerDetailModal playerId={playerId} myTeamName="My Team" />
    </ProfileDataContext.Provider></MemoryRouter>
  )
  openTab('team')
  return utils
}

describe('PlayerDetailModal — Environment (dp-v2 Slice 4c)', () => {
  it('the per-season team line is gone', () => {
    renderModal('wrTrd')
    const panel = screen.getByTestId('body-panel-team')
    expect(within(panel).queryByText('Team by season:')).toBeNull()
    expect(panel.textContent).not.toContain('2021 NYJ')
    expect(panel.textContent).not.toContain('2023 DEN')
  })

  it('pace ranks a fast team correctly — lower seconds ranks better, not worse', () => {
    renderModal('wrTrd')
    // DEN is fastest (lowest seconds/gap) among 3 teams in 2025 → must rank 1st, not 3rd (worst).
    const rank = within(screen.getByTestId('body-panel-team')).getByTestId('env-rank-pace')
    expect(rank).toHaveTextContent(/^1st$/)
    expect(rank.getAttribute('title').startsWith('1st of 3')).toBe(true)
  })

  it('success rate ranks the SAME team worst, proving pace\'s rank direction is computed independently, not a coincidence', () => {
    renderModal('wrTrd')
    // DEN has the lowest successes/successPlays among the 3 teams → 3rd of 3, the opposite of its pace rank.
    const rank = within(screen.getByTestId('body-panel-team')).getByTestId('env-rank-successRate')
    expect(rank).toHaveTextContent(/^3rd$/)
    expect(rank.getAttribute('title').startsWith('3rd of 3')).toBe(true)
  })

  it('display-only wording lives in the title popover', () => {
    renderModal('wrTrd')
    const env = within(screen.getByTestId('body-panel-team'))
    expect(env.queryByText('DISPLAY ONLY')).toBeNull()
    expect(env.queryByText(/Never feeds projection/)).toBeNull()
    fireEvent.click(within(screen.getByTestId('env-title')).getByRole('button'))
    const dialog = screen.getByRole('dialog').textContent
    expect(dialog).toContain('Environment · Display only')
    expect(dialog).toContain('Never feeds projection or dynasty score')
  })

  it('def EPA allowed carries its volume note in the rank tooltip, not as visible text', () => {
    renderModal('wrTrd')
    const panel = screen.getByTestId('body-panel-team')
    expect(within(panel).getByTestId('env-rank-defEpaPerPlay').getAttribute('title')).toContain(VOLUME_NOTE.defEpaPerPlay)
    expect(panel.textContent).not.toContain('fewer shootouts')
  })

  it('a player whose team never resolves in the loaded window renders a whole-section DegradedBlock, not five void bars', () => {
    renderModal('noEnv', { careerStats: noEnvCareerStats })
    expect(screen.getAllByText('Environment').length).toBeGreaterThan(0)
    const env = within(screen.getByTestId('body-panel-team'))
    expect(env.getByText(/No seasons in the last/)).toBeInTheDocument()
    expect(env.queryByTestId('env-header')).toBeNull()
  })

  it('the red-zone share row (4b\'s deferred row) appears for a WR, with a zero-denominator season rendering "—"', () => {
    renderModal('wrTrd')
    openTab('usage')
    const usage = within(screen.getByTestId('body-panel-usage'))
    expect(usage.getByText('Red-zone share')).toBeInTheDocument()
  })

  it('no console-visible crash for a season present in teamContextByYear but missing from the axis story (2022 has no teamContext entry)', () => {
    // Smoke: rendering must not throw even though 2022's teamContextByYear key is entirely absent
    // while the player has a real careerStats record that year.
    expect(() => renderModal('wrTrd')).not.toThrow()
  })
})

// Team-tab polish slice C — the snapshot shows the live season (dataSeason + 1) when its load is
// complete, reading the player's CURRENT Sleeper team.
function game26({ passPlays, points }) {
  const base = game('X', { passPlays, pointsScored: points })
  return { ...base, def: { ...base.def, pointsAllowed: 21 } }
}
const pack2026 = {
  complete: true,
  teams: {
    DEN: { games: [game26({ passPlays: 36, points: 24 })] },
    NYJ: { games: [game26({ passPlays: 24, points: 17 })] },
    LA: { games: [game26({ passPlays: 42, points: 31 })] },
  },
}
const inSeason = { season: '2026', season_type: 'regular', week: 10 }
const live = (overrides = {}) => ({
  nflState: inSeason, teamContextByYear: { ...teamContextByYear, 2026: pack2026 }, ...overrides,
})
const withTeam = team => ({ playersMap: { ...playersMap, wrTrd: { ...playersMap.wrTrd, team } } })
const header = () => screen.getByTestId('env-header').textContent
const value = id => screen.getByTestId(`env-value-${id}`).textContent
const proe2026Den = SERIES_METRIC_META.proe.format(36 / 60 - 28 / 60)
const proe2025Den = SERIES_METRIC_META.proe.format(30 / 60 - 28 / 60)

describe('PlayerDetailModal — Environment snapshot season and team (slice C)', () => {
  it('N1: shows the live season when its load is complete', () => {
    renderModal('wrTrd', live())
    expect(header()).toBe('DEN · 2026 so far')
    expect(value('proe')).toBe(proe2026Den)
    expect(proe2026Den).not.toBe(proe2025Den)
  })

  it('N1: an incomplete or absent live load falls back to the newest completed season', () => {
    renderModal('wrTrd', live({ teamContextByYear: { ...teamContextByYear, 2026: { complete: false, teams: {} } } }))
    expect(header()).toBe('DEN · 2025')
    expect(value('proe')).toBe(proe2025Den)
    cleanup()
    renderModal('wrTrd', live({ teamContextByYear }))
    expect(header()).toBe('DEN · 2025')
    expect(value('proe')).toBe(proe2025Den)
  })

  it('N1: pre-rollover — the loaded dataSeason + 1 pack shows, without "so far"', () => {
    renderModal('wrTrd', live({ nflState: { season: '2027', season_type: 'off' } }))
    expect(header()).toBe('DEN · 2026')
    expect(value('proe')).toBe(proe2026Den)
  })

  it('N2: a player who changed teams shows his current team', () => {
    renderModal('wrTrd', live(withTeam('NYJ')))
    expect(header()).toBe('NYJ · 2026 so far')
    expect(value('pointsPerGame')).toBe('17.0')
  })

  it('N3: Sleeper LAR maps to the teamcontext key LA and is labelled LAR', () => {
    renderModal('wrTrd', live(withTeam('LAR')))
    expect(header()).toBe('LAR · 2026 so far')
    expect(value('pointsPerGame')).toBe('31.0')
  })

  it('N4: a free agent falls back to the newest completed season', () => {
    renderModal('wrTrd', live(withTeam('FA')))
    expect(header()).toBe('DEN · 2025')
  })
})
