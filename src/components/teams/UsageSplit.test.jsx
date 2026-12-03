// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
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

describe('UsageSplit', () => {
  it('a: the metric control switches the caption, pressed tab and legend values', () => {
    view(stats(0.3, 0.2, 0.1, 0.5))
    expect(screen.getByText('Target share · 2026 so far')).toBeInTheDocument()
    expect(screen.getByTestId('dc-usage-tab-tgtShare')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('dc-usage-legend-wrA')).toHaveTextContent('30%')
    fireEvent.click(screen.getByTestId('dc-usage-tab-carryShare'))
    expect(screen.getByText('Carry share · 2026 so far')).toBeInTheDocument()
    expect(screen.getByTestId('dc-usage-tab-carryShare')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('dc-usage-legend-wrA')).toHaveTextContent('10%')
  })

  it('b: no data renders NO BASELINE and no segments', () => {
    view(new Map())
    expect(screen.getByText(/NO BASELINE/i)).toBeInTheDocument()
    expect(screen.getByText('No target share for KC in 2026 so far.')).toBeInTheDocument()
    expect(document.querySelector('[data-testid^="dc-usage-seg-"]')).toBeNull()
  })

  it('c: only the subject segment takes the subject colour', () => {
    const { unmount } = view(stats(0.3, 0.2, 0, 0), { subjectId: 'wrA' })
    expect(screen.getByTestId('dc-usage-seg-wrA')).toHaveClass('bg-dp-up')
    expect(screen.getByTestId('dc-usage-seg-rbB')).toHaveClass('bg-dp-pos-rb')
    expect(screen.getByTestId('dc-usage-seg-rbB')).not.toHaveClass('bg-dp-up')
    unmount()
    view(stats(0.3, 0.2, 0, 0))
    expect(screen.getByTestId('dc-usage-seg-wrA')).toHaveClass('bg-dp-pos-wr')
    expect(screen.getByTestId('dc-usage-seg-wrA')).not.toHaveClass('bg-dp-up')
    expect(screen.getByTestId('dc-usage-seg-rbB')).not.toHaveClass('bg-dp-up')
  })

  it('d: Others shows only while the named shares leave a remainder', () => {
    const { unmount } = view(stats(0.3, 0.2, 0, 0))
    expect(screen.getByTestId('dc-usage-others')).toBeInTheDocument()
    expect(screen.getByText(/Others 50%/)).toBeInTheDocument()
    unmount()
    view(stats(0.6, 0.4, 0, 0))
    expect(screen.queryByTestId('dc-usage-others')).toBeNull()
    expect(screen.queryByText(/Others/)).toBeNull()
  })
})
