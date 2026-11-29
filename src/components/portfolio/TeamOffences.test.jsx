// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { TeamOffences } from './TeamOffences'
import { GLOSSARY } from '../../utils/metricGlossary'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const baseRow = (over = {}) => ({
  team: 'DET', name: 'Detroit Lions', hasStarter: true,
  players: [
    { playerId: 'p1', name: 'Sam LaPorta', position: 'TE', starter: true },
    { playerId: 'p2', name: 'Jahmyr Gibbs', position: 'RB', starter: false },
  ],
  pointsPerGame: 28.3, ptsRank: 5,
  pointsAllowedPerGame: 24.3, marginPerGame: 4,
  epaPerPlay: 0.123, epaRank: 5,
  proe: 0.028, proeRank: 5,
  playsPerGame: 63.4, rzTripsPerGame: 3.76,
  defEpaPerPlay: -0.05, defRank: 20,
  qb: { name: 'Jared Goff', epaPerAtt: 0.184, rank: 6 },
  sos: [{ position: 'TE', rank: 12 }],
  script: { margin: 'even', tempo: 'pass-heavy', label: 'even · pass-heavy' },
  ...over,
})

const nullRow = () => ({
  team: 'CHI', name: 'Chicago Bears', hasStarter: true, players: [],
  pointsPerGame: null, ptsRank: null, pointsAllowedPerGame: null, marginPerGame: null,
  epaPerPlay: null, epaRank: null, proe: null, proeRank: null, playsPerGame: null,
  rzTripsPerGame: null, defEpaPerPlay: null, defRank: null, qb: null, sos: [], script: null,
})

const renderRows = (rows, props = {}) =>
  render(<TeamOffences rows={rows} season={2025} sosSeason={2026} rankedTeamCount={32} {...props} />)

const cell = (team, id) => screen.getByTestId(`offence-${team}`).querySelector(`[data-testid="${id}"]`)

describe('TeamOffences — content', () => {
  it('renders team, name, chips (last names, starter vs bench styling) and every numeric cell', () => {
    renderRows([baseRow()])
    const tr = screen.getByTestId('offence-DET')
    expect(tr.textContent).toContain('DET')
    expect(tr.textContent).toContain('Detroit Lions')
    const starter = screen.getByText('LaPorta')
    const bench = screen.getByText('Gibbs')
    expect(starter.className).toContain('text-dp-up-text')
    expect(starter.className).toContain('bg-dp-up-bg')
    expect(bench.className).toContain('text-dp-text-5')
    expect(bench.className).not.toContain('bg-dp-up-bg')
    expect(cell('DET', 'offence-pts').textContent).toBe('28.3')
    expect(cell('DET', 'offence-allowed').textContent).toBe('24.3')
    expect(cell('DET', 'offence-margin').textContent).toBe('+4.0')
    expect(cell('DET', 'offence-epa').textContent).toBe('+0.123')
    expect(cell('DET', 'offence-proe').textContent).toBe('+2.8%')
    expect(cell('DET', 'offence-plays').textContent).toBe('63.4')
    expect(cell('DET', 'offence-rz').textContent).toBe('3.76')
    expect(cell('DET', 'offence-def').textContent).toBe('−0.050')
    expect(cell('DET', 'offence-qb').textContent).toContain('Jared Goff')
    expect(cell('DET', 'offence-qb').textContent).toContain('+0.184')
    expect(cell('DET', 'offence-sos').textContent).toContain('TE')
    expect(cell('DET', 'offence-sos').textContent).toContain('12th')
    expect(tr.getAttribute('title')).toBe('even · pass-heavy')
  })

  it('header meta reports the ranked-team count actually passed, not a literal 32', () => {
    renderRows([baseRow()], { rankedTeamCount: 30 })
    expect(screen.getByTestId('team-offences').textContent).toContain('teamContext · 30 TEAMS')
  })

  it('a row with every metric null renders — in each cell and does not throw', () => {
    renderRows([nullRow()])
    for (const id of ['offence-pts', 'offence-allowed', 'offence-margin', 'offence-epa', 'offence-proe',
      'offence-plays', 'offence-rz', 'offence-def', 'offence-qb', 'offence-sos']) {
      expect(cell('CHI', id).textContent).toBe('—')
    }
  })

  it('a passer with a name but no EPA (under the attempt floor) renders the name with —', () => {
    renderRows([baseRow({ qb: { name: 'Backup Guy', epaPerAtt: null, rank: null } })])
    expect(cell('DET', 'offence-qb').textContent).toContain('Backup Guy')
    expect(cell('DET', 'offence-qb').textContent).toContain('—')
  })

  it('suffixed and Roman-numeral names strip to the base last name; a single-token name renders unchanged', () => {
    renderRows([baseRow({
      players: [
        { playerId: 'p1', name: 'Marvin Harrison Jr.', position: 'WR', starter: true },
        { playerId: 'p2', name: 'Michael Pittman II', position: 'WR', starter: true },
        { playerId: 'p3', name: 'Mononym', position: 'RB', starter: false },
      ],
    })])
    expect(screen.getByText('Harrison')).toBeInTheDocument()
    expect(screen.getByText('Pittman')).toBeInTheDocument()
    expect(screen.getByText('Mononym')).toBeInTheDocument()
  })
})

