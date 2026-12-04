// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProfileDataContext } from '../../context/ProfileDataContext'
import { PlayerDetailModal } from './PlayerDetailModal'
import { GLOSSARY } from '../../utils/metricGlossary'
import { PPG_RANK_MIN_GAMES } from '../../utils/weeklyRanks'

expect.extend(jestDomMatchers)
afterEach(cleanup)

// jsdom implements neither IntersectionObserver nor Element.scrollIntoView — both are used by
// the section-index highlight/scroll mechanism (dp-v2 Slice 3, task file §5). Stub both here so
// mounting the body doesn't throw.
// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeWeekly(n, val) {
  return Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), val]))
}

function richDynastyScore(overrides = {}) {
  return {
    score: 82,
    label: 'Elite',
    confidence: 'high',
    isRookie: false,
    components: {
      ageAdjusted: { value: 78, weight: 0.28 },
      trajectory: { value: 65, weight: 0.25, slope: 0.05 },
      currentLevel: { value: 90, weight: 0.22, percentile: 90 },
      reliability: { value: 70, weight: 0.10, consistencyScore: 72, durabilityScore: 68 },
      opportunityQuality: { value: 85, weight: 0.15, efficiencyPercentile: 80, volumePercentile: 88, shareScore: 75 },
    },
    signals: {
      isBreakout: true,
      isBounceBack: false,
      momentumLabel: 'accelerating',
      isTdReliant: true,
      tdDependency: 0.32,
      injurySeasonCount: 2,
      ageCurveFactor: 1.12,
      seasonsOfData: 3,
      peakSeason: { season: 2024, ppg: 19.8 },
      draftCapital: null,
      ktcInfluenced: false,
    },
    ...overrides,
  }
}

// 3 seasons of identical-shaped data for the "happy path" and null-isolation players — each at
// a distinct position so none becomes a career-comp candidate for another (keeps assertions
// simple; comps behavior itself is covered by the "comps empty" assertion below).
const careerStats = {
  2022: {
    p1: { gamesPlayed: 15, fantasyPoints: 210, team: 'DAL', weeklyPoints: makeWeekly(15, 14.0) },
    p2: { gamesPlayed: 15, fantasyPoints: 210, team: 'DAL', weeklyPoints: makeWeekly(15, 14.0) },
    p4: { gamesPlayed: 15, fantasyPoints: 210, team: 'DAL', weeklyPoints: makeWeekly(15, 14.0) },
    p5: { gamesPlayed: 15, fantasyPoints: 210, team: 'DAL', weeklyPoints: makeWeekly(15, 14.0) },
  },
  2023: {
    p1: { gamesPlayed: 16, fantasyPoints: 256, team: 'DAL', weeklyPoints: makeWeekly(16, 16.0) },
    p2: { gamesPlayed: 16, fantasyPoints: 256, team: 'DAL', weeklyPoints: makeWeekly(16, 16.0) },
    p4: { gamesPlayed: 16, fantasyPoints: 256, team: 'DAL', weeklyPoints: makeWeekly(16, 16.0) },
    p5: { gamesPlayed: 16, fantasyPoints: 256, team: 'DAL', weeklyPoints: makeWeekly(16, 16.0) },
  },
  2024: {
    p1: { gamesPlayed: 17, fantasyPoints: 306, team: 'DAL', weeklyPoints: makeWeekly(17, 18.0) },
    p2: { gamesPlayed: 17, fantasyPoints: 306, team: 'DAL', weeklyPoints: makeWeekly(17, 18.0) },
    p4: { gamesPlayed: 17, fantasyPoints: 306, team: 'DAL', weeklyPoints: makeWeekly(17, 18.0) },
    p5: { gamesPlayed: 17, fantasyPoints: 306, team: 'DAL', weeklyPoints: makeWeekly(17, 18.0) },
    // p7: one qualifying season (gp=8 >= QUALIFYING_GP) but only 5 recorded weeklyPoints entries
    // — pooledGames(5) < MIN_POOLED_GAMES(10), so computeConsistency returns a non-null object
    // whose sd is null. A null-object check alone would miss this.
    p7: { gamesPlayed: 8, fantasyPoints: 96, team: 'DAL', weeklyPoints: makeWeekly(5, 12.0) },
  },
  // p6 and p3 deliberately absent from careerStats entirely (p6: computeConsistency === null;
  // p3: non-skill-position path doesn't need career data for this test).
}

