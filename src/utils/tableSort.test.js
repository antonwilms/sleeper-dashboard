import { describe, it, expect } from 'vitest'
import { nextSortState, sortRowsBy } from './tableSort'

describe('nextSortState', () => {
  it('T1 cycles default → flipped → natural (restoreNatural) or default; a new column starts at its default', () => {
    const first = nextSortState(null, 'a', 'desc', { restoreNatural: true })
    expect(first).toEqual({ column: 'a', direction: 'desc' })
    const second = nextSortState(first, 'a', 'desc', { restoreNatural: true })
    expect(second).toEqual({ column: 'a', direction: 'asc' })
    expect(nextSortState(second, 'a', 'desc', { restoreNatural: true })).toBeNull()
    expect(nextSortState(second, 'a', 'desc')).toEqual({ column: 'a', direction: 'desc' })
    for (const prev of [first, second]) {
      expect(nextSortState(prev, 'b', 'asc', { restoreNatural: true })).toEqual({ column: 'b', direction: 'asc' })
    }
  })
})

describe('sortRowsBy', () => {
  const rows = [{ v: 5 }, { v: null }, { v: 9 }, { v: NaN }, { v: 1 }]
  const columns = { v: { dir: 'desc', value: r => r.v } }
  const values = state => sortRowsBy(rows, state, columns).map(r => r.v)

  it('T2 sinks null/NaN in both directions (input order among them)', () => {
    expect(values({ column: 'v', direction: 'desc' })).toEqual([9, 5, 1, null, NaN])
    expect(values({ column: 'v', direction: 'asc' })).toEqual([1, 5, 9, null, NaN])
  })

  it('T2 returns the same array reference in natural order', () => {
    expect(sortRowsBy(rows, null, columns)).toBe(rows)
    expect(sortRowsBy(rows, { column: 'nope', direction: 'asc' }, columns)).toBe(rows)
  })
})
