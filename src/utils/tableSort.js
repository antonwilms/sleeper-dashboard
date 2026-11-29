// Header-sort state transitions and row ordering for the record tables (This Week lineup, My Team,
// Standings). Pure; the one comparator is sortUtils.js's compareNullsLast, so "—" rows sit at the
// bottom in both directions. `state` is { column, direction: 'asc' | 'desc' } or null (natural order,
// i.e. the order the rows arrived in). The React wrapper is hooks/useTableSort.js.

import { compareNullsLast } from './sortUtils'

const flip = dir => (dir === 'asc' ? 'desc' : 'asc')

// A header click: a new column starts at its default direction; a second click flips it; a third goes
// back to natural order when `restoreNatural`, otherwise back to the default direction.
export function nextSortState(prev, col, defaultDir, { restoreNatural = false } = {}) {
  if (prev?.column !== col) return { column: col, direction: defaultDir }
  if (prev.direction === defaultDir) return { column: col, direction: flip(defaultDir) }
  return restoreNatural ? null : { column: col, direction: defaultDir }
}

// `columns`: { [col]: { dir: 'asc' | 'desc', value: row => any } }. With no state (or an unknown
// column) the same array is returned untouched. Array.prototype.sort is stable: ties keep natural order.
export function sortRowsBy(rows, state, columns) {
  const column = state == null ? undefined : columns[state.column]
  if (!column) return rows
  const d = state.direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => compareNullsLast(column.value(a), column.value(b), d))
}
