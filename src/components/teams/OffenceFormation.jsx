import { EspnHeadshot, PlayerHeadshot } from '../dp/SleeperImages'
import { DefinitionPopover } from '../dp/DefinitionPopover'
import { ordinal } from '../../utils/environment'
import { GLOSSARY } from '../../utils/metricGlossary'
import { injuryShort } from '../../utils/injuryStatus'
import { olLastName } from '../../utils/depthChartStats'
import { MICRO_LABEL, RANK_TEXT } from '../dp/typeScale'

// The offence formation, shared by the team page and the pop-up (rendered only by
// teams/DepthChart.jsx). One DOM: CSS grid areas (.dc-formation, src/index.css) make it a stacked
// list by position below 1180px (dpwide) and the field from there. Skill starters are cards, linemen
// small cards (a Sleeper photo when the lineman's id resolves, else his ESPN photo by `espnId`, else
// a placeholder). Under the linemen, the team's line rank (utils/olineRank.js). View-only.

const OL_SLOTS = ['LT', 'LG', 'C', 'RG', 'RT']
const SLOT_AREAS = [['LWR', 'lwr'], ['SWR', 'swr'], ['RWR', 'rwr'], ['TE', 'te'], ['QB', 'qb'], ['RB', 'rb']]
const CODE = `${MICRO_LABEL} text-dp-muted-2`

function NameButton({ id, onOpen, testId, title, className, children }) {
  return (
    <button type="button" data-testid={testId} title={title} onClick={() => onOpen?.(id)} className={`[text-align:inherit] hover:underline ${className}`}>
      {children}
    </button>
  )
}

function OwnerLine({ id, owner, myTeamName }) {
  const mine = myTeamName != null && owner === myTeamName
  return (
    <div data-testid={`dc-owner-${id}`} className={`text-xs ${mine ? 'text-dp-accent' : 'text-dp-muted'}`}>
      {mine ? 'Your team' : (owner ?? 'Free agent')}
    </div>
  )
}

// `children` (the backups) sit under the card, in the same column, in both layouts.
function Starter({ entry, fact, owner, ownersKnown, myTeamName, subject, onOpen, children }) {
  const short = injuryShort(entry.injuryStatus)
  const ranked = fact?.posRank != null && fact?.points != null
  const meta = [`Age ${fact?.age ?? '—'}`]
  if (fact?.position !== 'QB') {
    meta.push(fact?.snapPct != null ? `${Math.round(fact.snapPct * 100)}% snaps` : '— snaps')
  }
  meta.push(`Dyn ${fact?.dyn != null ? Math.round(fact.dyn) : '—'}`)
  return (
    <div className="flex-1 min-w-0 dpwide:flex-none dpwide:w-full">
      <div
        data-testid={`dc-card-${entry.id}`}
        data-subject={subject ? 'true' : undefined}
        className={`w-full rounded-[10px] border bg-dp-card px-2.5 py-2 text-left ${subject ? 'ring-2 ring-dp-text border-dp-border-raised' : 'border-dp-border'}`}
      >
        <div className="flex items-center gap-2">
          <PlayerHeadshot playerId={entry.id} sizeClass="w-9 h-9" shapeClass="rounded-[8px]" />
          <div className="min-w-0">
            <NameButton id={entry.id} onOpen={onOpen} testId={`dc-player-${entry.id}`} title={entry.name} className="max-w-full align-top text-[13px] font-semibold text-dp-text">
              <span className="block overflow-hidden text-ellipsis">{entry.name}</span>
            </NameButton>
            {short && (
              <span
                data-testid={`dc-injury-${entry.id}`}
                title={entry.injuryStatus + (entry.injuryBodyPart ? ' · ' + entry.injuryBodyPart : '')}
                className="font-dp-mono text-xs text-dp-down-text ml-1"
              >{short}</span>
            )}
          </div>
        </div>
        <div data-testid={`dc-rank-${entry.id}`} className={`font-dp-mono ${RANK_TEXT} text-dp-text-2 mt-1`}>
          {ranked ? `${fact.position}${fact.posRank} · ${fact.points.toFixed(1)} pts` : '—'}
        </div>
        <div data-testid={`dc-meta-${entry.id}`} className="text-xs text-dp-muted">{meta.join(' · ')}</div>
        {ownersKnown && <OwnerLine id={entry.id} owner={owner} myTeamName={myTeamName} />}
      </div>
      {children}
    </div>
  )
}