const playersMap = {
  p1: { player_id: 'p1', position: 'WR', full_name: 'Wide Receiver One', age: 26, years_exp: 5, team: 'DAL', status: 'Active' },
  p2: { player_id: 'p2', position: 'RB', full_name: 'Running Back Two', age: 27, years_exp: 6, team: 'DAL', status: 'Active' },
  p3: { player_id: 'p3', position: 'K',  full_name: 'Kicker Three',     age: 29, years_exp: 7, team: 'DAL', status: 'Active' },
  p4: { player_id: 'p4', position: 'TE', full_name: 'Tight End Four',   age: 25, years_exp: 3, team: 'DAL', status: 'Active' },
  p5: { player_id: 'p5', position: 'QB', full_name: 'Quarterback Five', age: 28, years_exp: 6, team: 'DAL', status: 'Active' },
  p6: { player_id: 'p6', position: 'RB', full_name: 'Running Back Six', age: 24, years_exp: 2, team: 'DAL', status: 'Active' },
  p7: { player_id: 'p7', position: 'WR', full_name: 'Wide Receiver Seven', age: 23, years_exp: 1, team: 'DAL', status: 'Active' },
  p8: { player_id: 'p8', position: 'WR', full_name: 'Wide Receiver Eight', age: 22, years_exp: 1, team: 'DAL', status: 'Active' },
  ghost: { player_id: 'ghost', position: 'WR', full_name: 'Ghost Player', age: 23, years_exp: 1, team: 'NYJ', status: 'Active' },
}

const playerRows = [
  {
    player_id: 'p1', position: 'WR', full_name: 'Wide Receiver One',
    dynastyScore: richDynastyScore(),
    ownerTeamName: 'My Team', ktcValue: 7200, divergenceSignal: 'undervalued',
    dynRank: 3, ktcRank: 8, positionRank: 1, currentSeasonPPG: 18.0,
  },
  {
    // components null (one of the six paths), signals present — the common "Limited Data" case.
    player_id: 'p2', position: 'RB', full_name: 'Running Back Two',
    dynastyScore: {
      score: 20, label: 'Limited Data', confidence: 'none', isRookie: false,
      components: null,
      signals: {
        isBreakout: false, isBounceBack: false, isProspect: false, isStaleData: true,
        seasonsOfData: 2, draftCapital: null, gamesPlayed: 5,
        ageCurveFactor: null, peakSeason: null, ktcInfluenced: false,
      },
    },
    ownerTeamName: null, ktcValue: 3000, divergenceSignal: null,
    dynRank: null, ktcRank: null, positionRank: 1, currentSeasonPPG: 16.0,
  },
  {
    // signals null too — the non-skill-position path (dynastyScore.js:631).
    player_id: 'p3', position: 'K', full_name: 'Kicker Three',
    dynastyScore: { score: null, label: 'N/A', confidence: 'none', isRookie: false, components: null, signals: null },
    ownerTeamName: null, ktcValue: null, divergenceSignal: null,
    dynRank: null, ktcRank: null, positionRank: null, currentSeasonPPG: 0,
  },
  {
    // projection deliberately absent from seasonProjections below.
    player_id: 'p4', position: 'TE', full_name: 'Tight End Four',
    dynastyScore: richDynastyScore(),
    ownerTeamName: null, ktcValue: 4500, divergenceSignal: 'overvalued',
    dynRank: 5, ktcRank: 2, positionRank: 1, currentSeasonPPG: 18.0,
  },
  {
    // ktcValue deliberately absent from ktcMap below.
    player_id: 'p5', position: 'QB', full_name: 'Quarterback Five',
    dynastyScore: richDynastyScore(),
    ownerTeamName: null, ktcValue: null, divergenceSignal: null,
    dynRank: null, ktcRank: null, positionRank: 1, currentSeasonPPG: 18.0,
  },
  {
    // computeConsistency(...) === null (no careerStats entries at all).
    player_id: 'p6', position: 'RB', full_name: 'Running Back Six',
    dynastyScore: richDynastyScore(),
    ownerTeamName: null, ktcValue: 5000, divergenceSignal: null,
    dynRank: null, ktcRank: null, positionRank: 2, currentSeasonPPG: 0,
  },
  {
    // computeConsistency(...) is non-null but .sd === null (pooled games < MIN_POOLED_GAMES).
    player_id: 'p7', position: 'WR', full_name: 'Wide Receiver Seven',
    dynastyScore: richDynastyScore(),
    ownerTeamName: null, ktcValue: 6000, divergenceSignal: null,
    dynRank: null, ktcRank: null, positionRank: 2, currentSeasonPPG: 12.0,
  },
  {
    // PATH A — true prospect (dynastyScore.js:690). components: null is a modelling choice,
    // not a data gap, and it's the fixture for the second-year-reporting fix's copy branch.
    player_id: 'p8', position: 'WR', full_name: 'Wide Receiver Eight',
    dynastyScore: {
      score: 62, label: 'High Prospect', confidence: 'prospect', isRookie: false,
      components: null,
      signals: {
        isBreakout: false, isBounceBack: false, isProspect: true,
        draftCapital: { round: 1, pick: 12 }, gamesPlayed: 17, seasonsOfData: 1,
        ageCurveFactor: null, peakSeason: null, ktcInfluenced: true,
      },
    },
    ownerTeamName: null, ktcValue: 5500, divergenceSignal: null,
    dynRank: null, ktcRank: null, positionRank: 3, currentSeasonPPG: 12.8,
  },
  // Deliberately no row for 'ghost' — dynastyScore itself resolves to null.
]

