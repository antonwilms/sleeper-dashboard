import { useMemo, useState } from 'react'
import { DegradedBlock } from '../dp/DegradedBlock'
import { DefinitionPopover } from '../dp/DefinitionPopover'
import { buildUsageSplit, USAGE_SPLIT_METRICS } from '../../utils/depthChartStats'
import { GLOSSARY } from '../../utils/metricGlossary'

// The usage block above the depth chart (rendered only by teams/DepthChart.jsx): a ranked list of
// players by games-played share of the team in the chart's window, with the window count where there
// is one and the games played. The metric definition and the window sit in the title's popover. View-only.

// Literal class names: Tailwind scans source text, so these cannot be interpolated.
const POSITION_COLOUR = { QB: 'bg-dp-pos-qb', RB: 'bg-dp-pos-rb', WR: 'bg-dp-pos-wr', TE: 'bg-dp-pos-te' }

export function UsageSplit({ windowStats, playersMap, abbr, window, subjectId = null, onOpen }) {
  const [metric, setMetric] = useState('tgtShare')
  const split = useMemo(
    () => buildUsageSplit({ windowStats, playersMap, abbr, metric }),
    [windowStats, playersMap, abbr, metric]
  )
  const glossary = GLOSSARY[metric]
  const { unit } = USAGE_SPLIT_METRICS.find(m => m.id === metric)
  const colour = (p) => (p.id === subjectId ? 'bg-dp-up' : (POSITION_COLOUR[p.position] ?? 'bg-dp-slate-2'))
  const pct = (v) => `${Math.round(v * 100)}%`

  return (
    <div data-testid="dc-usage">
      <div data-testid="dc-usage-title" className="text-[13px] font-semibold text-dp-text mb-3.5">
        <DefinitionPopover term="Usage" scope={window.label} gloss={`${glossary.label}: ${glossary.definition}`} strategy="fixed">Usage</DefinitionPopover>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1">
          {USAGE_SPLIT_METRICS.map(m => (
            <button
              key={m.id}
              type="button"
              data-testid={`dc-usage-tab-${m.id}`}
              aria-pressed={metric === m.id}
              onClick={() => setMetric(m.id)}
              className={`text-xs px-2 py-1 rounded-md border ${
                metric === m.id ? 'bg-dp-up-bg border-dp-up-border text-dp-up-text' : 'border-dp-border text-dp-muted'
              }`}
            >{m.label}</button>
          ))}
        </div>

        {split == null ? (
          <DegradedBlock kind="no-baseline">
            No {glossary.label.toLowerCase()} for {abbr} in {window.label}.
          </DegradedBlock>
        ) : (
          // PROVISIONAL(heuristic): shares credit a traded player's weeks to his season team when the window season's gamelogs are not loaded · this view never requests them · complete gamelogs for the window season
          <ol data-testid="dc-usage-list" className="flex flex-col gap-1.5 text-xs">
            {split.named.map(p => (
              <li key={p.id} data-testid={`dc-usage-row-${p.id}`} className="flex items-center gap-2">
                <span data-testid={`dc-usage-marker-${p.id}`} className={`inline-block w-2 h-2 rounded-[2px] ${colour(p)}`} />
                <button
                  type="button"
                  data-testid={`dc-usage-name-${p.id}`}
                  onClick={() => onOpen?.(p.id)}
                  className={`w-28 shrink-0 truncate text-left hover:underline ${p.id === subjectId ? 'text-dp-text font-semibold' : 'text-dp-text-2'}`}
                >{p.name}</button>
                <div className="flex-1 h-2 rounded-full bg-dp-border">
                  <div
                    data-testid={`dc-usage-bar-${p.id}`}
                    className={`h-full rounded-full ${colour(p)}`}
                    style={{ width: `${(p.share / split.named[0].share) * 100}%` }}
                  />
                </div>
                <span data-testid={`dc-usage-value-${p.id}`} className="min-w-32 whitespace-nowrap shrink-0 text-right font-dp-mono text-dp-muted">
                  {pct(p.share)}{p.count != null && unit ? ` · ${p.count} ${unit}` : ''}{p.games != null ? ` · ${p.games} g` : ''}
                </span>
              </li>
            ))}
            {/* PROVISIONAL(heuristic): Others is 100% minus the named players' games-played shares · games-played shares do not partition the team's total · a per-player share of the team's season total would make it exact */}
            {split.others > 0 && (
              <li data-testid="dc-usage-others" className="flex items-center justify-between gap-2 pl-4 text-dp-muted">
                <span>Others</span>
                <span className="font-dp-mono">{pct(split.others)}</span>
              </li>
            )}
          </ol>
        )}
      </div>
    </div>
  )
}