function SlotBlock({ code, area, entries, facts, owners, ownersKnown, myTeamName, subjectId, onOpen }) {
  const starter = entries[0]
  return (
    <div
      data-testid={`dc-slot-${code}`}
      style={{ gridArea: area }}
      className="relative z-10 min-w-0 flex flex-row items-start gap-3 text-left dpwide:flex-col dpwide:items-center dpwide:gap-1 dpwide:text-center dpwide:w-full dpwide:max-w-[160px] dpwide:justify-self-center"
    >
      <span className={`${CODE} w-8 shrink-0 dpwide:hidden`}>{code}</span>
      {!starter ? (
        <div>
          <div className={`${CODE} hidden dpwide:block`}>{code}</div>
          <div className="text-[13px] font-semibold text-dp-text">—</div>
        </div>
      ) : (
        <Starter
          entry={starter}
          fact={facts.get(starter.id)}
          owner={owners.get(starter.id) ?? null}
          ownersKnown={ownersKnown}
          myTeamName={myTeamName}
          subject={subjectId != null && starter.id === subjectId}
          onOpen={onOpen}
        >
          {entries.length > 1 && (
            <div className="flex flex-col gap-0.5 mt-1 pl-1 text-left">
              {entries.slice(1).map((e, i) => (
                <div key={e.id} className="text-xs text-dp-muted">
                  {i + 2}{' '}
                  <NameButton id={e.id} onOpen={onOpen} testId={`dc-player-${e.id}`} className="text-dp-muted">{e.name}</NameButton>
                  {ownersKnown && myTeamName != null && owners.get(e.id) === myTeamName && (
                    <span className="text-dp-accent"> Your team</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Starter>
      )}
    </div>
  )
}

// The formation shows the rank-1 lineman per slot only.
function OlBlock({ slot, entry, onOpen }) {
  const lastName = entry ? olLastName(entry.name) : null
  const unmapped = entry != null && !entry.sleeperId
  const photoTitle = !unmapped
    ? undefined
    : entry.espnId
      ? 'Photo from ESPN. No Sleeper match, so the name opens no profile'
      : "No photo: this lineman's id has no Sleeper match"
  return (
    <div data-testid={`dc-slot-${slot}`} className="w-[72px] flex flex-col items-center gap-1 rounded-[8px] border border-dp-border bg-dp-card px-1 pt-1.5 pb-1 text-center">
      <span className="flex shrink-0" title={photoTitle}>
        {entry?.sleeperId
          ? <PlayerHeadshot playerId={entry.sleeperId} sizeClass="w-8 h-8" shapeClass="rounded-[6px]" />
          : <EspnHeadshot espnId={entry?.espnId ?? null} sizeClass="w-8 h-8" shapeClass="rounded-[6px]" />}
      </span>
      {!entry ? (
        <span className="text-xs text-dp-text">—</span>
      ) : entry.sleeperId ? (
        <NameButton id={entry.sleeperId} onOpen={onOpen} testId={`dc-ol-${entry.sleeperId}`} title={entry.name} className="text-xs text-dp-text truncate max-w-full">
          {lastName}
        </NameButton>
      ) : (
        <span data-testid="dc-ol-unmapped" title={entry.name} className="text-xs text-dp-text truncate max-w-full">{lastName}</span>
      )}
      <span className={CODE}>{slot}</span>
    </div>
  )
}

// One half of the team line rank: label (popover), then `<ordinal>` (`of <N>` on hover) and the value, or `—` with why.
function LineRankItem({ testId, glossaryId, entry, of, detail, floorText }) {
  const { label, short, definition } = GLOSSARY[glossaryId]
  return (
    <span>
      <DefinitionPopover term={label} gloss={definition} strategy="fixed">{short}</DefinitionPopover>{' '}
      {entry.reason == null ? (
        <>
          <span data-testid={testId} title={`${ordinal(entry.rank)} of ${of}`} className={`font-dp-mono ${RANK_TEXT} text-dp-text`}>{ordinal(entry.rank)}</span>
          {` · ${detail(entry.value)}`}
        </>
      ) : (
        <>
          <span data-testid={testId}>—</span>
          {` (${entry.reason === 'volume' ? floorText : 'no team totals'})`}
        </>
      )}
    </span>
  )
}

// `ol` = buildOlSlots' result, or null when `olStatus` (loading / not accruing / no baseline) applies.
export function OffenceFormation({
  chart, ol, olStatus, lineRank, facts, owners, ownersKnown, myTeamName, subjectId, onOpen,
}) {
  return (
    <div className="bg-dp-card-quiet border border-dp-border rounded-[12px] p-4">
      <div data-testid="dc-formation" className="dc-formation relative dpwide:overflow-x-auto dpwide:-m-0.5 dpwide:p-0.5">
        {/* The 2px padding (cancelled by the margin) keeps the subject's ring inside the scroll box.
            Line of scrimmage, through the linemen's photos: 22px below the cards' top, plus that padding. */}
        <div aria-hidden="true" className="hidden dpwide:block absolute left-0 right-0 top-[24px] border-t border-dashed border-dp-border-raised pointer-events-none" />
        {SLOT_AREAS.map(([code, area]) => (
          <SlotBlock
            key={code}
            code={code}
            area={area}
            entries={chart.slots[code] ?? []}
            facts={facts}
            owners={owners}
            ownersKnown={ownersKnown}
            myTeamName={myTeamName}
            subjectId={subjectId}
            onOpen={onOpen}
          />
        ))}
        <div style={{ gridArea: 'ol' }} className="relative z-10 min-w-0 dpwide:max-w-[384px]">
          {olStatus ?? (
            <div className="flex flex-wrap justify-center gap-1.5 dpwide:flex-nowrap">
              {OL_SLOTS.map(s => <OlBlock key={s} slot={s} entry={ol?.slots[s]?.[0] ?? null} onOpen={onOpen} />)}
            </div>
          )}
          {/* PROVISIONAL(heuristic): team sack rate and yards before contact stand in for line grades · no per-lineman grading source · a blocking grade per lineman */}
          {lineRank && (
            <div data-testid="dc-ol-rank" className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-dp-muted">
              <LineRankItem testId="dc-ol-rank-pass" glossaryId="olPassPro" entry={lineRank.passPro} of={lineRank.of.passPro} detail={v => `${(v * 100).toFixed(1)}% sacked`} floorText="under 100 dropbacks" />
              <LineRankItem testId="dc-ol-rank-run" glossaryId="olRunBlock" entry={lineRank.runBlock} of={lineRank.of.runBlock} detail={v => `${v.toFixed(2)} yds before contact`} floorText="under 75 carries" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