const ktcMap = new Map([
  ['p1', { value: 7200 }],
  ['p2', { value: 3000 }],
  ['p4', { value: 4500 }],
  ['p6', { value: 5000 }],
  ['p7', { value: 6000 }],
  // p5 and p3 intentionally absent.
])

const seasonProjections = {
  p1: { projectedPPG: 20.5, projectedGames: 16, confidence: 'high', factors: {}, adjustmentSummary: ['Age curve: entering prime', 'Efficiency trending up'] },
  p5: { projectedPPG: 19.0, projectedGames: 16, confidence: 'high', factors: {}, adjustmentSummary: [] },
  p6: { projectedPPG: 12.0, projectedGames: 16, confidence: 'low', factors: {}, adjustmentSummary: [] },
  p7: { projectedPPG: 15.0, projectedGames: 16, confidence: 'low', factors: {}, adjustmentSummary: [] },
  // p4 intentionally absent — projection === null case.
}

const positionPeakPPG = { WR: 20, RB: 18, TE: 14, QB: 24, K: 5 }

const baseContextValue = {
  careerStats,
  playersMap,
  playerRows,
  positionPeakPPG,
  ktcMap,
  historicalShares: {},
  collegeStats: {},
  seasonProjections,
  enrichmentMap: {},
  advStats: { byId: {}, year: 2025 },
}

function renderModal(playerId, { myTeamName = 'My Team', contextOverrides = {}, onNavigateAway } = {}) {
  return render(
    <MemoryRouter><ProfileDataContext.Provider value={{ ...baseContextValue, ...contextOverrides }}>
      <PlayerDetailModal playerId={playerId} myTeamName={myTeamName} onNavigateAway={onNavigateAway} />
    </ProfileDataContext.Provider></MemoryRouter>
  )
}

