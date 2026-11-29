// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { LeagueLadders } from './LeagueLadders'
import { buildPositionLadders } from '../../utils/lineup'

expect.extend(jestDomMatchers)
afterEach(cleanup)

// F12 — one ladder row, twelve teams, mine = rosterId 3 (also used by ladderDistribution.test.js).
const F12 = [
  [1, 41.2, 39.0], [2, 41.0, 42.6], [3, 40.8, 40.1], [4, 37.5, 38.0], [5, 36.0, 35.5], [6, 35.2, 34.9],
  [7, 34.0, 30.0], [8, 33.1, 33.0], [9, 31.0, 31.5], [10, 29.4, 28.2], [11, 27.0, 25.4], [12, null, 30.6],
]
const sorted = col => F12
  .map(r => ({ rosterId: r[0], teamName: `T${r[0]}`, value: r[col] }))
  .sort((a, b) => (a.value === null ? 1 : b.value === null ? -1 : b.value - a.value))

const row = (pos, lastRank, projRank, over = {}) => ({
  pos, slotsLabel: '2 slots + 1 flex',
  lastMine: 30, lastRank, lastMedian: 32, lastAll: sorted(1),
  projMine: 31, projRank, projMedian: 33, projAll: sorted(2),
  move: lastRank != null && projRank != null ? projRank - lastRank : null,
  ...over,
})

const dotsIn = cell => cell.querySelectorAll('[data-testid="ladder-dot"], [data-testid="ladder-dot-mine"]')

describe('LeagueLadders — rank-tone boundaries at teamCount = 12', () => {
  const cases = [
    { rank: 4, numberClass: 'text-dp-up-text', rungClass: 'bg-dp-up' },
    { rank: 5, numberClass: 'text-dp-text', rungClass: 'bg-dp-text-strong' },
    { rank: 8, numberClass: 'text-dp-text', rungClass: 'bg-dp-text-strong' },
    { rank: 9, numberClass: 'text-dp-down-text', rungClass: 'bg-dp-down' },
  ]

  for (const { rank, numberClass, rungClass } of cases) {
    it(`rank ${rank} -> number ${numberClass}, rung ${rungClass}`, () => {
      const ladders = [row('QB', 6, rank)]
      render(<LeagueLadders ladders={ladders} teamCount={12} dataSeason={2025} projSeason={2026} myRosterId={3} />)
      const projCell = screen.getByTestId('ladder-proj')
      const rankSpan = projCell.querySelector('[data-testid="ladder-rank"]')
      expect(rankSpan.className).toContain(numberClass)
      if (rank === 5) expect(rankSpan.className).not.toContain('text-dp-up-text')
      const dot = projCell.querySelector('[data-testid="ladder-dot-mine"]')
      expect(dot.className).toContain(rungClass)
    })
  }
})

describe('LeagueLadders — MOVE', () => {
  it('up (negative move)', () => {
    render(<LeagueLadders ladders={[row('QB', 6, 3)]} teamCount={12} />)
    const move = screen.getByTestId('ladder-move')
    expect(move.textContent).toBe('up 3')
    expect(move.className).toContain('text-dp-up-text')
  })

  it('down (positive move)', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 6)]} teamCount={12} />)
    const move = screen.getByTestId('ladder-move')
    expect(move.textContent).toBe('down 3')
    expect(move.className).toContain('text-dp-down-text')
  })

  it('no change', () => {
    render(<LeagueLadders ladders={[row('QB', 4, 4)]} teamCount={12} />)
    const move = screen.getByTestId('ladder-move')
    expect(move.textContent).toBe('no change')
    expect(move.className).toContain('text-dp-text-5')
  })

  it('null lastRank -> —', () => {
    render(<LeagueLadders ladders={[row('QB', null, 4)]} teamCount={12} />)
    const move = screen.getByTestId('ladder-move')
    expect(move.textContent).toBe('—')
    expect(move.className).toContain('text-dp-muted')
  })

  it('null projRank -> —', () => {
    render(<LeagueLadders ladders={[row('QB', 4, null)]} teamCount={12} />)
    const move = screen.getByTestId('ladder-move')
    expect(move.textContent).toBe('—')
    expect(move.className).toContain('text-dp-muted')
  })
})

