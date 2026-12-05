import { DegradedBlock } from './DegradedBlock'
import { TIER_RANKS, performanceAxes, finishBand } from '../../utils/overviewPerformance'
import { TIER_BANDS, TIER_BAR, TIER_LABEL, TIER_FILL, TIER_INK, CHART_TOTAL_BAR } from './tierScale'
import { rankPairText } from './rankPairText'

// The pop-up Overview's Performance card body: points per game per season against that season's position
// tiers, and one season's weekly position finishes. Props only: every number comes from
// utils/overviewPerformance.js. A missing value is a gap or a dash, never 0.

const PLOT = { left: 40, right: 588, top: 12, bottom: 216 }
const VIEW_H = 298
const ROW_Y = { label: 236, fpg: 254, rank: 272, rankPpg: 290 }
const SEG_HALF = 24
const BAR_HALF = 12
const BAND_LABEL_MIN = 16 // a band shorter than this at the first column gets no inline label

function CardHead({ title, caption, legend }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-3.5">
      <span className="text-[13px] font-semibold text-dp-text">{title}</span>
      <span className="text-xs text-dp-muted">{caption}</span>
      {legend}
    </div>
  )
}

function TierLegend() {
  return (
    <span data-testid="perf-legend" className="ml-auto flex items-center gap-3 text-xs text-dp-muted">
      {TIER_BANDS.map(b => (
        <span key={b} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`inline-block h-2 w-3 rounded-sm ${TIER_BAR[b]}`} />
          {TIER_LABEL[b]}
        </span>
      ))}
    </span>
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

// The season column's hover: `2025 · 16 games · 264.3 pts · 16.5 per game · RB5 · RB7/g`.
function seasonTitle(position, s) {
  if (!Number.isFinite(s.fpg)) return `${s.label} · no scored games`
  const parts = [s.label, `${s.games} game${s.games === 1 ? '' : 's'}`]
  if (Number.isFinite(s.total)) parts.push(`${s.total.toFixed(1)} pts`)
  parts.push(`${s.fpg.toFixed(1)} per game`)
  if (s.rankTotal != null) parts.push(rankPairText(position, s.rankTotal, s.rankPpg))
  return parts.join(' · ')
}

function SeasonChart({ position, series }) {
  const axes = performanceAxes(series)
  if (axes == null) return noHistory()
  const h = PLOT.bottom - PLOT.top
  // A negative value is drawn on the baseline; its labels and hover print the real number.
  const y = v => PLOT.bottom - (Math.max(0, v) / axes.ppg.top) * h
  const yTotal = v => PLOT.bottom - (Math.max(0, v) / axes.total.top) * h
  const colW = (PLOT.right - PLOT.left) / series.length
  const x = i => PLOT.left + (i + 0.5) * colW

  // Column i draws its own segment (reaching the plot edge at either end) and the join to the next
  // column, between two heights that each side supplies (null → that side has no bound, so no join).
  const shapes = i => {
    const own = series[i].tiers
    const next = series[i + 1]?.tiers
    const flat = {
      x1: i === 0 ? PLOT.left : x(i) - SEG_HALF,
      x2: i === series.length - 1 ? PLOT.right : x(i) + SEG_HALF,
      a: own, b: own,
    }
    return next ? [flat, { x1: x(i) + SEG_HALF, x2: x(i + 1) - SEG_HALF, a: own, b: next }] : [flat]
  }
  const bands = [[null, 12], [12, 24], [24, 36]]
  const bound = (tiers, k) => (k == null ? PLOT.top : tiers[k] == null ? null : y(tiers[k]))

  const line = runs(series.map((s, i) => (Number.isFinite(s.fpg) ? { x: x(i), y: y(s.fpg) } : null)))

  // Each band is labelled at the left edge, where it sits at the first column.
  const bandLabels = bands.flatMap(([upper, lower], bi) => {
    const top = bound(series[0].tiers, upper)
    const bottom = bound(series[0].tiers, lower)
    if (top == null || bottom == null || bottom - top < BAND_LABEL_MIN) return []
    return [{ band: TIER_BANDS[bi], text: `${position}${bi + 1}`, y: (top + bottom) / 2 + 4.5 }]
  })

  return (
    <div className="overflow-x-auto dpwide:max-w-[760px]">
      <svg data-testid="perf-chart" viewBox={`0 0 640 ${VIEW_H}`} className="w-full min-w-[600px]">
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
                  return <polygon key={lower} className={TIER_FILL[TIER_BANDS[bi]]} points={`${x1},${ys[0]} ${x2},${ys[1]} ${x2},${ys[2]} ${x1},${ys[3]}`} />
                })}
                {TIER_RANKS.map(k => (a[k] != null && b[k] != null
                  ? <line key={k} x1={x1} x2={x2} y1={y(a[k])} y2={y(b[k])} className="stroke-dp-border" strokeDasharray="3 3" />
                  : null))}
              </g>
            ))}
          </g>
        ))}
        {axes.ppg.ticks.map(t => (
          <line key={t} data-testid={`perf-grid-${t}`} x1={PLOT.left} x2={PLOT.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-dp-border-raised' : 'stroke-dp-border'} />
        ))}
        {axes.ppg.ticks.map(t => (
          <text key={t} data-testid={`perf-ytick-${t}`} x={PLOT.left - 6} y={y(t) + 4.5} textAnchor="end" fontSize="13" className="font-dp-mono fill-dp-muted">{t}</text>
        ))}
        {/* The right axis shares the left axis's gridlines, tick for tick. */}
        {axes.total?.ticks.map((t, j) => (
          <text key={t} data-testid={`perf-ttick-${t}`} x={PLOT.right + 6} y={y(axes.ppg.ticks[j]) + 4.5} textAnchor="start" fontSize="13" className="font-dp-mono fill-dp-muted">{t}</text>
        ))}
        {series.map((s, i) => (axes.total && Number.isFinite(s.total) && s.total > 0
          ? <rect key={s.key} data-testid={`perf-bar-${s.key}`} data-total={s.total.toFixed(1)} x={x(i) - BAR_HALF} width={2 * BAR_HALF} y={yTotal(s.total)} height={PLOT.bottom - yTotal(s.total)} className={CHART_TOTAL_BAR} />
          : null))}
        {bandLabels.map(l => (
          <text key={l.band} data-testid={`perf-band-label-${l.band}`} x={PLOT.left + 4} y={l.y} fontSize="13" className={`font-dp-mono ${TIER_INK[l.band]}`}>{l.text}</text>
        ))}
        {line.filter(r => r.length > 1).map(r => (
          <polyline key={r[0].x} data-testid="perf-line" points={r.map(p => `${p.x},${p.y}`).join(' ')} fill="none" strokeWidth="2" className="stroke-dp-text" />
        ))}
        {series.map((s, i) => (
          <g key={s.key}>
            {Number.isFinite(s.fpg) && (
              <circle data-testid={`perf-pt-${s.key}`} cx={x(i)} cy={y(s.fpg)} r="5" strokeWidth="2" className="fill-dp-card stroke-dp-text" />
            )}
            <text data-testid={`perf-label-${s.key}`} x={x(i)} y={ROW_Y.label} textAnchor="middle" fontSize="13" className="fill-dp-muted">{s.label}</text>
            {/* PROVISIONAL(no-data): FP/G gap — no finite season points for this player · the row's fantasyPoints is not finite, or he has no live line · a scored row for that season */}
            <text data-testid={`perf-fpg-${s.key}`} x={x(i)} y={ROW_Y.fpg} textAnchor="middle" fontSize="13" className="font-dp-mono fill-dp-text">
              {Number.isFinite(s.fpg) ? s.fpg.toFixed(1) : '—'}
            </text>
            {s.rankTotal != null && (
              <text data-testid={`perf-rank-total-${s.key}`} x={x(i)} y={ROW_Y.rank} textAnchor="middle" fontSize="13" className={`font-dp-mono ${TIER_INK[finishBand(s.rankTotal)]}`}>
                {`${position}${s.rankTotal}`}
              </text>
            )}
            {s.rankPpg != null && (
              <text data-testid={`perf-rank-${s.key}`} x={x(i)} y={ROW_Y.rankPpg} textAnchor="middle" fontSize="13" className={`font-dp-mono ${TIER_INK[finishBand(s.rankPpg)]}`}>
                {`${position}${s.rankPpg}/g`}
              </text>
            )}
          </g>
        ))}
        {/* Hover targets, drawn last so they sit on top. */}
        {series.map((s, i) => (
          <rect key={s.key} data-testid={`perf-hit-${s.key}`} x={x(i) - colW / 2} y={0} width={colW} height={VIEW_H} fill="transparent">
            <title>{seasonTitle(position, s)}</title>
          </rect>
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
        <div data-testid={`perf-week-${week.week}-bar`} className={`w-full rounded-t-[3px] ${TIER_BAR[band]}`} style={{ height: `${height}px` }} />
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
      <div className="mb-2">
        <span className="text-[13px] font-semibold text-dp-text">{stripLabel} by week</span>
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
        <CardHead
          title="Performance"
          caption={`points per game (line, left axis) and season total (bars, right axis) against each season's ${position} tiers`}
          legend={<TierLegend />}
        />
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