describe('TeamOffences — SOS header gloss (CR-21)', () => {
  const openSosPopover = () => {
    fireEvent.click(screen.getByRole('button', { name: /^SOS / }))
    return screen.getByRole('dialog')
  }

  it('fpaCurrentSeason null: names the prior season alone, not a blend', () => {
    renderRows([baseRow()], { fpaCurrentSeason: null })
    const dialog = openSosPopover()
    expect(dialog.textContent).toContain('2025 season data only')
    expect(dialog.textContent).toContain('not a blend')
    expect(dialog.textContent).not.toContain('blends')
  })

  it('priorSeason names the defence blend\'s prior season in place of dataSeason', () => {
    renderRows([baseRow()], { fpaCurrentSeason: 2026, priorSeason: 2024 })
    const dialog = openSosPopover()
    expect(dialog.textContent).toContain('shrinking toward 2024')
    expect(dialog.textContent).not.toContain('shrinking toward 2025')
    expect(dialog.textContent).toContain("This league's scoring")
    expect(dialog.textContent).toContain('league-scored points allowed to the position ÷ games, averaged over remaining opponents')
  })

  it('fpaCurrentSeason set: names both seasons, the shrinkage, and denies a completed season', () => {
    renderRows([baseRow()], { fpaCurrentSeason: 2026 })
    const dialog = openSosPopover()
    expect(dialog.textContent).toContain('blends 2026')
    expect(dialog.textContent).toContain('shrinking toward 2025')
    // The clause that actually carries CR-21 ("must not present an in-progress season as a
    // completed one"). Without this assertion the two above still pass with the denial deleted,
    // which is the whole reason the `fpaCurrentSeason` prop exists.
    expect(dialog.textContent).toContain('not a completed season')
    // The drop-rule honesty clause (Fix pass 1, 1.5): the gloss states the general policy of
    // dropping the prior once a defence has enough current-season games, even though this
    // component has no per-team gCur to compute an actual drop from.
    expect(dialog.textContent).toContain('dropping the prior entirely once a defence has enough current-season games')
  })
})

describe('TeamOffences — rank colouring at the boundaries (rankedTeamCount 32)', () => {
  const ptsClass = rank => {
    renderRows([baseRow({ ptsRank: rank })])
    const cls = cell('DET', 'offence-pts').querySelector('span').className
    cleanup()
    return cls
  }
  it('PTS/G: rank 8 is blue and 9 is not; rank 24 is not amber and 25 is', () => {
    expect(ptsClass(8)).toContain('text-dp-up-text')
    expect(ptsClass(9)).not.toContain('text-dp-up-text')
    expect(ptsClass(24)).not.toContain('text-dp-down-text')
    expect(ptsClass(25)).toContain('text-dp-down-text')
  })

  const sosClass = rank => {
    renderRows([baseRow({ sos: [{ position: 'WR', rank }] })])
    const cls = screen.getByTestId('sos-WR').className
    cleanup()
    return cls
  }
  it('SOS is inverted: rank 8 (hardest) is amber, 9 is not; 24 is not blue, 25 is', () => {
    expect(sosClass(8)).toContain('text-dp-down-text')
    expect(sosClass(9)).not.toContain('text-dp-down-text')
    expect(sosClass(24)).not.toContain('text-dp-up-text')
    expect(sosClass(25)).toContain('text-dp-up-text')
  })

  it('DEF EPA ALL is inverted: rank 25+ (stingiest) is blue, rank 8 is amber', () => {
    const defClass = rank => {
      renderRows([baseRow({ defRank: rank })])
      const cls = cell('DET', 'offence-def').querySelector('span').className
      cleanup()
      return cls
    }
    expect(defClass(25)).toContain('text-dp-up-text')
    expect(defClass(8)).toContain('text-dp-down-text')
  })

  it('M2a T5a PACE is rank-toned, lower = faster: rank 8 blue, 9 and 24 neither, 25 amber', () => {
    const paceClass = rank => {
      renderRows([baseRow({ pace: 30, paceRank: rank })], { inSeason: true, liveSeason: 2025 })
      const cls = cell('DET', 'offence-pace').querySelector('span').className
      cleanup()
      return cls
    }
    expect(paceClass(8)).toContain('text-dp-up-text')
    expect(paceClass(9)).not.toMatch(/text-dp-up|text-dp-down/)
    expect(paceClass(24)).not.toMatch(/text-dp-up|text-dp-down/)
    expect(paceClass(25)).toContain('text-dp-down-text')
  })

  it('rankedTeamCount drives the amber edge: with 16 ranked teams rank 9 is amber and rank 8 is not', () => {
    const at = rank => {
      renderRows([baseRow({ ptsRank: rank })], { rankedTeamCount: 16 })
      const cls = cell('DET', 'offence-pts').querySelector('span').className
      cleanup()
      return cls
    }
    expect(at(9)).toContain('text-dp-down-text')
    expect(at(8)).not.toContain('text-dp-down-text')
  })
})

