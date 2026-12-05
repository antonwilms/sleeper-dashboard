import { useMemo } from 'react'
import { DefinitionPopover } from './DefinitionPopover'
import { buildUsageGrid } from '../../utils/usageEfficiency'
import { RANK_TEXT } from './typeScale'
import { TIER_FILL, TIER_TEXT } from './tierScale'
import { finishBand } from '../../utils/overviewPerformance'

// The pop-up Overview's Usage card body: one small chart per usage-grid row. Props only. Values, ranks and
// bands come from usageEfficiency.buildUsageGrid — the Usage tab's own call — and this component only
// draws them. A missing value breaks the line; it is never drawn as 0.

const W = 160
const H = 48
const INSET = 4
const LONE_HALF = 6 // a band or median over a single column still needs a width to be seen

// Runs of consecutive column indexes for which `pick(cell)` is finite.
function runs(cells, pick) {
  const out = []
  let run = []
  cells.forEach((cell, i) => {
    if (!Number.isFinite(pick(cell))) { if (run.length) out.push(run); run = []; return }
    run.push({ i, cell })
  })
  if (run.length) out.push(run)
  return out
}

function MiniChart({ row }) {
  const { cells, direction } = row
  const values = cells
    .flatMap(c => [c.value, c.band?.best, c.band?.top12, c.band?.median])
    .filter(Number.isFinite)
  if (values.length === 0) return null
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  if (lo === hi) { lo -= 1; hi += 1 } else { const pad = (hi - lo) * 0.05; lo -= pad; hi += pad }
  // Lower-is-better rows are drawn inverted, so better is up on every mini.
  const y = v => {
    const t = (v - lo) / (hi - lo)
    return INSET + (direction === 'down' ? t : 1 - t) * (H - 2 * INSET)
  }
  const x = i => ((i + 0.5) * W) / cells.length
  const along = (run, pick) => (run.length === 1
    ? [[x(run[0].i) - LONE_HALF, y(pick(run[0].cell))], [x(run[0].i) + LONE_HALF, y(pick(run[0].cell))]]
    : run.map(p => [x(p.i), y(pick(p.cell))]))
  const pts = list => list.map(p => p.join(',')).join(' ')

  const last = cells.map((c, i) => ({ c, i })).findLast(p => Number.isFinite(p.c.value))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {runs(cells, c => c.band?.best).map(run => (
        <polygon
          key={run[0].i}
          data-testid={`usage-mini-${row.id}-band`}
          className={TIER_FILL.top12}
          points={pts([...along(run, c => c.band.best), ...along(run, c => c.band.top12).reverse()])}
        />
      ))}
      {runs(cells, c => c.band?.median).map(run => (
        <polyline key={run[0].i} points={pts(along(run, c => c.band.median))} fill="none" className="stroke-dp-muted-2" strokeDasharray="3 3" />
      ))}
      {/* PROVISIONAL(no-data): gap in the usage line — no finite value for this season · untracked key, no weekly coverage, or no live row · the key tracked / weeklyStats served for that season */}
      {runs(cells, c => c.value).map(run => (run.length === 1
        ? <circle key={run[0].i} data-testid={`usage-mini-${row.id}-seg`} cx={x(run[0].i)} cy={y(run[0].cell.value)} r="1.5" className="fill-dp-text" />
        : <polyline key={run[0].i} data-testid={`usage-mini-${row.id}-seg`} points={pts(run.map(p => [x(p.i), y(p.cell.value)]))} fill="none" strokeWidth="1.5" className="stroke-dp-text" />))}
      {last && (
        <circle data-testid={`usage-mini-${row.id}-pt-${last.c.season}`} cx={x(last.i)} cy={y(last.c.value)} r="3" className="fill-dp-text" />
      )}
    </svg>
  )
}

function Mini({ position, row, columns }) {
  const index = row.cells.findLastIndex(c => Number.isFinite(c.value))
  const latest = index >= 0 ? row.cells[index] : null
  const column = index >= 0 ? columns[index] : null
  const marker = latest == null ? null : !latest.qualified ? `<${column.minGp} g` : latest.lowVolume ? 'low vol' : null
  return (
    <div data-testid={`usage-mini-${row.id}`} className="min-w-0">
      <div className="text-xs">
        <DefinitionPopover term={row.meta.label} gloss={row.meta.note}>
          <span className="text-dp-muted">{row.meta.label}</span>
        </DefinitionPopover>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-1.5 mt-0.5">
        {/* PROVISIONAL(no-data): latest value reads — when no column has a finite value · untracked key, no weekly coverage, or no live row in every axis season · the key tracked / weeklyStats served for those seasons */}
        <span data-testid={`usage-mini-${row.id}-value`} className="font-dp-mono text-sm text-dp-text">
          {latest ? row.meta.format(latest.value) : '—'}
        </span>
        {latest?.rank != null ? (
          <span
            data-testid={`usage-mini-${row.id}-rank`}
            title={`#${latest.rank} of ${latest.of}`}
            className={`font-dp-mono ${RANK_TEXT} ${row.direction === 'neutral' ? 'text-dp-muted' : TIER_TEXT[finishBand(latest.rank)]}`}
          >
            {`${position}${latest.rank}`}
          </span>
        ) : marker && <span className="font-dp-mono text-xs text-dp-muted">{marker}</span>}
        {latest && index < columns.length - 1 && <span className="text-xs text-dp-muted">· {latest.season}</span>}
      </div>
      <MiniChart row={row} />
      <div className="flex justify-between font-dp-mono text-xs text-dp-muted">
        <span>{columns[0].season}</span>
        {columns.length > 1 && <span>{columns[columns.length - 1].season}</span>}
      </div>
    </div>
  )
}

export function OverviewUsage({
  careerStats, playersMap, playerId, position, axisSeasons, gameLogsByYear, currentSeasonTotals, liveUsable,
}) {
  const grid = useMemo(
    () => buildUsageGrid({
      playerId, position, seasons: axisSeasons, careerStats, playerMap: playersMap, gameLogsByYear,
      currentSeasonTotals, liveUsable,
    }),
    [playerId, position, axisSeasons, careerStats, playersMap, gameLogsByYear, currentSeasonTotals, liveUsable]
  )

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-3.5">
        <span className="text-[13px] font-semibold text-dp-text">Usage</span>
        <span className="text-xs text-dp-muted">{`by season · shaded = range of the top-12 ${position}s · dashed = ${position} median`}</span>
      </div>
      {grid.columns.length === 0 ? (
        <p className="text-xs text-dp-muted italic">No qualifying seasons.</p>
      ) : (
        // PROVISIONAL(heuristic): share minis credit a week to the season team when that season's gamelogs are not loaded · makeWeekTeam's fallback · complete gamelogs for every axis season
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-5 gap-y-4">
          {grid.rows.map(row => <Mini key={row.id} position={position} row={row} columns={grid.columns} />)}
        </div>
      )}
    </>
  )
}
