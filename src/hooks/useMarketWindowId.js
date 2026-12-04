import { useCallback, useEffect, useState } from 'react'

// The Market window id, shared by Market and the player pop-up: persisted to
// localStorage['market-window'] and announced on `window` (the event carries the new id) so a mounted
// reader (Market stays mounted under the pop-up) takes it. Readers take the announced id, so a choice
// holds for the session even when `localStorage.setItem` throws. View state, not domain state. A reader
// never writes on mount, so a stored id that is not among the offered windows stays stored.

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
    const handler = e => setIdState(e.detail)
    window.addEventListener(MARKET_WINDOW_EVENT, handler)
    return () => window.removeEventListener(MARKET_WINDOW_EVENT, handler)
  }, [])

  const setId = useCallback(next => {
    try { localStorage.setItem(MARKET_WINDOW_KEY, next) } catch { /* ignore */ }
    setIdState(next)
    window.dispatchEvent(new CustomEvent(MARKET_WINDOW_EVENT, { detail: next }))
  }, [])

  return [id, setId]
}