describe('LeagueLadders — distribution strip', () => {
  it('DL1 your dot sits at your value on the row\'s shared domain', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 2)]} teamCount={12} myRosterId={3} />)
    for (const [testId, offset] of [['ladder-last', 15.8], ['ladder-proj', 15.1]]) {
      const cell = screen.getByTestId(testId)
      const mine = cell.querySelector('[data-testid="ladder-dot-mine"]')
      expect(parseFloat(mine.style.left)).toBeCloseTo((100 * offset) / 18, 2)
      expect(cell.querySelector('[data-testid="ladder-axis-lo"]').textContent).toBe('25')
      expect(cell.querySelector('[data-testid="ladder-axis-hi"]').textContent).toBe('43')
    }
  })

  it('DL2 a team without data draws no dot', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 2)]} teamCount={12} myRosterId={3} />)
    const last = screen.getByTestId('ladder-last')
    expect(dotsIn(last).length).toBe(11)
    expect(last.querySelector('[data-roster-id="12"]')).toBeNull()
    expect(last.querySelector('[data-testid="ladder-nodata"]').textContent).toBe('1 without data')
    const proj = screen.getByTestId('ladder-proj')
    expect(dotsIn(proj).length).toBe(12)
    expect(proj.querySelector('[data-testid="ladder-nodata"]')).toBeNull()
  })

  it('DL3 rank label equals buildPositionLadders\' rank', () => {
    const qbLast = { 1: 41, 2: 41, 4: 40, 7: 40 }
    const lineups = Array.from({ length: 12 }, (_, i) => {
      const id = i + 1
      const side = qb => ({ total: 100 + id, byPosition: { QB: qb, RB: 20 + id, WR: 30 + id, TE: 10 + id }, slots: [{ slot: 'QB' }, { slot: 'SUPER_FLEX' }] })
      return { rosterId: id, teamName: `T${id}`, last: side(qbLast[id] ?? 30 - id), proj: side(30 - id) }
    })
    const ladders = buildPositionLadders(lineups, 7)
    const qbLadder = ladders.find(l => l.pos === 'QB')
    render(<LeagueLadders ladders={ladders} teamCount={12} myRosterId={7} />)
    const last = screen.getByTestId('ladder-row-QB').querySelector('[data-testid="ladder-last"]')
    const rankText = last.querySelector('[data-testid="ladder-rank"]').textContent
    expect(rankText).toBe(`${qbLadder.lastRank}rd`)
    expect(rankText).toBe('3rd')
    expect(last.querySelector('[data-testid="ladder-dot-mine"]').getAttribute('data-roster-id')).toBe('7')
  })

  it('DL4 hovering a dot names the team', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 2)]} teamCount={12} myRosterId={3} />)
    const dot = screen.getByTestId('ladder-last').querySelector('[data-roster-id="1"]')
    fireEvent.mouseEnter(dot)
    expect(screen.getByTestId('ladder-tip').textContent).toBe('T1 · 41.2')
    fireEvent.mouseLeave(dot)
    expect(screen.queryByTestId('ladder-tip')).not.toBeInTheDocument()
  })

  it('DL5 the key is the only prose', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 2)]} teamCount={12} projSeason={2026} />)
    expect(screen.getByTestId('ladder-key').textContent).toBe(
      'Dot = a team · highlighted = you · curve = spread · PPG over games played, higher to the right'
    )
    expect(screen.queryByText(/Each ladder has/)).not.toBeInTheDocument()
    expect(screen.queryByText(/LADDER/)).not.toBeInTheDocument()
    expect(screen.queryByText(/MOVE is/)).not.toBeInTheDocument()
  })

  it('DL6 no myRosterId -> no highlighted dot, ranks still shown', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 2)]} teamCount={12} />)
    expect(screen.queryAllByTestId('ladder-dot-mine').length).toBe(0)
    expect(screen.getAllByTestId('ladder-rank').map(e => e.textContent)).toEqual(['3rd', '2nd'])
  })
})

describe('LeagueLadders — copy', () => {
  it('teamCount = 12 -> title', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 5)]} teamCount={12} projSeason={2026} />)
    expect(screen.getByText('Where you rank, out of twelve')).toBeInTheDocument()
    expect(screen.queryByText(/season:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/gap/)).not.toBeInTheDocument()
  })

  it('teamCount = 10 -> out of ten', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 5)]} teamCount={10} projSeason={2026} />)
    expect(screen.getByText('Where you rank, out of ten')).toBeInTheDocument()
  })
})

describe('LeagueLadders — season labels', () => {
  it('both seasons present', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 5)]} teamCount={12} dataSeason={2025} projSeason={2026} />)
    expect(screen.getByText('2025 · SCORED')).toBeInTheDocument()
    expect(screen.getByText('2026 · PROJECTED')).toBeInTheDocument()
  })

  it('both null', () => {
    render(<LeagueLadders ladders={[row('QB', 3, 5)]} teamCount={12} dataSeason={null} projSeason={null} />)
    expect(screen.getByText('— · SCORED')).toBeInTheDocument()
    expect(screen.getByText('— · PROJECTED')).toBeInTheDocument()
  })
})