describe('TeamOffences — MARGIN is deliberately uncoloured', () => {
  for (const m of [10, -10, 0]) {
    it(`margin ${m} carries neither the up nor the down colour class`, () => {
      renderRows([baseRow({ marginPerGame: m })])
      const td = cell('DET', 'offence-margin')
      const value = td.querySelector('span')
      expect(value.className).toContain('text-dp-text')
      expect(`${td.className} ${value.className}`).not.toMatch(/text-dp-up|text-dp-down/)
    })
  }
})

describe('TeamOffences — WEEK MARGIN is uncoloured (M2a T6)', () => {
  for (const m of [14, -14]) {
    it(`week margin ${m > 0 ? '+' : ''}${m} carries neither the up nor the down colour class`, () => {
      renderRows([baseRow({ weekMargin: { week: 3, margin: m } })], { inSeason: true, liveSeason: 2025 })
      const td = cell('DET', 'offence-week-margin')
      expect(td.textContent).toBe(`WK 3${m > 0 ? '+' : '−'}14.0`)
      expect(td.innerHTML).not.toMatch(/text-dp-up|text-dp-down/)
    })
  }
})

describe('TeamOffences — expander', () => {
  const rows = [baseRow(), baseRow({ team: 'CHI', name: 'Chicago Bears', hasStarter: false })]

  it('collapsed shows only starter teams; clicking show all N → reveals the rest', () => {
    renderRows(rows)
    expect(screen.queryByTestId('offence-CHI')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('show all 2 →'))
    expect(screen.getByTestId('offence-CHI')).toBeInTheDocument()
    expect(screen.getByText('show fewer ←')).toBeInTheDocument()
  })

  it('with every row hasStarter the button is absent from the DOM', () => {
    renderRows([baseRow(), baseRow({ team: 'CHI', name: 'Chicago Bears' })])
    expect(screen.queryByTestId('offences-toggle')).not.toBeInTheDocument()
  })
})

describe('TeamOffences — PTS/G bar', () => {
  it('is a div (not a span) with a non-zero inline width', () => {
    renderRows([baseRow({ pointsPerGame: 28 })])
    const bar = screen.getByTestId('pts-bar')
    expect(bar.tagName).toBe('DIV')
    expect(bar.style.width).toBe('45px') // round(((28 − 16) / 16) × 60)
  })
})

describe('TeamOffences — team logo (sleeper-images.md)', () => {
  it('an era-accurate LA row with sleeperTeam LAR renders lar.png', () => {
    renderRows([baseRow({ team: 'LA', name: 'Los Angeles Rams', sleeperTeam: 'LAR' })])
    const logo = screen.getByTestId('offence-LA').querySelector('[data-testid="team-logo"]')
    expect(logo.getAttribute('src')).toMatch(/\/lar\.png$/)
  })

  it('a row without sleeperTeam renders no logo', () => {
    renderRows([baseRow()])
    expect(screen.getByTestId('offence-DET').querySelector('[data-testid="team-logo"]')).toBeNull()
  })
})

describe('TeamOffences — in season (T22)', () => {
  it('names the live season "so far" and says nothing of a fallback', () => {
    renderRows([baseRow()], { season: 2026, inSeason: true, liveSeason: 2026, fallback: false })
    const card = screen.getByTestId('team-offences')
    expect(card.textContent).toContain('2026 season so far, regular season only')
    expect(card.textContent).toContain('QB 2026')
    expect(screen.queryByTestId('offences-fallback-note')).not.toBeInTheDocument()
  })

  it('fallback: the prior season is shown with the caption, not labelled "so far"', () => {
    renderRows([baseRow()], { season: 2025, inSeason: true, liveSeason: 2026, fallback: true })
    expect(screen.getByTestId('offences-fallback-note').textContent)
      .toBe('No 2026 team data loaded yet — this table shows 2025, the last full season.')
    expect(screen.getByTestId('team-offences').textContent).toContain('2025 season, regular season only')
    expect(screen.getByTestId('team-offences').textContent).not.toContain('2025 season so far')
  })
})

