import { useMemo, useState } from 'react'
import { DegradedBlock } from '../dp/DegradedBlock'
import { buildUsageSplit, USAGE_SPLIT_METRICS } from '../../utils/depthChartStats'
import { GLOSSARY } from '../../utils/metricGlossary'

// The usage-split bar under the offence formation (rendered only by teams/DepthChart.jsx): each
// player's games-played share of the team in the formation's window. View-only.

// Literal class names: Tailwind scans source text, so these cannot be interpolated.
const POSITION_COLOUR = { QB: 'bg-dp-pos-qb', RB: 'bg-dp-pos-rb', WR: 'bg-dp-pos-wr', TE: 'bg-dp-pos-te' }

export function UsageSplit({ windowStats, playersMap, abbr, window, subjectId = null }) {
  const [metric, setMetric] = useState('tgtShare')
  const split = useMemo(
    () => buildUsageSplit({ windowStats, playersMap, abbr, metric }),
    [windowStats, playersMap, abbr, metric]
  )
  const glossary = GLOSSARY[metric]
  const colour = (p) => (p.id === subjectId ? 'bg-dp-up' : (POSITION_COLOUR[p.position] ?? 'bg-dp-slate-2'))
  const pct = (v) => `${Math.round(v * 100)}%`

  return (
    <div data-testid="dc-usage" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {USAGE_SPLIT_METRICS.map(m => (
            <button
              key={m.id}
              type="button"
              data-testid={`dc-usage-tab-${m.id}`}
              aria-pressed={metric === m.id}
              onClick={() => setMetric(m.id)}
              className={`text-[11px] px-2 py-1 rounded-md border ${
                metric === m.id ? 'bg-dp-up-bg border-dp-up-border text-dp-up-text' : 'border-dp-border text-dp-muted'
              }`}
            >{m.label}</button>
          ))}
        </div>
        <span title={glossary.definition} className="text-[11px] text-dp-muted ml-auto text-right">
          {glossary.label} · {window.label}
        </span>
      </div>

      {split == null ? (
        <DegradedBlock kind="no-baseline">
          No {glossary.label.toLowerCase()} for {abbr} in {window.label}.
        </DegradedBlock>
      ) : (
        <>
          <div className="h-2.5 rounded-full overflow-hidden flex gap-[2px]">
            {/* PROVISIONAL(heuristic): shares credit a traded player's weeks to his season team when the window season's gamelogs are not loaded · this view never requests them · complete gamelogs for the window season */}
            {split.named.map(p => (
              <div key={p.id} data-testid={`dc-usage-seg-${p.id}`} className={colour(p)} style={{ width: `${(p.share / split.scale) * 100}%` }} />
            ))}
            {/* PROVISIONAL(heuristic): Others is 100% minus the named players' games-played shares · games-played shares do not partition the team's total · a per-player share of the team's season total would make it exact */}
            {split.others > 0 && (
              <div data-testid="dc-usage-others" className="bg-dp-slate" style={{ width: `${(split.others / split.scale) * 100}%` }} />
            )}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-dp-muted">
            {split.named.map(p => (
              <span key={p.id} data-testid={`dc-usage-legend-${p.id}`} className="flex items-center gap-1">
                <span className={`inline-block w-2 h-2 rounded-[2px] ${colour(p)}`} />
                <span className="text-dp-text-2">{p.name}</span>
                <span className="font-dp-mono">{pct(p.share)}</span>
              </span>
            ))}
            {split.others > 0 && (
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-[2px] bg-dp-slate" />
                Others {pct(split.others)}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
