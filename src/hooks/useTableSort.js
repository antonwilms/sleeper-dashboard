// View-local header-sort state for one table (never domain state, never persisted: each visit opens in
// the table's `initial` order). `columns` is passed on every render because its getters close over
// render values; `onSort` is recreated each render so it always reads the current default direction.
// Spread `sortProps` onto dp/cells.jsx's SortTh. Market and Teams use usePlayersTable instead.

import { useState } from 'react'
import { nextSortState, sortRowsBy } from '../utils/tableSort'

export function useTableSort({ columns, initial = null, restoreNatural = false }) {
  const [state, setState] = useState(initial)
  const onSort = col => setState(prev => nextSortState(prev, col, columns[col]?.dir ?? 'desc', { restoreNatural }))
  return {
    sortState: state,
    sortProps: { sortKey: state?.column ?? null, sortAsc: state?.direction === 'asc', onSort, idleHint: true },
    sortRows: rows => sortRowsBy(rows, state, columns),
  }
}