describe('TeamOffences — WEEK MARGIN gloss and footer (M2a Fix pass 1)', () => {
  const openWeekMarginPopover = () => {
    fireEvent.click(screen.getByRole('button', { name: /^WEEK MARGIN/ }))
    return screen.getByRole('dialog')
  }

  it('live: the popover describes the last regular-season game and the footer explains WEEK MARGIN', () => {
    renderRows([baseRow()], { season: 2026, inSeason: true, liveSeason: 2026, fallback: false })
    const dialog = openWeekMarginPopover()
    expect(dialog.textContent).toContain('most recent regular-season game')
    expect(dialog.textContent).not.toContain('No 2026 games loaded yet')
    expect(screen.getByTestId('team-offences').textContent).toContain('WEEK MARGIN is the latest single game')
  })

  it('fallback: the popover says no games are loaded and does not describe a last game', () => {
    renderRows([baseRow()], { season: 2025, inSeason: true, liveSeason: 2026, fallback: true })
    const dialog = openWeekMarginPopover()
    expect(dialog.textContent).toContain('No 2026 games loaded yet, so there is no last week to show.')
    expect(dialog.textContent).not.toContain('most recent regular-season game')
  })
})

describe('TeamOffences — F3 PACE out of season', () => {
  it('F3-T2 renders PACE rank-toned without WEEK MARGIN when inSeason is false', () => {
    renderRows([baseRow({ pace: 29.1, paceRank: 1 })], { inSeason: false })
    expect(cell('DET', 'offence-pace').textContent).toBe('29.1')
    expect(cell('DET', 'offence-pace').querySelector('span').className).toContain('text-dp-up-text')
    expect(cell('DET', 'offence-week-margin')).toBeNull()
  })
})

describe('TeamOffences — PACE gloss reads the glossary', () => {
  it('T1d the PACE popover shows GLOSSARY.pace.definition and the blue-rank note', () => {
    renderRows([baseRow()], { inSeason: true, liveSeason: 2025 })
    fireEvent.click(screen.getByRole('button', { name: /^PACE/ }))
    const text = screen.getByRole('dialog').textContent
    expect(text).toContain(GLOSSARY.pace.definition)
    expect(text).toContain('Blue = the eight fastest.')
  })
})

describe('TeamOffences — header sort (T8)', () => {
  const rows = [
    baseRow({ team: 'DET', pointsPerGame: 20, proe: 0.01 }),
    nullRow(),
    baseRow({ team: 'GB', pointsPerGame: 28, proe: 0.05 }),
  ]
  const order = () => [...screen.getByTestId('team-offences').querySelectorAll('tbody tr')].map(tr => tr.getAttribute('data-testid').replace('offence-', ''))
  const header = label => [...screen.getByTestId('team-offences').querySelectorAll('thead th')].find(th => th.textContent.startsWith(label))

  it('T8-a PTS/G descending puts the null row last', () => {
    renderRows(rows)
    fireEvent.click(header('PTS/G'))
    expect(order()).toEqual(['GB', 'DET', 'CHI'])
  })

  it('T8-b PTS/G ascending keeps the null row last', () => {
    renderRows(rows)
    fireEvent.click(header('PTS/G'))
    fireEvent.click(header('PTS/G'))
    expect(order()).toEqual(['DET', 'GB', 'CHI'])
  })

  it('T8-c a third click restores the given order', () => {
    renderRows(rows)
    for (let i = 0; i < 3; i++) fireEvent.click(header('PTS/G'))
    expect(order()).toEqual(['DET', 'CHI', 'GB'])
  })

  it('T8 the PROE word opens its definition without sorting', () => {
    // precondition: a PROE-descending order would differ from the given one
    expect([...rows].sort((a, b) => (b.proe ?? -Infinity) - (a.proe ?? -Infinity)).map(r => r.team)).not.toEqual(rows.map(r => r.team))
    renderRows(rows)
    fireEvent.click(screen.getByRole('button', { name: 'PROE' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(order()).toEqual(['DET', 'CHI', 'GB'])
    expect(header('PROE').textContent).not.toMatch(/[↑↓]/)
  })
})
