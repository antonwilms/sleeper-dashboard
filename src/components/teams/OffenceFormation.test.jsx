// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, within } from '@testing-library/react'
import { OffenceFormation } from './OffenceFormation'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const ol = {
  slots: {
    LT: [{ name: 'Al Left Jr.', rank: 1, slot: 'LT', sleeperId: null }],
    LG: [], C: [], RG: [],
    RT: [{ name: 'Ray Right', rank: 1, slot: 'RT', sleeperId: '9001' }],
  },
  other: [],
}

describe('OffenceFormation — offensive-line cards', () => {
  it('a lineman shows a photo only through the id join', () => {
    render(<OffenceFormation chart={{ slots: {} }} ol={ol} olStatus={null} facts={new Map()} owners={new Map()} ownersKnown={false} />)

    const lt = within(screen.getByTestId('dc-slot-LT'))
    expect(lt.getByTestId('headshot-fallback')).toBeInTheDocument()
    expect(screen.getByTestId('dc-slot-LT').querySelector('img[data-testid="headshot"]')).toBeNull()
    expect(lt.getByTestId('dc-ol-unmapped').textContent).toBe('Left')

    const rt = within(screen.getByTestId('dc-slot-RT'))
    expect(rt.getByTestId('headshot').getAttribute('src')).toMatch(/\/9001\.jpg$/)
    expect(rt.getByTestId('dc-ol-9001')).toBeInTheDocument()
  })
})
