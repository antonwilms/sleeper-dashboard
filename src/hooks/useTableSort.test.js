// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useTableSort } from './useTableSort'

const rows = [{ a: 2 }, { a: 3 }, { a: 1 }]
const columns = dir => ({ a: { dir, value: r => r.a } })

describe('useTableSort', () => {
  it('T4 three header clicks go default → flipped → natural order', () => {
    const { result } = renderHook(() => useTableSort({ columns: columns('desc'), restoreNatural: true }))
    const order = () => result.current.sortRows(rows).map(r => r.a)
    act(() => result.current.sortProps.onSort('a'))
    expect(order()).toEqual([3, 2, 1])
    expect(result.current.sortProps).toMatchObject({ sortKey: 'a', sortAsc: false, idleHint: true })
    act(() => result.current.sortProps.onSort('a'))
    expect(order()).toEqual([1, 2, 3])
    expect(result.current.sortProps.sortAsc).toBe(true)
    act(() => result.current.sortProps.onSort('a'))
    expect(order()).toEqual([2, 3, 1])
    expect(result.current.sortProps.sortKey).toBeNull()
  })

  it('T4 a first click uses the current columns, not the first render\'s', () => {
    const { result, rerender } = renderHook(
      ({ dir }) => useTableSort({ columns: columns(dir), restoreNatural: true }),
      { initialProps: { dir: 'desc' } }
    )
    rerender({ dir: 'asc' })
    act(() => result.current.sortProps.onSort('a'))
    expect(result.current.sortState).toEqual({ column: 'a', direction: 'asc' })
  })
})