describe('LeagueLadders — slotsLabel is rendered from the prop', () => {
  it('shows the given label verbatim', () => {
    render(<LeagueLadders ladders={[row('RB', 3, 5, { slotsLabel: '3 slots + 1 flex' })]} teamCount={12} />)
    expect(screen.getByText('3 slots + 1 flex')).toBeInTheDocument()
  })
})

describe('LeagueLadders — empty', () => {
  it('ladders = [], teamCount = 0', () => {
    render(<LeagueLadders ladders={[]} teamCount={0} />)
    expect(screen.getByText('No league lineups — league rosters or slots not loaded.')).toBeInTheDocument()
    expect(screen.getByText('Where you rank')).toBeInTheDocument()
    expect(screen.queryByText(/MOVE/)).not.toBeInTheDocument()
    const card = screen.getByTestId('league-ladders')
    expect(card.textContent).not.toContain('out of')
    expect(card.textContent).not.toContain('zero')
    expect(card.textContent).not.toContain('LADDER')
  })
})

describe('LeagueLadders — in season (T16)', () => {
  const live = row('RB', 3, 4, { liveMine: 28, liveRank: 2, liveMedian: 27, liveAll: sorted(2), liveMove: 2 })

  it('FP1a stacks the two lines in one container, tagged', () => {
    const tags = () => Array.from(screen.getByTestId('ladder-row-RB').querySelectorAll('[data-testid="ladder-tag"]')).map(t => t.textContent)
    const common = { teamCount: 12, dataSeason: 2025, projSeason: 2026, liveSeason: 2026 }
    render(<LeagueLadders ladders={[row('QB', 3, 2)]} teamCount={12} />)
    const stacks = screen.getByTestId('ladder-row-QB').querySelectorAll('[data-testid="ladder-stack"]')
    expect(stacks.length).toBe(1)
    expect(Array.from(stacks[0].children).map(c => c.getAttribute('data-testid'))).toEqual(['ladder-last', 'ladder-proj'])
    expect(stacks[0].className).toContain('flex-col')
    expect(Array.from(stacks[0].querySelectorAll('[data-testid="ladder-tag"]')).map(t => t.textContent)).toEqual(['SCORED', 'PROJ'])
    cleanup()
    render(<LeagueLadders ladders={[live]} {...common} inSeason rosReady />)
    expect(tags()).toEqual(['SO FAR', 'ROS'])
    cleanup()
    render(<LeagueLadders ladders={[live]} {...common} inSeason rosReady={false} />)
    expect(tags()).toEqual(['SO FAR', 'PROJ'])
  })

  it('first column is the live rank so far, before ROS; MOVE reads liveMove', () => {
    render(<LeagueLadders ladders={[live]} teamCount={12} dataSeason={2025} projSeason={2026} inSeason liveSeason={2026} rosReady />)
    const header = screen.getByTestId('league-ladders').textContent
    expect(header.indexOf('2026 · SO FAR')).toBeGreaterThan(-1)
    expect(header.indexOf('2026 · SO FAR')).toBeLessThan(header.indexOf('ROS'))
    expect(header).not.toContain('SCORED')
    expect(screen.getByTestId('ladder-last').querySelector('[data-testid="ladder-rank"]').textContent).toBe('2nd')
    expect(screen.getByTestId('ladder-proj').querySelector('[data-testid="ladder-rank"]').textContent).toBe('4th')
    expect(screen.getByTestId('ladder-move').textContent).toBe('down 2')
    expect(dotsIn(screen.getByTestId('ladder-last')).length).toBe(12)
  })

  it('rosReady false: the second column keeps PROJECTED', () => {
    render(<LeagueLadders ladders={[live]} teamCount={12} dataSeason={2025} projSeason={2026} inSeason liveSeason={2026} rosReady={false} />)
    expect(screen.getByText('2026 · PROJECTED')).toBeInTheDocument()
    expect(screen.queryByText('ROS')).not.toBeInTheDocument()
  })

  it('a ladder without live fields reads — in season, never last season', () => {
    render(<LeagueLadders ladders={[row('RB', 3, 4)]} teamCount={12} inSeason liveSeason={2026} />)
    expect(screen.getByTestId('ladder-last').querySelector('[data-testid="ladder-rank"]').textContent).toBe('—')
    expect(screen.getByTestId('ladder-move').textContent).toBe('—')
    expect(dotsIn(screen.getByTestId('ladder-last')).length).toBe(0)
  })
})
