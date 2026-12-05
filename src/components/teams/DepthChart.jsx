import { Fragment, useEffect, useMemo, useState } from 'react'
import { DegradedBlock } from '../dp/DegradedBlock'
import { DefinitionPopover } from '../dp/DefinitionPopover'
import { OffenceFormation } from './OffenceFormation'
import { UsageSplit } from './UsageSplit'
import {
  UNITS, FANTASY_SLOTS, buildDepthChart, buildOffChartSkill, buildOlIdIndex, buildOlSlots, buildOwnerIndex,
} from '../../utils/depthChart'
import {
  depthChartWindow, depthChartLines, depthChartWindowStats, buildStarterFacts,
} from '../../utils/depthChartStats'
import { injuryShort } from '../../utils/injuryStatus'
import { buildLineRanks, lineRankFor } from '../../utils/olineRank'
import { MICRO_CHIP, MICRO_LABEL } from '../dp/typeScale'

// Depth chart, shared by the team page (`/teams/:abbr?view=depth`) and the pop-up's Team tab. Two
// titled blocks: the usage list (teams/UsageSplit.jsx, shown under every unit) above the depth chart.
// `blockClassName` styles each block (the pop-up passes its card class). The window and the sources
// sit in the titles' popovers, not in a caption. The offence view is the formation
// (teams/OffenceFormation.jsx); defence and special teams keep fixed-width slot cards.
// Sleeper's slot code is the slot; OL comes from nflverse/oline
// (CR-35). On the cards the fantasy layer (owner, "Your team", injury chip, click → pop-up) is keyed
// on the SLOT code, never on position. Under the formation, skill players with no depth slot are
// listed by name. View-only: nothing here feeds projection/scoring.

const CARD = 'w-[150px] bg-dp-card border border-dp-border rounded-[10px] p-[10px]'
const ROW = 'flex flex-wrap justify-center gap-[10px]'
const TITLE = 'text-[13px] font-semibold text-dp-text mb-3.5'

function Backups({ entries }) {
  if (entries.length <= 1) return null
  return (
    <div className="mt-1 flex flex-col gap-0.5">
      {entries.slice(1).map((e, i) => (
        <div key={e.id} className="text-xs text-dp-muted">{i + 2}. {e.name}</div>
      ))}
    </div>
  )
}

function FantasyEntry({ entry, owner, myTeamName, onOpen, starter, rank }) {
  const mine = owner != null && owner === myTeamName
  const short = injuryShort(entry.injuryStatus)
  return (
    <div className={`${mine ? 'bg-dp-up/10 rounded' : ''} ${starter ? '' : 'mt-1'}`}>
      {!starter && <span className="text-xs text-dp-muted">{rank}. </span>}
      <button
        type="button"
        data-testid={`dc-player-${entry.id}`}
        onClick={() => onOpen?.(entry.id)}
        className={`text-left ${starter ? 'text-[13px] font-semibold text-dp-text' : 'text-xs text-dp-muted'} hover:underline`}
      >
        {entry.name}
      </button>
      {short && (
        <span
          data-testid={`dc-injury-${entry.id}`}
          title={entry.injuryStatus + (entry.injuryBodyPart ? ' · ' + entry.injuryBodyPart : '')}
          className="font-dp-mono text-xs text-dp-down-text ml-1"
        >{short}</span>
      )}
      {owner != null && (
        <div className={`text-xs ${mine ? 'text-dp-up-text' : 'text-dp-muted'}`}>{mine ? 'Your team' : owner}</div>
      )}
    </div>
  )
}

function SlotCard({ testId, label, entries, fantasy = false, owners, myTeamName, onOpen }) {
  const starter = entries[0]
  return (
    <div data-testid={testId} className={CARD}>
      <div className={`${MICRO_LABEL} text-dp-muted-2 mb-1`}>{label}</div>
      {!starter ? (
        <div className="text-[13px] font-semibold text-dp-text">—</div>
      ) : fantasy ? (
        entries.map((e, i) => (
          <FantasyEntry
            key={e.id}
            entry={e}
            owner={owners.get(e.id) ?? null}
            myTeamName={myTeamName}
            onOpen={onOpen}
            starter={i === 0}
            rank={i + 1}
          />
        ))
      ) : (
        <>
          <div className="text-[13px] font-semibold text-dp-text">{starter.name}</div>
          <Backups entries={entries} />
        </>
      )}
    </div>
  )
}

