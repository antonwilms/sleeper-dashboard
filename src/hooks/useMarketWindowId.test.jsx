// @vitest-environment jsdom
import { useEffect } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, cleanup } from '@testing-library/react'
import { useMarketWindowId, MARKET_WINDOW_KEY } from './useMarketWindowId'

let setters = {}
function Reader({ name }) {
  const [id, setId] = useMarketWindowId()
  useEffect(() => { setters[name] = setId }, [name, setId])
  return <span data-testid={name}>{String(id)}</span>
}

function mount() {
  render(<><Reader name="a" /><Reader name="b" /></>)
}

describe('useMarketWindowId', () => {
  beforeEach(() => { localStorage.clear(); setters = {} })
  afterEach(() => { vi.restoreAllMocks(); cleanup() })

  it('(a) setId from one reader updates both and persists', () => {
    mount()
    act(() => setters.a('2023'))
    expect(screen.getByTestId('a').textContent).toBe('2023')
    expect(screen.getByTestId('b').textContent).toBe('2023')
    expect(localStorage.getItem(MARKET_WINDOW_KEY)).toBe('2023')
  })

  it('(b) a throwing localStorage.setItem does not snap either reader back', () => {
    localStorage.setItem(MARKET_WINDOW_KEY, '2024')
    mount()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    act(() => setters.a('2023'))
    expect(screen.getByTestId('a').textContent).toBe('2023')
    expect(screen.getByTestId('b').textContent).toBe('2023')
  })
})
