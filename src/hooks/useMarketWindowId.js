import { useCallback, useEffect, useState } from 'react'

// The Market window id, shared by Market and the player pop-up: persisted to
// localStorage['market-window'] and announced on `window` so a mounted reader (Market stays mounted
// under the pop-up) re-reads it. View state, not domain state. A reader never writes on mount, so a
// stored id that is not among the offered windows stays stored.

export const MARKET_WINDOW_KEY = 'market-window'
export const MARKET_WINDOW_EVENT = 'market-window-change'

export function readMarketWindowId() {
  try {
    return localStorage.getItem(MARKET_WINDOW_KEY)
  } catch { /* fall through */ }
  return null
}

export function useMarketWindowId() {
  const [id, setIdState] = useState(readMarketWindowId)

  useEffect(() => {
    const handler = () => setIdState(readMarketWindowId())
    window.addEventListener(MARKET_WINDOW_EVENT, handler)
    return () => window.removeEventListener(MARKET_WINDOW_EVENT, handler)
  }, [])

  const setId = useCallback(next => {
    try { localStorage.setItem(MARKET_WINDOW_KEY, next) } catch { /* ignore */ }
    setIdState(next)
    window.dispatchEvent(new Event(MARKET_WINDOW_EVENT))
  }, [])

  return [id, setId]
}