const openTab = id => fireEvent.click(screen.getByTestId(`body-tab-${id}`))
// Opens the Model tab straight after rendering — the model figures, signals, drivers and comps.
const renderModel = (playerId, opts) => {
  const utils = renderModal(playerId, opts)
  openTab('model')
  return utils
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('PlayerDetailModal', () => {
  it('renders the identity row: name, position, meta', () => {
    renderModal('p1')
    // "Wide Receiver One" also appears in the rank rail (p1 is its own peer).
    expect(screen.getAllByText('Wide Receiver One').length).toBeGreaterThan(0)
    expect(screen.getAllByText('WR').length).toBeGreaterThan(0)
    // the team text now lives inside a <Link>, so match the meta line by its full textContent
    expect(screen.getByText((_, el) => typeof el.className === 'string' && el.className.includes('text-[13px]') && /DAL.*Age 26.*Year 6.*Owned by you/.test(el.textContent))).toBeInTheDocument()
  })

  it('renders the four tiles with real values', () => {
    renderModel('p1')
    expect(screen.getByTestId('tile-dynasty').textContent).toContain('82')
    expect(screen.getByTestId('tile-dynasty').textContent).toContain('Elite')
    expect(screen.getByTestId('tile-market').textContent).toContain('7,200')
    expect(screen.getByTestId('tile-next').textContent).toContain('20.5')
    expect(screen.getByTestId('tile-floor').textContent).toMatch(/±\d/)
  })

  // in-season-evidence-2b-2 §8 — a scored projection carries `inSeason`; the tile then reads as rest of season.
  it('a scored projection (inSeason) relabels the tile REST OF SEASON with the prior → after n G note, and the caption/bar say rest of season', () => {
    const scored = { ...seasonProjections, p1: { ...seasonProjections.p1, projectedPPG: 18.7,
      inSeason: { n: 3, ros: { prior: 20.5, value: 18.7, weight: 0.5, k: 3 } } } }
    renderModel('p1', { contextOverrides: { seasonProjections: scored } })
    const tile = screen.getByTestId('tile-next').textContent
    expect(tile).toContain('REST OF SEASON')
    expect(tile).not.toContain('NEXT SEASON')
    expect(tile).toContain('18.7')
    expect(tile).toContain('PPG · preseason 20.5 → after 3 G')
    expect(screen.getByText(/rest of season 18\.7/)).toBeInTheDocument()
    expect(screen.getByText(/ ROS$/)).toBeInTheDocument()
  })

  // P6b Stage B §3.5 — on a start-chain record the prior/value are per remaining team game and the evidence is starts.
  it('a start-chain record (inSeason.start) reads "starter X × N% of R games left · S starts", not the preseason → after n G note', () => {
    const scored = { ...seasonProjections, p1: { ...seasonProjections.p1, projectedPPG: 6.6,
      inSeason: { n: 7, ros: { prior: 6, k: 3, weight: 0.4, value: 6.63 },
        start: { kind: 'backup', fraction: 0.4, expected: 4, remaining: 10, pNext: 0.3, starts: 2, seasonPoints: 55.5, starterPrior: 15, starterValue: 16.58, priorSource: 'live' } } } }
    renderModel('p1', { contextOverrides: { seasonProjections: scored } })
    const tile = screen.getByTestId('tile-next').textContent
    expect(tile).toContain('REST OF SEASON')
    expect(tile).toContain('PPG · starter 16.6 × 40% of 10 games left · 2 starts')
    expect(tile).not.toContain('preseason')
    expect(tile).not.toContain('after 7 G')
  })

  it('an unscored projection keeps NEXT SEASON and the games-projected note', () => {
    renderModel('p1')
    const tile = screen.getByTestId('tile-next').textContent
    expect(tile).toContain('NEXT SEASON')
    expect(tile).toContain('PPG · 16 games projected')
    expect(tile).not.toContain('REST OF SEASON')
  })

  it('Floor-risk tile shows only ±sd — no Low/Med/High word', () => {
    renderModel('p1')
    expect(screen.queryByText(/^(Low|Med|High)$/)).not.toBeInTheDocument()
  })

  it('omits the comps block when comps is empty (no candidates at p1\'s position)', () => {
    renderModel('p1')
    expect(screen.queryByText('Closest career comps')).not.toBeInTheDocument()
  })

  // "onClose fires on scrim click" / "onClose fires on Escape" moved to
  // PlayerDetailTabs.test.jsx (1b Slice v) — the scrim, panel and Escape handling now live in
  // the shell, not this body-only component. See PlayerDetailModal.jsx's header comment.

  // Brief G — each overview tile label opens its glossary definition.
  it('7. tile labels open their glossary definitions; an in-season projection points the next tile at the rest-of-season entry', () => {
    renderModel('p1')
    fireEvent.click(within(screen.getByTestId('tile-dynasty')).getByRole('button', { name: 'DYNASTY SCORE' }))
    expect(screen.getByRole('dialog').textContent).toContain(GLOSSARY.dynastyScore.definition)
    cleanup()
    renderModel('p1')
    fireEvent.click(within(screen.getByTestId('tile-next')).getByRole('button', { name: 'NEXT SEASON' }))
    expect(screen.getByRole('dialog').textContent).toContain(GLOSSARY.projectedPPG.definition)
    cleanup()
    const scored = { ...seasonProjections, p1: { ...seasonProjections.p1, projectedPPG: 18.7,
      inSeason: { n: 3, ros: { prior: 20.5, value: 18.7, weight: 0.5, k: 3 } } } }
    renderModel('p1', { contextOverrides: { seasonProjections: scored } })
    fireEvent.click(within(screen.getByTestId('tile-next')).getByRole('button', { name: 'REST OF SEASON' }))
    expect(screen.getByRole('dialog').textContent).toContain(GLOSSARY.projectedPPGRos.definition)
  })

  // ── Empty states (§4.3) ────────────────────────────────────────────────────

  it('null dynastyScore (id absent from playerRows): identity + short body, never crashes', () => {
    renderModal('ghost')
    expect(screen.getByText('Ghost Player')).toBeInTheDocument()
    expect(screen.getByText('No dynasty data available for this player.')).toBeInTheDocument()
    expect(screen.queryByText('DYNASTY SCORE')).not.toBeInTheDocument()
    // The header stands without a model row: no tabs, no panels, no guessed owner.
    expect(screen.getByTestId('popup-header')).toBeInTheDocument()
    expect(screen.getByTestId('fact-strip')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByRole('tabpanel')).toBeNull()
    expect(screen.queryByText(/Unowned|Owned by/)).toBeNull()
  })

  it('null dynastyScore.components: one explanatory line, not five bars', () => {
    renderModel('p2')
    expect(screen.getByText('Component breakdown not available for this player.')).toBeInTheDocument()
    expect(screen.queryByText('Age-adjusted')).not.toBeInTheDocument()
  })

  it('null dynastyScore.signals: SIGNALS rail section omitted', () => {
    renderModel('p3')
    expect(screen.queryByText('SIGNALS')).not.toBeInTheDocument()
  })

  // ── second-year-reporting fix: null-components copy (§3.2) ─────────────────

  it('prospect path (signals.isProspect): drivers copy explains the modelling choice, not the generic "not available" text', () => {
    renderModel('p8')
    expect(screen.getByText(/Scored on the prospect path/)).toBeInTheDocument()
    expect(screen.queryByText('Component breakdown not available for this player.')).not.toBeInTheDocument()
  })

  it('prospect path with draftCapital: the draft slot is shown', () => {
    renderModel('p8')
    expect(screen.getByText(/Round 1, Pick 12/)).toBeInTheDocument()
  })

  it('null signals entirely (non-skill position, p3) does not throw on signals?.isProspect and keeps the generic copy', () => {
    renderModel('p3')
    expect(screen.getByText('Component breakdown not available for this player.')).toBeInTheDocument()
  })

  it('null projection: Next-season tile shows "—", no projection bar, chips omitted', () => {
    renderModel('p4')
    expect(screen.getByTestId('tile-next').textContent).toContain('—')
    expect(screen.queryByText(/'\d\d proj/)).not.toBeInTheDocument()
  })

  it('null ktcValue: Market value tile shows "—"', () => {
    renderModel('p5')
    expect(screen.getByTestId('tile-market').textContent).toContain('—')
  })

  it('computeConsistency === null: Floor risk shows "—"', () => {
    renderModel('p6')
    expect(screen.getByTestId('tile-floor').textContent).toContain('—')
  })

  it('computeConsistency non-null but sd === null: Floor risk shows "—" (null-object check alone would miss this)', () => {
    renderModel('p7')
    expect(screen.getByTestId('tile-floor').textContent).toContain('—')
  })

  it('POSITION IN PORTFOLIO reads "—" with a not-yours note when the player is not the user\'s', () => {
    renderModel('p4')
    expect(screen.getByText('Not on your roster.')).toBeInTheDocument()
  })

  it('POSITION IN PORTFOLIO computes a real share when the player is the user\'s', () => {
    renderModel('p1')
    expect(screen.getByText("Share of your roster's total market value.")).toBeInTheDocument()
  })

  it('the rank rail is on Overview; portfolio share and signals are on Model', () => {
    renderModal('p1')
    expect(screen.getByText('RANK · 2024')).toBeInTheDocument()
    expect(screen.queryByText('POSITION IN PORTFOLIO')).toBeNull()
    expect(screen.queryByText('SIGNALS')).toBeNull()
    openTab('model')
    expect(screen.getByText('POSITION IN PORTFOLIO')).toBeInTheDocument()
    expect(screen.getByText('SIGNALS')).toBeInTheDocument()
  })

  it('"Why next season" is a card heading once, on Model', () => {
    renderModel('p1')
    expect(screen.getAllByText('Why next season')).toHaveLength(1)
  })
})

describe('PlayerDetailModal — headshot, position badge and team logo (sleeper-images.md)', () => {
  // Numeric-id player added for this describe only — the shared fixtures above stay untouched.
  const photoOverrides = () => ({
    contextOverrides: {
      playersMap: {
        ...playersMap,
        '4046': { player_id: '4046', position: 'WR', full_name: 'Headshot Player', age: 24, years_exp: 2, team: 'DAL', status: 'Active' },
      },
      playerRows: [
        ...playerRows,
        {
          player_id: '4046', position: 'WR', full_name: 'Headshot Player',
          dynastyScore: richDynastyScore(),
          ownerTeamName: null, ktcValue: null, divergenceSignal: null,
          dynRank: null, ktcRank: null, positionRank: 3, currentSeasonPPG: null,
        },
      ],
    },
  })

  it('a numeric-id player shows the headshot with the position as a corner badge', () => {
    renderModal('4046', photoOverrides())
    expect(screen.getByTestId('headshot').getAttribute('src')).toMatch(/\/4046\.jpg$/)
    expect(screen.getByTestId('headshot-position').textContent).toBe('WR')
  })

  it('after the photo fails the badge is gone and the position chip shows the position', () => {
    renderModal('4046', photoOverrides())
    fireEvent.error(screen.getByTestId('headshot'))
    expect(screen.queryByTestId('headshot')).toBeNull()
    expect(screen.queryByTestId('headshot-position')).toBeNull()
    const chip = document.querySelector('.w-\\[52px\\].h-\\[52px\\]')
    expect(chip).not.toBeNull()
    expect(chip.textContent).toBe('WR')
  })

  it('the meta line holds the team logo immediately before the team text and its text is unchanged', () => {
    renderModal('4046', photoOverrides())
    const logo = screen.getByTestId('team-logo')
    expect(logo.getAttribute('src')).toMatch(/\/dal\.png$/)
    // the logo + team text now sit inside the team <Link>; the meta line is that link's parent
    const meta = logo.closest('a').parentElement
    expect(logo.nextSibling.textContent).toBe('DAL')
    expect(meta.textContent).toBe('DAL · Age 24 · Year 3 · Unowned')
  })

  it('an existing p<n> player keeps today\'s position chip: no photo, no badge, meta text unchanged', () => {
    renderModal('p1')
    expect(screen.queryByTestId('headshot')).toBeNull()
    expect(screen.queryByTestId('headshot-position')).toBeNull()
    const chip = document.querySelector('.w-\\[52px\\].h-\\[52px\\]')
    expect(chip.textContent).toBe('WR')
    expect(screen.getByTestId('team-logo').closest('a').parentElement.textContent).toBe('DAL · Age 26 · Year 6 · Owned by you')
  })
})

describe('PlayerDetailModal — two-year-average rank and age caution', () => {
  it('the dynasty tile shows the rank line and keeps the score and label', () => {
    renderModel('p1')
    const tile = screen.getByTestId('tile-dynasty')
    // p1: 2023 16.0, 2024 18.0 PPG (562 pts) vs p7's single 12.0 season (96 pts) → WR1 on both bases
    // (p8 is a prospect, excluded).
    expect(tile.textContent).toContain('2-yr WR1 · WR1/g')
    expect(tile.textContent).toContain('82')
    expect(tile.textContent).toContain('Elite')
    expect(tile.textContent).toContain('3 seasons')
  })
  it('a 35-year-old shows the over marker in the dynasty tile', () => {
    renderModel('p1', { contextOverrides: { playersMap: { ...playersMap, p1: { ...playersMap.p1, birth_date: '1990-01-01' } } } })
    expect(screen.getByTestId('tile-dynasty').querySelector('[aria-label*="too high"]')).not.toBeNull()
  })
  it('a 23-year-old veteran shows the under marker', () => {
    renderModel('p7', { contextOverrides: { playersMap: { ...playersMap, p7: { ...playersMap.p7, birth_date: '2002-09-01' } } } })
    expect(screen.getByTestId('tile-dynasty').querySelector('[aria-label*="too low"]')).not.toBeNull()
  })
})

describe('PlayerDetailModal — off-season rank rail', () => {
  it('M-1: ranks careerStats by total points with the per-game rank under the floor', () => {
    const stats = {
      ...careerStats,
      2024: {
        ...careerStats[2024],
        p8: { gamesPlayed: 4, fantasyPoints: 100, team: 'DAL' },
        ghost: { gamesPlayed: 2, fantasyPoints: 60, team: 'NYJ' },
      },
    }
    renderModal('p1', { contextOverrides: { careerStats: stats } })
    const rows = [...screen.getByText('RANK · 2024').parentElement.querySelectorAll('div.rounded-md')]
    const read = row => [
      row.querySelectorAll('span')[2].textContent,
      within(row).getByTestId('rail-rank-tot').textContent,
      within(row).getByTestId('rail-rank-ppg').textContent,
      within(row).getByTestId('rail-ppg').textContent,
    ]
    expect(rows.map(read)).toEqual([
      ['Wide Receiver One', '1', '2', '18.0'],
      ['Wide Receiver Eight', '2', '1', '25.0'],
      ['Wide Receiver Seven', '3', '3', '12.0'],
      ['Ghost Player', '4', '—', '30.0'],
    ])
  })

  it('M-2: no header row over an empty rail (no peer at the position in the latest season)', () => {
    // 2024 holds only an RB, so the rail section renders with railPeers.length === 0 for WR p1.
    const stats = { ...careerStats, 2024: { p2: { gamesPlayed: 10, fantasyPoints: 100, team: 'DAL' } } }
    renderModal('p1', { contextOverrides: { careerStats: stats } })
    expect(screen.getByText('RANK · 2024')).toBeInTheDocument()
    expect(screen.queryByTestId('rank-rail-head')).toBeNull()
  })
})

describe('PlayerDetailModal — ceiling/floor line in the Floor-risk tile (market-model-view.md §7.1)', () => {
  // cf1 is WR3 of three in 2022 (10 PPG) and WR1 of three in 2023 (30 PPG).
  const cfMap = {
    ...playersMap,
    cf1: { player_id: 'cf1', position: 'WR', full_name: 'Ceiling Floor One', age: 26, years_exp: 5, team: 'DAL', status: 'Active' },
    cf2: { player_id: 'cf2', position: 'WR', full_name: 'Ceiling Floor Two', age: 26, years_exp: 5, team: 'DAL', status: 'Active' },
    cf3: { player_id: 'cf3', position: 'WR', full_name: 'Ceiling Floor Three', age: 26, years_exp: 5, team: 'DAL', status: 'Active' },
  }
  const season = (a, b, c) => ({
    cf1: { gamesPlayed: 16, fantasyPoints: a, team: 'DAL' },
    cf2: { gamesPlayed: 16, fantasyPoints: b, team: 'DAL' },
    cf3: { gamesPlayed: 16, fantasyPoints: c, team: 'DAL' },
  })
  const cfStats = { 2022: season(160, 320, 240), 2023: season(480, 320, 160) }
  const cfRows = [...playerRows, { ...playerRows[0], player_id: 'cf1', full_name: 'Ceiling Floor One', position: 'WR' }]

  const expectRow = (testId, parts) => {
    const row = within(screen.getByTestId('ceiling-floor')).getByTestId(testId)
    for (const part of parts) expect(row).toHaveTextContent(part)
  }

  it('reads best WR1 (2023) and worst WR3 (2022) rows for a player ranked 1 and 3', () => {
    renderModel('cf1', { contextOverrides: { careerStats: cfStats, playersMap: cfMap, playerRows: cfRows } })
    expectRow('ceiling-floor-best', ['Best', 'WR1 · WR1/g', '2023'])
    expectRow('ceiling-floor-worst', ['Worst', 'WR3 · WR3/g', '2022'])
  })

  it('CF-2: picks best and worst by total points even when the per-game ranks diverge', () => {
    const stats = { ...cfStats, 2022: { ...cfStats[2022], cf1: { gamesPlayed: 8, fantasyPoints: 200, team: 'DAL' } } }
    renderModel('cf1', { contextOverrides: { careerStats: stats, playersMap: cfMap, playerRows: cfRows } })
    expectRow('ceiling-floor-worst', ['WR3 · WR1/g', '2022'])
    expectRow('ceiling-floor-best', ['WR1 · WR1/g', '2023'])
  })

  it('the title states the floor from PPG_RANK_MIN_GAMES, not a literal', () => {
    renderModel('cf1', { contextOverrides: { careerStats: cfStats, playersMap: cfMap, playerRows: cfRows } })
    expect(screen.getByTestId('ceiling-floor').getAttribute('title')).toContain(`min ${PPG_RANK_MIN_GAMES} games`)
  })

  it('shows no ceiling/floor line for a player with no seasons', () => {
    renderModel('p6')
    expect(screen.queryByTestId('ceiling-floor')).not.toBeInTheDocument()
  })
})

describe('PlayerDetailModal — team link', () => {
  const withTeam = (team) => ({
    contextOverrides: { playersMap: { ...playersMap, p1: { ...playersMap.p1, team } } },
  })

  it('21: links to the schedule-domain depth chart route and calls onNavigateAway on click', () => {
    const onNavigateAway = vi.fn()
    renderModal('p1', { ...withTeam('LAR'), onNavigateAway })
    const link = screen.getByTestId('popup-team-link')
    expect(link.getAttribute('href')).toBe('/teams/LA?view=depth')
    fireEvent.click(link)
    expect(onNavigateAway).toHaveBeenCalledTimes(1)
  })

  it('22: a null or FA team renders no link and the header still reads FA', () => {
    for (const team of [null, 'FA']) {
      renderModal('p1', withTeam(team))
      expect(screen.queryByTestId('popup-team-link')).toBeNull()
      const meta = screen.getByText((_, el) => typeof el.className === 'string' && el.className.includes('text-[13px]') && el.className.includes('text-dp-muted') && el.textContent.includes(' · '))
      expect(meta.textContent.split(' · ')).toContain('FA')
      cleanup()
    }
  })
})
