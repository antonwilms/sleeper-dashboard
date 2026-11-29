// Standings — Terminal-direction card table: mono uppercase headers, mono numerals, hairline rows.
// Every header sorts (two-state); opens by `#` ascending, which is the natural order.
import { SortTh } from '../dp/cells'
import { useTableSort } from '../../hooks/useTableSort'

const TH = 'px-3 py-3 font-mono text-[10.5px] tracking-[0.08em] font-medium uppercase whitespace-nowrap'
const TD = 'px-3 py-[11px] border-t border-[var(--color-border-subtle)]'

const field = (dir, key) => ({ dir, value: row => row[key] })
const SORT_COLUMNS = {
  rank: field('asc', 'rank'),
  team: { dir: 'asc', value: row => row.teamName || null },
  manager: { dir: 'asc', value: row => row.managerName || null },
  wins: field('desc', 'wins'),
  losses: field('asc', 'losses'),
  ties: field('desc', 'ties'),
  pf: field('desc', 'pointsFor'),
  pa: field('desc', 'pointsAgainst'),
}

export function StandingsTable({ standings }) {
  const { sortProps, sortRows } = useTableSort({ columns: SORT_COLUMNS, initial: { column: 'rank', direction: 'asc' } })
  const sortTh = (col, label, { align, className } = {}) => (
    <SortTh col={col} label={label} align={align} className={className} baseClass={TH} {...sortProps} />
  )
  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[12px] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] border-collapse">
          <thead>
            <tr className="text-left">
              {sortTh('rank', '#', { className: 'pl-4 w-10' })}
              {sortTh('team', 'Team')}
              {sortTh('manager', 'Manager')}
              {sortTh('wins', 'W', { align: 'center' })}
              {sortTh('losses', 'L', { align: 'center' })}
              {sortTh('ties', 'T', { align: 'center' })}
              {sortTh('pf', 'PF', { align: 'right' })}
              {sortTh('pa', 'PA', { align: 'right', className: 'pr-4' })}
            </tr>
          </thead>
          <tbody>
            {sortRows(standings).map(row => (
              <tr key={row.rosterId} className="hover:bg-[var(--color-surface-2)]">
                <td className={`${TD} pl-4 font-mono text-[var(--color-text-muted)]`}>{row.rank}</td>
                <td className={`${TD} font-medium text-[var(--color-text)]`}>{row.teamName}</td>
                <td className={`${TD} text-[var(--color-text-semi-muted)]`}>{row.managerName}</td>
                <td className={`${TD} text-center font-mono`}>{row.wins}</td>
                <td className={`${TD} text-center font-mono`}>{row.losses}</td>
                <td className={`${TD} text-center font-mono`}>{row.ties}</td>
                <td className={`${TD} text-right font-mono`}>{row.pointsFor.toFixed(2)}</td>
                <td className={`${TD} text-right font-mono pr-4 text-[var(--color-text-semi-muted)]`}>{row.pointsAgainst.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
