import { DegradedBlock } from './DegradedBlock'
import { TIER_RANKS } from '../../utils/overviewPerformance'

// The pop-up Overview's Performance card body: points per game per season against that season's position
// tiers, and one season's weekly position finishes. Props only: every number comes from
// utils/overviewPerformance.js. A missing value is a gap or a dash, never 0.

const PLOT = { left: 16, right: 540, top: 12, bottom: 176 }
const SEG_HALF = 24
const LABEL_X = 548
const BAND_FILL = ['fill-dp-up/15', 'fill-dp-up/10', 'fill-dp-up/5']
const STRIP_BAR = { top12: 'bg-dp-up', top24: 'bg-dp-up/45', rest: 'bg-dp-slate-2' }
const LEGEND = [['bg-dp-up', 'top 12'], ['bg-dp-up/45', '13–24'], ['bg-dp-slate-2', '25+']]

function CardHead({ title, caption }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-3.5">
      <span className="text-[13px] font-semibold text-dp-text">{title}</span>
      <span className="text-xs text-dp-muted">{caption}</span>
    </div>
  )
}

function noHistory() {
  return <p className="text-xs text-dp-muted italic">No season history available.</p>
}

// Runs of consecutive points with a finite value: [[{ x, y }, …], …].
function runs(points) {
  const out = []
  let run = []
  for (const p of points) {
    if (p == null) { if (run.length) out.push(run); run = []; continue }
    run.push(p)
  }
  if (run.length) out.push(run)
  return out
}

