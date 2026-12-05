// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { UsageSplit } from './UsageSplit'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const window = { kind: 'live', seasons: [2026], label: '2026 so far' }
const playersMap = {
  wrA: { team: 'KC', position: 'WR', last_name: 'Alpha' },
  rbB: { team: 'KC', position: 'RB', last_name: 'Bravo' },
}
const stats = (a, b, ca, cb) => new Map([
  ['wrA', { usage: { tgtShare: a, carryShare: ca } }],
  ['rbB', { usage: { tgtShare: b, carryShare: cb } }],
])
const view = (windowStats, extra = {}) =>
  render(<UsageSplit windowStats={windowStats} playersMap={playersMap} abbr="KC" window={window} {...extra} />)

const openTitle = () => {
  fireEvent.click(within(screen.getByTestId('dc-usage-title')).getByRole('button'))
  return screen.getByRole('dialog').textContent
}
// The title popover closes on an outside mousedown.
const closeTitle = () => fireEvent.mouseDown(document.body)

describe('UsageSplit', () => {
  it('a: the metric control switches the popover, pressed tab and row values', () => {
    view(stats(0.3, 0.2, 0.1, 0.5))
    expect(screen.queryByText(/· 2026 so far/)).toBeNull()
    expect(screen.queryByText(/Target share/)).toBeNull()
    let dialog = openTitle()
    expect(dialog).toContain('Usage · 2026 so far')
    expect(dialog).toContain('Target share:')
    closeTitle()
    expect(screen.getByTestId('dc-usage-tab-tgtShare')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('dc-usage-value-wrA')).toHaveTextContent('30%')
    fireEvent.click(screen.getByTestId('dc-usage-tab-carryShare'))
    dialog = openTitle()
    expect(dialog).toContain('Carry share:')
    expect(screen.getByTestId('dc-usage-tab-carryShare')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('dc-usage-value-wrA')).toHaveTextContent('10%')
  })

  it('b: no data renders NO BASELINE and no rows', () => {
    view(new Map())
    expect(screen.getByText(/NO BASELINE/i)).toBeInTheDocument()
    expect(screen.getByText('No target share for KC in 2026 so far.')).toBeInTheDocument()
    expect(document.querySelector('[data-testid^="dc-usage-row-"]')).toBeNull()
  })

  it('c: only the subject row takes the subject colour and weight', () => {
    const { unmount } = view(stats(0.3, 0.2, 0, 0), { subjectId: 'wrA' })
    for (const part of ['marker', 'bar']) {
      expect(screen.getByTestId(`dc-usage-${part}-wrA`)).toHaveClass('bg-dp-up')
      expect(screen.getByTestId(`dc-usage-${part}-rbB`)).toHaveClass('bg-dp-pos-rb')
      expect(screen.getByTestId(`dc-usage-${part}-rbB`)).not.toHaveClass('bg-dp-up')
    }
    expect(screen.getByTestId('dc-usage-name-wrA')).toHaveClass('font-semibold')
    expect(screen.getByTestId('dc-usage-name-rbB')).not.toHaveClass('font-semibold')
    unmount()
    view(stats(0.3, 0.2, 0, 0))
    for (const part of ['marker', 'bar']) {
      expect(screen.getByTestId(`dc-usage-${part}-wrA`)).toHaveClass('bg-dp-pos-wr')
      expect(screen.getByTestId(`dc-usage-${part}-wrA`)).not.toHaveClass('bg-dp-up')
      expect(screen.getByTestId(`dc-usage-${part}-rbB`)).not.toHaveClass('bg-dp-up')
    }
    expect(screen.getByTestId('dc-usage-name-wrA')).not.toHaveClass('font-semibold')
  })

  it('d: Others shows only while the named shares leave a remainder', () => {
    const { unmount } = view(stats(0.3, 0.2, 0, 0))
    const others = screen.getByTestId('dc-usage-others')
    expect(others.textContent).toMatch(/Others\s*50%/)
    expect(others.querySelector('[data-testid^="dc-usage-bar-"]')).toBeNull()
    unmount()
    view(stats(0.6, 0.4, 0, 0))
    expect(screen.queryByTestId('dc-usage-others')).toBeNull()
    expect(screen.queryByText(/Others/)).toBeNull()
  })

  it('N3: rows are ranked, bars scale to the top share, counts follow the share, names open the player', () => {
    const onOpen = vi.fn()
    const row = (tgtShare, recTgt) => ({ usage: { tgtShare }, totals: { rec_tgt: recTgt } })
    render(
      <UsageSplit
        windowStats={new Map([['low', row(0.2, 40)], ['top', row(0.4, 80)], ['none', row(0.1, null)]])}
        playersMap={{
          low: { team: 'KC', position: 'WR', last_name: 'Low' },
          top: { team: 'KC', position: 'WR', last_name: 'Top' },
          none: { team: 'KC', position: 'TE', last_name: 'None' },
        }}
        abbr="KC" window={window} subjectId="low" onOpen={onOpen}
      />
    )
    const items = [...screen.getByTestId('dc-usage-list').querySelectorAll('li')]
    expect(items.map(li => li.dataset.testid)).toEqual(['dc-usage-row-top', 'dc-usage-row-low', 'dc-usage-row-none', 'dc-usage-others'])
    expect(['top', 'low', 'none'].map(id => screen.getByTestId(`dc-usage-bar-${id}`).style.width)).toEqual(['100%', '50%', '25%'])
    expect(['top', 'low', 'none'].map(id => screen.getByTestId(`dc-usage-value-${id}`).textContent)).toEqual(['40% · 80 tgt', '20% · 40 tgt', '10%'])
    expect(items[items.length - 1].textContent).toContain('30%')
    fireEvent.click(screen.getByTestId('dc-usage-name-top'))
    expect(onOpen).toHaveBeenCalledWith('top')
  })
})

describe('UsageSplit — games played', () => {
  it('N12: values end with the games played, fantasy points too; a row without gp shows none', () => {
    const row = (gp, recTgt) => ({ usage: { tgtShare: 0.13, fpShare: 0.13 }, totals: { rec_tgt: recTgt }, gp })
    const people = { ...playersMap, noG: { team: 'KC', position: 'TE', last_name: 'Gamma' } }
    render(<UsageSplit windowStats={new Map([['wrA', row(6, 33)], ['rbB', row(7, 20)], ['noG', row(undefined, 10)]])}
      playersMap={people} abbr="KC" window={window} />)
    const value = id => screen.getByTestId(`dc-usage-value-${id}`).textContent
    expect(value('wrA')).toBe('13% · 33 tgt · 6 g')
    expect(value('rbB')).toBe('13% · 20 tgt · 7 g')
    expect(value('noG')).toBe('13% · 10 tgt')
    fireEvent.click(screen.getByTestId('dc-usage-tab-fpShare'))
    expect(value('wrA')).toBe('13% · 6 g')
    expect(value('noG')).toBe('13%')
  })
})
