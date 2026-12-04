import { useMemo } from 'react'
import { DefinitionPopover } from './DefinitionPopover'
import { DegradedBlock } from './DegradedBlock'
import { buildEnvironmentHeatmap } from '../../utils/overviewEnvironment'
import { SERIES_METRIC_META, ordinal } from '../../utils/environment'
import { GLOSSARY } from '../../utils/metricGlossary'
import { scaleCss, scaleInk } from '../../utils/percentileColour'

// The pop-up Overview's Environment card body: a metric × season heatmap of his team's offence, shaded by
// league rank. Props only; values and ranks come from utils/overviewEnvironment.js.

function HeatCell({ metric, cell }) {
  const testId = `env-cell-${metric}-${cell.season}`
  if (cell.value == null) {
    // PROVISIONAL(no-data): void heatmap cell — no resolved team or no complete teamcontext season · the season is outside the loaded window or the player's team is unknown that season · a loaded, complete teamcontext season and a resolved team
    return <td data-testid={testId} data-void="true" className="border-b border-dashed border-dp-border" />
  }
  const shaded = cell.shade != null
  return (
    <td
      data-testid={testId}
      data-shade={shaded ? cell.shade.toFixed(4) : undefined}
      data-rank={cell.rank ?? undefined}
      title={cell.rank != null ? `${ordinal(cell.rank)} of ${cell.n}` : undefined}
      className={`rounded-[4px] px-1.5 py-1.5 text-center font-dp-mono whitespace-nowrap ${shaded ? '' : 'bg-dp-chip text-dp-text'}`}
      style={shaded ? { backgroundColor: scaleCss(cell.shade), color: scaleInk(cell.shade) } : undefined}
    >
      {SERIES_METRIC_META[metric].format(cell.value)}
      {cell.rank != null && <span className="text-[10.5px] opacity-75">{` #${cell.rank}`}</span>}
    </td>
  )
}

function Body({ heatmap }) {
  const { seasons, teams, traded, anyResolved, rows } = heatmap
  if (!anyResolved) {
    return (
      <DegradedBlock kind="not-yet-accruing">
        No seasons in the last {seasons.length || 5} loaded league seasons
        {seasons.length > 0 && ` (${seasons[0]}–${seasons[seasons.length - 1]})`} for this player.
      </DegradedBlock>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table data-testid="env-heatmap" className="w-full min-w-[460px] border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th aria-label="Metric" />
            {seasons.map((season, i) => (
              <th key={season} className="font-dp-mono text-[11px] font-normal text-dp-muted text-center">
                <div data-testid={`env-season-${season}`}>{season}</div>
                {/* PROVISIONAL(no-data): team line reads — for a season with no resolved team · the player has no careerStats row with a team that season · a careerStats row with a team for that season */}
                {traded && <div data-testid={`env-team-${season}`}>{teams[i] ?? '—'}</div>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id} data-testid={`env-row-${row.id}`}>
              <th scope="row" className="font-normal text-left text-dp-text-2 pr-2 whitespace-nowrap">
                {/* position:fixed so the panel is not clipped by the sideways-scrolling wrapper. */}
                <DefinitionPopover term={GLOSSARY[row.id].label} gloss={GLOSSARY[row.id].definition} strategy="fixed">
                  <span>{GLOSSARY[row.id].label}</span>
                </DefinitionPopover>
              </th>
              {row.cells.map(cell => <HeatCell key={cell.season} metric={row.id} cell={cell} />)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function OverviewEnvironment({ careerStats, teamContextByYear, playerId, envAxisSeasons }) {
  const heatmap = useMemo(
    () => buildEnvironmentHeatmap({ careerStats, teamContextByYear, playerId, envAxisSeasons }),
    [careerStats, teamContextByYear, playerId, envAxisSeasons]
  )
  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-3">
        <span className="text-[13px] font-semibold text-dp-text">Environment</span>
        <span className="text-xs text-dp-muted">his team&apos;s offence each season · league rank of 32, brighter = better</span>
      </div>
      <Body heatmap={heatmap} />
    </>
  )
}
