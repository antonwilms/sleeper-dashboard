// @vitest-environment jsdom
//
// The fact strip's own rendering: tier colour on the fill and rank text, and no note line.
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { FactStrip } from './FactStrip'
import { TIER_BAR, TIER_TEXT } from './tierScale'

afterEach(cleanup)

const item = (id, rank, band, over = {}) => ({
  id, label: id, term: id, gloss: id, value: '1.0',
  rank: { rank, of: 60 }, fill: 0.5, ticks: [], band, ...over,
})

describe('FactStrip', () => {
  it('fill and rank take the tier colour', () => {
    const cases = [['fpPerG', 5, 'top12'], ['fp', 18, 'top24'], ['snapPct', 30, 'rest']]
    render(<FactStrip position="RB" items={cases.map(([id, rank, band]) => item(id, rank, band))} />)
    for (const [id, , band] of cases) {
      expect(screen.getByTestId(`fact-${id}-fill`).classList.contains(TIER_BAR[band])).toBe(true)
      expect(screen.getByTestId(`fact-${id}-rank`).classList.contains(TIER_TEXT[band])).toBe(true)
      expect(screen.getByTestId(`fact-${id}-track`).getAttribute('data-band')).toBe(band)
    }
    expect(screen.getByTestId('fact-fpPerG-fill').className).not.toBe(screen.getByTestId('fact-snapPct-fill').className)
  })

  it('no note line', () => {
    render(<FactStrip position="RB" items={[item('snapPct', 5, 'top12', { note: 'of team offensive snaps' })]} />)
    expect(screen.queryByText('of team offensive snaps')).toBeNull()
    expect(screen.getByTestId('fact-snapPct').children).toHaveLength(3)
  })
})