const UNIT_VIEWS = [
  { id: 'offense', label: 'Offense' }, { id: 'defense', label: 'Defense' }, { id: 'special', label: 'Special teams' },
]
const FORMATION_FANTASY_SLOTS = ['QB', 'RB', 'LWR', 'SWR', 'RWR', 'TE']

export function DepthChart({
  abbr, playersMap, rosterTeams, myTeamName = null, oline = null, onNeedOline, onOpenPlayerDetail, liveSeason = null,
  subjectId = null, careerStats = null, currentSeasonTotals = null, liveUsable = false, liveWeeklyRows = null,
  scoringSettings = null, gameLogsByYear = null, playerRows = null, blockClassName = '',
}) {
  useEffect(() => { onNeedOline?.() }, [onNeedOline])
  const [unit, setUnit] = useState('offense')

  const chart = useMemo(() => buildDepthChart({ playersMap, abbr }), [playersMap, abbr])
  const offChart = useMemo(() => buildOffChartSkill({ playersMap, abbr }), [playersMap, abbr])
  const olIndex = useMemo(() => buildOlIdIndex(playersMap), [playersMap])
  const owners = useMemo(() => buildOwnerIndex(rosterTeams), [rosterTeams])
  const olState = oline?.complete ? (oline.latestByTeam?.[abbr] ?? null) : null
  const ol = useMemo(() => buildOlSlots(olState, olIndex, playersMap), [olState, olIndex, playersMap])

  // One window per render — Market's default; every number on the formation and the split reads it.
  const window = useMemo(
    () => depthChartWindow({ careerStats, currentSeasonTotals, liveUsable }),
    [careerStats, currentSeasonTotals, liveUsable]
  )
  const lines = useMemo(
    () => depthChartLines({ window, careerStats, liveWeeklyRows, scoringSettings }),
    [window, careerStats, liveWeeklyRows, scoringSettings]
  )
  const windowStats = useMemo(
    () => depthChartWindowStats({ window, careerStats, currentSeasonTotals, playersMap, gameLogsByYear }),
    [window, careerStats, currentSeasonTotals, playersMap, gameLogsByYear]
  )
  const facts = useMemo(() => buildStarterFacts({
    ids: FORMATION_FANTASY_SLOTS.flatMap(code => (chart.slots[code] ?? []).map(e => e.id)),
    lines, windowStats, playersMap, playerRows,
  }), [chart, lines, windowStats, playersMap, playerRows])

  const lineRanks = useMemo(
    () => buildLineRanks({ window, careerStats, currentSeasonTotals }),
    [window, careerStats, currentSeasonTotals]
  )

  const empty = [chart.slots, chart.generic, chart.other].every(group => Object.values(group).every(l => l.length === 0))
    && chart.unplaced.length === 0
  const source = 'Sleeper depth order' + (olState ? ` · OL via nflverse, as of ${olState.date}` : '')
  const title = (
    <div data-testid="dc-depth-title" className={TITLE}>
      <DefinitionPopover term="Depth chart" scope={window?.label} gloss={source} strategy="fixed">Depth chart</DefinitionPopover>
    </div>
  )
  if (empty) {
    return (
      <section data-testid="dc-depth-block" className={blockClassName}>
        {title}
        <DegradedBlock kind="no-baseline">No depth chart for {abbr}.</DegradedBlock>
      </section>
    )
  }

  const slotCard = (code) => (
    <SlotCard
      key={code}
      testId={`dc-slot-${code}`}
      label={code}
      entries={chart.slots[code] ?? []}
      fantasy={FANTASY_SLOTS.has(code)}
      owners={owners}
      myTeamName={myTeamName}
      onOpen={onOpenPlayerDetail}
    />
  )
  const plainCard = (testId, label, entries) => (
    <SlotCard key={testId} testId={testId} label={label} entries={entries} owners={owners} myTeamName={myTeamName} />
  )
  const otherCard = (unit) => chart.other[unit]?.length
    ? plainCard(`dc-other-${unit}`, `${unit} · other`, chart.other[unit]) : null

  // OL: the formation shows linemen when a state is available, else one status block in their area.
  let olStatus = null
  if (oline == null) {
    olStatus = <p className="text-sm text-dp-muted italic">Loading offensive line…</p>
  } else if (oline.complete === false) {
    olStatus = (
      <DegradedBlock kind="not-yet-accruing">
        No offensive-line depth chart loaded for {liveSeason ?? 'this season'}.
      </DegradedBlock>
    )
  } else if (olState == null) {
    olStatus = (
      <DegradedBlock kind="no-baseline">
        No offensive-line depth chart for {abbr}.
      </DegradedBlock>
    )
  }

  const defenceRows = UNITS.filter(u => u.side === 'defence').map(u => {
    const cards = u.slots
      .filter(s => !(u.optional ?? []).includes(s) || (chart.slots[s]?.length ?? 0) > 0)
      .map(slotCard)
    if (chart.generic[u.generic]?.length) cards.push(plainCard(`dc-generic-${u.id}`, u.generic, chart.generic[u.generic]))
    const oc = otherCard(u.id)
    if (oc) cards.push(oc)
    return <div key={u.id} className={ROW}>{cards}</div>
  })

  const offenceOther = ['WR', 'TE', 'QB', 'RB'].map(otherCard).filter(Boolean)
  const olOther = ol.other.length ? [<OlOtherCard key="ol-other" entries={ol.other} />] : []
  const stOther = otherCard('ST')

  return (
    <div className="flex flex-col gap-6">
      {window && (
        <section data-testid="dc-usage-block" className={blockClassName}>
          <UsageSplit
            windowStats={windowStats}
            playersMap={playersMap}
            abbr={abbr}
            window={window}
            subjectId={subjectId}
            onOpen={onOpenPlayerDetail}
          />
        </section>
      )}

      <section data-testid="dc-depth-block" className={blockClassName}>
        {title}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1">
            {UNIT_VIEWS.map(v => (
              <button
                key={v.id}
                type="button"
                data-testid={`dc-unit-${v.id}`}
                aria-pressed={unit === v.id}
                onClick={() => setUnit(v.id)}
                className={`text-xs px-2.5 py-1 rounded-md border ${
                  unit === v.id ? 'bg-dp-up-bg border-dp-up-border text-dp-up-text' : 'border-dp-border text-dp-muted'
                }`}
              >{v.label}</button>
            ))}
          </div>

          {unit === 'offense' && (
            <>
              <OffenceFormation
                chart={chart}
                ol={olStatus ? null : ol}
                olStatus={olStatus}
                lineRank={lineRankFor(lineRanks, abbr)}
                facts={facts}
                owners={owners}
                ownersKnown={rosterTeams != null}
                myTeamName={myTeamName}
                subjectId={subjectId}
                onOpen={onOpenPlayerDetail}
              />
              {offChart.length > 0 && <OffChartLine entries={offChart} onOpen={onOpenPlayerDetail} />}
              {(offenceOther.length > 0 || olOther.length > 0) && <div className={ROW}>{offenceOther}{olOther}</div>}
            </>
          )}

          {unit === 'defense' && defenceRows}

          {unit === 'special' && (
            <div className={ROW}>
              {['K', 'P', 'LS'].map(slotCard)}
              {stOther}
            </div>
          )}

          {chart.unplaced.length > 0 && (
            <div className={ROW}>{plainCard('dc-unplaced', 'Unplaced', chart.unplaced)}</div>
          )}
        </div>
      </section>
    </div>
  )
}