function SeasonChart({ position, series }) {
  const values = series
    .flatMap(s => [s.fpg, ...TIER_RANKS.map(k => s.tiers[k])])
    .filter(Number.isFinite)
  if (values.length === 0) return noHistory()
  const lo = Math.min(...values) - 1
  const hi = Math.max(...values) + 1
  const y = v => PLOT.bottom - ((v - lo) / (hi - lo)) * (PLOT.bottom - PLOT.top)
  const x = i => PLOT.left + ((i + 0.5) * (PLOT.right - PLOT.left)) / series.length

  // Column i draws its own 48-unit segment and the join to the next column, between two heights that
  // each side supplies (null → that side has no bound, so no join).
  const shapes = i => {
    const own = series[i].tiers
    const next = series[i + 1]?.tiers
    const flat = { x1: x(i) - SEG_HALF, x2: x(i) + SEG_HALF, a: own, b: own }
    return next ? [flat, { x1: x(i) + SEG_HALF, x2: x(i + 1) - SEG_HALF, a: own, b: next }] : [flat]
  }
  const bands = [[null, 12], [12, 24], [24, 36]]
  const bound = (tiers, k) => (k == null ? PLOT.top : tiers[k] == null ? null : y(tiers[k]))

  const line = runs(series.map((s, i) => (Number.isFinite(s.fpg) ? { x: x(i), y: y(s.fpg) } : null)))

  return (
    <div className="overflow-x-auto dpwide:max-w-[760px]">
      <svg data-testid="perf-chart" viewBox="0 0 640 236" className="w-full min-w-[600px]">
        {series.map((s, i) => (
          <g
            key={s.key}
            data-testid={`perf-col-${s.key}`}
            data-t12={s.tiers[12]?.toFixed(2)}
            data-t24={s.tiers[24]?.toFixed(2)}
            data-t36={s.tiers[36]?.toFixed(2)}
          >
            {shapes(i).map(({ x1, x2, a, b }) => (
              <g key={x1}>
                {bands.map(([upper, lower], bi) => {
                  const ys = [bound(a, upper), bound(b, upper), bound(b, lower), bound(a, lower)]
                  if (ys.includes(null)) return null
                  return <polygon key={lower} className={BAND_FILL[bi]} points={`${x1},${ys[0]} ${x2},${ys[1]} ${x2},${ys[2]} ${x1},${ys[3]}`} />
                })}
                {TIER_RANKS.map(k => (a[k] != null && b[k] != null
                  ? <line key={k} x1={x1} x2={x2} y1={y(a[k])} y2={y(b[k])} className="stroke-dp-border" strokeDasharray="3 3" />
                  : null))}
              </g>
            ))}
          </g>
        ))}
        {TIER_RANKS.map((k, i) => {
          const last = series.findLast(s => s.tiers[k] != null)
          return last
            ? <text key={k} x={LABEL_X} y={y(last.tiers[k]) + 4} fontSize="13" className="fill-dp-muted">{`${position}${i + 1} tier`}</text>
            : null
        })}
        {line.filter(r => r.length > 1).map(r => (
          <polyline key={r[0].x} points={r.map(p => `${p.x},${p.y}`).join(' ')} fill="none" strokeWidth="2" className="stroke-dp-text" />
        ))}
        {series.map((s, i) => (
          <g key={s.key}>
            {Number.isFinite(s.fpg) && (
              <circle data-testid={`perf-pt-${s.key}`} cx={x(i)} cy={y(s.fpg)} r="5" strokeWidth="2" className="fill-dp-card stroke-dp-text" />
            )}
            <text data-testid={`perf-label-${s.key}`} x={x(i)} y="196" textAnchor="middle" fontSize="13" className="fill-dp-muted">{s.label}</text>
            {/* PROVISIONAL(no-data): FP/G gap — no finite season points for this player · the row's fantasyPoints is not finite, or he has no live line · a scored row for that season */}
            <text data-testid={`perf-fpg-${s.key}`} x={x(i)} y="214" textAnchor="middle" fontSize="13" className="font-dp-mono fill-dp-text">
              {Number.isFinite(s.fpg) ? s.fpg.toFixed(1) : '—'}
            </text>
            {s.rankPpg != null && (
              <text data-testid={`perf-rank-${s.key}`} x={x(i)} y="230" textAnchor="middle" fontSize="13" className="font-dp-mono fill-dp-up-text">
                {`${position}${s.rankPpg}/g`}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}

function WeekColumn({ week, maxPoints }) {
  const { kind, points, band } = week
  let body
  if (kind === 'played') {
    const height = maxPoints > 0 ? Math.max(2, Math.round((Math.max(points, 0) / maxPoints) * 64)) : 2
    body = (
      <>
        <span className="font-dp-mono text-xs text-dp-text-4">{Math.round(points)}</span>
        <div data-testid={`perf-week-${week.week}-bar`} className={`w-full rounded-t-[3px] ${STRIP_BAR[band]}`} style={{ height: `${height}px` }} />
      </>
    )
  } else if (kind === 'bye' || kind === 'dnp') {
    body = (
      <>
        <span className="text-xs text-dp-muted">{kind === 'bye' ? 'bye' : 'out'}</span>
        <div className={`w-full h-[2px] ${kind === 'bye' ? 'bg-dp-bye' : 'bg-dp-missed'}`} />
      </>
    )
  } else if (kind === 'none') {
    // PROVISIONAL(no-data): week with no recorded game · served season-totals record real byes as X; a live week whose fetch failed or that the schedule cannot place · a B code in served weeklyStatus / a successful fetch and a complete schedule
    body = <span className="text-xs text-dp-muted">—</span>
  } else {
    body = <div className="w-full border-t border-dashed border-dp-border" />
  }
  return (
    <div data-testid={`perf-week-${week.week}`} data-kind={kind} data-band={band ?? undefined} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-0.5">
      {body}
      <span className="font-dp-mono text-xs text-dp-muted-2">{week.week}</span>
    </div>
  )
}

function WeeklyStripBlock({ position, strip, stripSeason, stripLabel }) {
  if (strip.status === 'unavailable') {
    return (
      <DegradedBlock kind="not-measured-then">
        Weekly position finishes need every {position}&apos;s {stripSeason} weeks scored under this league&apos;s settings; {strip.missing} {position} rows are not.
      </DegradedBlock>
    )
  }
  if (strip.status === 'not-loaded') return <p className="text-xs text-dp-muted">No {stripSeason} weekly stats loaded.</p>
  if (strip.status === 'positions') return <p className="text-xs text-dp-muted">Weekly finishes are shown for QB, RB, WR and TE.</p>

  const maxPoints = Math.max(0, ...strip.weeks.filter(w => w.kind === 'played').map(w => w.points))
  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-2">
        <span className="text-[13px] font-semibold text-dp-text">{stripLabel} by week</span>
        <span data-testid="perf-strip-caption" className="text-xs text-dp-muted">
          {strip.played === 0 ? 'No games yet' : `${strip.top12} of ${strip.played} games as a top-12 ${position}`}
        </span>
        <span className="ml-auto flex items-center gap-3 text-xs text-dp-muted">
          {LEGEND.map(([cls, text]) => (
            <span key={text} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`inline-block h-2 w-3 rounded-sm ${cls}`} />
              {text}
            </span>
          ))}
        </span>
      </div>
      <div className="overflow-x-auto">
        <div className="flex items-end gap-1 h-[96px] min-w-[540px] 2xl:min-w-0">
          {strip.weeks.map(w => <WeekColumn key={w.week} week={w} maxPoints={maxPoints} />)}
        </div>
      </div>
    </>
  )
}

export function OverviewPerformance({ position, series, strip, stripSeason, stripLabel }) {
  return (
    // From 2xl the season chart and the by-week strip sit side by side.
    <div className={strip != null ? '2xl:grid 2xl:grid-cols-[2fr_1fr] 2xl:gap-6 2xl:items-start' : undefined}>
      <div className="min-w-0">
        <CardHead title="Performance" caption={`points per game against the ${position} tiers of each season`} />
        {series.length === 0 ? noHistory() : <SeasonChart position={position} series={series} />}
      </div>
      {strip != null && (
        <div className="min-w-0">
          <div className="h-px bg-dp-border my-4 2xl:hidden" />
          <WeeklyStripBlock position={position} strip={strip} stripSeason={stripSeason} stripLabel={stripLabel} />
        </div>
      )}
    </div>
  )
}
