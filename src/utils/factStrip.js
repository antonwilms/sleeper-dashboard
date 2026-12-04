// View-only, pure. The player pop-up's five-stat fact strip: which Market metrics each position
// shows, and each item's value, rank, band, track and ticks from that player's window stats and ranks.
// Values and ranks are Market's own (the caller passes buildWindowStats/rankWindow results). Never
// imported by projection/scoring.
import { METRIC_BY_ID } from './marketMetrics'
import { GLOSSARY, headerLabel } from './metricGlossary'
import { finishBand } from './overviewPerformance'

export const FACT_STRIP_IDS = {
  QB: ['fpPerG', 'fp', 'passAttPerG', 'carryShare', 'looksPerG'],
  RB: ['fpPerG', 'fp', 'snapPct', 'carryShare', 'tgtShare'],
  WR: ['fpPerG', 'fp', 'snapPct', 'tgtShare', 'looksPerG'],
  TE: ['fpPerG', 'fp', 'snapPct', 'tgtShare', 'looksPerG'],
}
export const FACT_TICKS = [12, 24]

// 1 for the best rank, 0 for the last.
export function trackFill(rank, of) {
  if (of <= 1) return 1
  return 1 - (rank - 1) / (of - 1)
}

// null for a position with no strip. `ws` is that player's window stats (or null), `rank` his
// rankWindow entry (or null).
export function buildFactStrip({ position, ws, rank }) {
  if (!Object.hasOwn(FACT_STRIP_IDS, position)) return null
  return FACT_STRIP_IDS[position].map(id => {
    const metric = METRIC_BY_ID[id]
    const v = ws && metric.positions.includes(ws.position) ? metric.value(ws) : null
    const has = Number.isFinite(v)
    const r = has ? (rank?.[id] ?? null) : null
    return {
      id,
      label: headerLabel(id),
      term: GLOSSARY[id].label,
      gloss: GLOSSARY[id].definition,
      value: has ? metric.format(v) : '—',
      rank: r,
      band: r ? finishBand(r.rank) : null,
      fill: r ? trackFill(r.rank, r.of) : null,
      ticks: r ? FACT_TICKS.filter(k => k < r.of).map(k => ({ k, at: trackFill(k, r.of) })) : [],
    }
  })
}