function OffChartLine({ entries, onOpen }) {
  return (
    <p data-testid="dc-offchart" className="text-xs text-dp-muted">
      Injured:{' '}
      {entries.map((e, i) => {
        const short = injuryShort(e.injuryStatus)
        return (
          <Fragment key={e.id}>
            {i > 0 && ', '}
            <button
              type="button"
              data-testid={`dc-offchart-${e.id}`}
              onClick={() => onOpen?.(e.id)}
              className="text-dp-text-2 hover:underline"
            >
              {e.name}
            </button>
            <span className={`${MICRO_CHIP}`}> {e.position}</span>
            {short && (
              <span
                data-testid={`dc-offchart-injury-${e.id}`}
                title={e.injuryStatus + (e.injuryBodyPart ? ' · ' + e.injuryBodyPart : '')}
                className="font-dp-mono text-xs text-dp-down-text ml-1"
              >{short}</span>
            )}
          </Fragment>
        )
      })}
    </p>
  )
}

function OlOtherCard({ entries }) {
  return (
    <div data-testid="dc-other-OL" className={CARD}>
      <div className={`${MICRO_LABEL} text-dp-muted-2 mb-1`}>OL · other</div>
      {entries.map((e, i) => <div key={`${e.name}-${i}`} className="text-xs text-dp-muted">{e.name}</div>)}
    </div>
  )
}
