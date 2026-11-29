// View-only. The descriptor-driven table for Market's fact views (Overview / Stats / Usage / Efficiency) and
// Model view. No per-view branches — every column, label, value and sort key comes from factViews.js; a Model
// column's custom cell arrives as the `cells` prop, keyed by the descriptor's `cell`.
// Window stats, ranks and cell renderers arrive as props, and the player cell's depth label arrives as
// `playerDepth`; this file builds no data.
import { useCallback, useMemo } from 'react'
import { MarketTable } from '../dp/MarketTable'
import { SortTh, PlayerCell, ClickableRow } from '../dp/cells'
import { FROZEN_FIRST, FROZEN_EDGE, FROZEN_ROW_HOVER, FROZEN_POPOVER_LIFT } from '../dp/frozen'
import { RankPair } from '../dp/RankPair'
import { compareNullsLast } from '../../utils/sortUtils'
import { PPG_RANK_MIN_GAMES } from '../../utils/weeklyRanks'
import { factColumns, factCellValue, factCellRank, factCellMedian } from './factViews'

const MUTED_TOOLTIP = 'Market and model reference — not a window stat'

export function FactTable({
  view, posFilter, onPosFilter, loaded, rows, page, onPageChange, sortState, onSortChange, windowKind,
  statsMode, windowStats, ranks, prevRanks, prevSeason, myTeamName, onOpenPlayerDetail, filterBar,
  ros, cells, playerMarker, playerDepth, medians,
}) {
  const columns = useMemo(
    () => factColumns(view, posFilter, { windowKind, statsMode, ros }),
    [view, posFilter, windowKind, statsMode, ros]
  )
  const ctx = useCallback(row => ({
    ws: windowStats?.get(row.player_id) ?? null,
    med: medians?.get(row.player_id) ?? null,
    ext: { prevRank: prevRanks?.get(row.player_id) ?? null },
  }), [windowStats, prevRanks, medians])

  const sorted = useMemo(() => {
    const dir = sortState.direction === 'asc' ? 1 : -1
    const key = sortState.column
    if (key === 'full_name') return [...rows].sort((a, b) => compareNullsLast(a.full_name, b.full_name, dir))
    const col = columns.find(c => c.id === key)
    if (!col) return rows
    const val = row => {
      const { ws, ext } = ctx(row)
      return factCellValue(col, row, ws, ext)
    }
    return [...rows].sort((a, b) => compareNullsLast(val(a), val(b), dir))
  }, [rows, columns, sortState, ctx])

  const handleSort = id => {
    const def = id === 'full_name' ? 'asc' : (columns.find(c => c.id === id)?.defaultSortDir ?? 'desc')
    onSortChange(prev => prev.column === id
      ? { column: id, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
      : { column: id, direction: def })
    onPageChange(1)
  }
  const sortProps = { sortKey: sortState.column, sortAsc: sortState.direction === 'asc', onSort: handleSort }

  const tooltipFor = c => {
    if (c.id === 'prevFpPerGRank') {
      const basis = `by total points · by points per game (/g, min ${PPG_RANK_MIN_GAMES} games)`
      return prevSeason != null ? `Position rank in ${prevSeason}: ${basis}` : `Position rank in the prior season: ${basis}`
    }
    if (c.tooltip) return c.tooltip
    return c.muted ? MUTED_TOOLTIP : undefined
  }

  const header = (
    <>
      <SortTh label="Player" col="full_name" className={`${FROZEN_FIRST} ${FROZEN_EDGE} bg-dp-card-quiet`} {...sortProps} />
      {columns.map(c => (
        <SortTh key={c.id} label={c.label} col={c.id} align={c.align} tooltip={tooltipFor(c)} {...sortProps} />
      ))}
    </>
  )

  const renderRow = row => {
    const { ws, ext, med } = ctx(row)
    return (
      <ClickableRow key={row.player_id} row={row} onOpen={onOpenPlayerDetail}>
        <td className={`px-[18px] py-3 ${FROZEN_FIRST} ${FROZEN_EDGE} bg-dp-card-quiet ${FROZEN_ROW_HOVER} ${FROZEN_POPOVER_LIFT}`}><PlayerCell row={row} marker={playerMarker?.(row)} depth={playerDepth?.(row) ?? null} /></td>
        {columns.map(c => {
          if (c.cell === 'owner') {
            return (
              <td key={c.id} className="px-[18px] py-3 text-[12px]">
                <span className={row.ownerTeamName != null && row.ownerTeamName === myTeamName ? 'text-dp-up-text' : 'text-dp-text-2'}>
                  {row.ownerTeamName ?? 'Unowned'}
                </span>
              </td>
            )
          }
          if (c.cell === 'rankPair') {
            return (
              <td key={c.id} className="px-3 py-3 whitespace-nowrap font-dp-mono text-[13px] text-right text-dp-text">
                {ext.prevRank?.posRank == null
                  ? <span className="text-dp-muted text-xs">—</span>
                  : <RankPair prefix="#" rank={ext.prevRank.posRank} rankPpg={ext.prevRank.posRankPpg} title={null} />}
              </td>
            )
          }
          if (c.cell && cells?.[c.cell]) {
            return <td key={c.id} className={c.tdClass ?? `px-3 py-3 ${c.align === 'left' ? '' : 'text-right'}`}>{cells[c.cell](row)}</td>
          }
          const v = factCellValue(c, row, ws, ext)
          const rank = v == null ? null : factCellRank(c, ws, ranks)
          // PROVISIONAL(heuristic): an FP/G median can rest on ratio-scaled weekly points · the row has no served weeklyStats, or they did not sum to the season · weeklyStats on every played row (D-47)
          const md = v == null ? null : factCellMedian(c, ws, med)
          const cls = `px-3 py-3 whitespace-nowrap font-dp-mono text-[13px] ${c.align === 'left' ? '' : 'text-right'} ${c.muted ? 'text-dp-muted' : 'text-dp-text'}`
          return (
            <td key={c.id} className={cls}>
              {v == null ? <span className="text-dp-muted text-xs">—</span> : (
                <>
                  {c.metric ? c.metric.format(v) : c.format(v)}
                  {md != null && <span className="text-dp-muted">{` · ${c.metric.format(md)}`}</span>}
                  {rank && (
                    <span className="ml-1 text-[11px] text-dp-muted" title={`#${rank.rank} of ${rank.of} ${ws.position}s`}>#{rank.rank}</span>
                  )}
                </>
              )}
            </td>
          )
        })}
      </ClickableRow>
    )
  }

  const label = sortState.column === 'full_name' ? 'player'
    : (columns.find(c => c.id === sortState.column)?.label.toLowerCase() ?? sortState.column)

  return (
    <MarketTable
      posFilter={posFilter} onPosFilter={onPosFilter} loaded={loaded} header={header}
      colSpan={1 + columns.length} displayRows={sorted} page={page} onPageChange={onPageChange}
      renderRow={renderRow} activeColumnLabel={label} filterBar={filterBar}
    />
  )
}
