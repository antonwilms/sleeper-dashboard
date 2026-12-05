import { useMemo } from 'react'
import { DefinitionPopover } from './DefinitionPopover'
import { DegradedBlock } from './DegradedBlock'
import { TeamLogo } from './SleeperImages'
import { MICRO_LABEL, RANK_TEXT } from './typeScale'
import { TIER_TEXT } from './tierScale'
import { finishBand } from '../../utils/overviewPerformance'
import { GLOSSARY } from '../../utils/metricGlossary'
import { ordinal } from '../../utils/environment'
import { resolvePlayerTeam } from '../../utils/playerTeam'
import { denormalizeTeamForSchedule } from '../../utils/nflStats'
import {
  pickSnapshotSeason, buildTeamSnapshot, SNAPSHOT_FORMAT, VOLUME_NOTE, NEUTRAL_RANK,
} from '../../utils/teamSnapshot'

// The pop-up Team tab's Environment card: a "this team, this season" snapshot. One season — the live
// one when its teamcontext load is complete, else the newest completed season (pickSnapshotSeason) —
// as grouped stat tiles, each a value and a league rank. Values and ranks come from the same helpers
// as the Overview heatmap (teamSnapshot.js). The season trend lives on the Overview, not here.
const COLUMNS = [['passing', 'rushing', 'redZone'], ['offense', 'gameScript']]

function Tile({ tile }) {
  const { id, value, rank, n, median } = tile
  const label = GLOSSARY[id].label
  const note = VOLUME_NOTE[id]
  const tip = rank == null ? undefined
    : `${ordinal(rank)} of ${n} · league median ${SNAPSHOT_FORMAT[id](median)}${note ? ` · ${note}` : ''}`
  return (
    <div data-testid={`env-tile-${id}`} className="rounded-[10px] border border-dp-border-raised bg-dp-chip px-3 py-2 min-w-0">
      <div className="text-xs text-dp-text-2 leading-snug [&_button]:text-left">
        <DefinitionPopover term={label} gloss={GLOSSARY[id].definition} strategy="fixed">{label}</DefinitionPopover>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span data-testid={`env-value-${id}`} className="font-dp-mono text-[17px] font-semibold text-dp-text leading-none">
          {value != null ? SNAPSHOT_FORMAT[id](value) : '—'}
        </span>
        {rank != null && (
          <span
            data-testid={`env-rank-${id}`}
            title={tip}
            className={`font-dp-mono ${RANK_TEXT} font-semibold ${NEUTRAL_RANK.has(id) ? 'text-dp-text-2' : TIER_TEXT[finishBand(rank)]}`}
          >
            {ordinal(rank)}
          </span>
        )}
      </div>
    </div>
  )
}

export function EnvironmentSection({
  careerStats, teamContextByYear, playerId, envAxisSeasons, phaseLiveSeason, phaseLiveSeasonComplete, currentTeam,
}) {
  const pick = useMemo(
    () => pickSnapshotSeason({ careerStats, teamContextByYear, playerId, envAxisSeasons, currentTeam }),
    [careerStats, teamContextByYear, playerId, envAxisSeasons, currentTeam]
  )
  const snapshot = useMemo(
    () => (pick ? buildTeamSnapshot({ loaded: teamContextByYear[pick.season], team: pick.team }) : null),
    [pick, teamContextByYear]
  )

  const code = pick ? denormalizeTeamForSchedule(pick.team) : null
  const seasonLabel = pick && (pick.live && pick.season === phaseLiveSeason && !phaseLiveSeasonComplete
    ? `${pick.season} so far` : String(pick.season))

  const title = (
    <div data-testid="env-title" className="text-[13px] font-semibold text-dp-text mb-3.5 flex flex-wrap items-center gap-x-2 gap-y-1">
      <DefinitionPopover
        term="Environment"
        scope="Display only"
        gloss="Never feeds projection or dynasty score — league context, regular season only, components recomputed per season."
        strategy="fixed"
      >Environment</DefinitionPopover>
      {pick && (
        <span data-testid="env-header" className="inline-flex items-center gap-1.5 font-normal text-dp-text-2">
          <TeamLogo team={code} size={16} />{code} · {seasonLabel}
        </span>
      )}
    </div>
  )

  if (!pick) {
    const hasAnySeason = envAxisSeasons.some(season => resolvePlayerTeam({ careerStats }, playerId, season) != null)
    return (
      <div>
        {title}
        <DegradedBlock kind="not-yet-accruing">
          {hasAnySeason ? 'No complete team data loaded for his seasons.' : (
            <>
              No seasons in the last {envAxisSeasons.length || 5} loaded league seasons
              {envAxisSeasons.length > 0 && ` (${envAxisSeasons[0]}–${envAxisSeasons[envAxisSeasons.length - 1]})`} for this player.
            </>
          )}
        </DegradedBlock>
      </div>
    )
  }

  const byId = Object.fromEntries(snapshot.groups.map(g => [g.id, g]))
  return (
    <div>
      {title}
      <div data-testid="env-groups" className="grid gap-x-6 gap-y-4 md:grid-cols-2">
        {COLUMNS.map(ids => (
          <div key={ids.join()} className="flex flex-col gap-4">
            {ids.map(id => (
              <section key={id} data-testid={`env-group-${id}`}>
                <div className={`${MICRO_LABEL} text-dp-muted mb-1.5`}>{byId[id].label}</div>
                <div className="grid grid-cols-2 gap-2">
                  {byId[id].tiles.map(t => <Tile key={t.id} tile={t} />)}
                </div>
              </section>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
