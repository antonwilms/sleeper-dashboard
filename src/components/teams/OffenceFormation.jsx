import { PlayerHeadshot } from '../dp/SleeperImages'
import { injuryShort } from '../../utils/injuryStatus'
import { olLastName } from '../../utils/depthChartStats'

// The offence formation, shared by the team page and the pop-up (rendered only by
// teams/DepthChart.jsx). One DOM: CSS grid areas (.dc-formation, src/index.css) make it a stacked
// list by position below md and the field from md. View-only.

const OL_SLOTS = ['LT', 'LG', 'C', 'RG', 'RT']
const SLOT_AREAS = [['LWR', 'lwr'], ['SWR', 'swr'], ['RWR', 'rwr'], ['TE', 'te'], ['QB', 'qb'], ['RB', 'rb']]
const CODE = 'font-dp-mono text-[10px] tracking-[0.08em] uppercase text-dp-muted-2'

function NameButton({ id, onOpen, testId, className, children }) {
  return (
    <button type="button" data-testid={testId} onClick={() => onOpen?.(id)} className={`[text-align:inherit] hover:underline ${className}`}>
      {children}
    </button>
  )
}

function OwnerLine({ id, owner, myTeamName }) {
  const mine = myTeamName != null && owner === myTeamName
  return (
    <div data-testid={`dc-owner-${id}`} className={`text-[10.5px] ${mine ? 'text-dp-accent' : 'text-dp-muted'}`}>
      {mine ? 'Your team' : (owner ?? 'Free agent')}
    </div>
  )
}

// `children` (the backups) sit in the text column, so they stay under the starter in both layouts.
function Starter({ entry, fact, owner, ownersKnown, myTeamName, subject, onOpen, children }) {
  const short = injuryShort(entry.injuryStatus)
  const ranked = fact?.posRank != null && fact?.points != null
  const meta = [`Age ${fact?.age ?? '—'}`]
  if (fact?.position !== 'QB') {
    meta.push(fact?.snapPct != null ? `${Math.round(fact.snapPct * 100)}% snaps` : '— snaps')
  }
  meta.push(`Dyn ${fact?.dyn != null ? Math.round(fact.dyn) : '—'}`)
  return (
    <>
      <span
        data-subject={subject ? 'true' : undefined}
        className={`flex shrink-0 rounded-full ${subject ? 'ring-2 ring-dp-text' : ''}`}
      >
        <PlayerHeadshot playerId={entry.id} sizeClass="w-9 h-9 md:w-12 md:h-12" />
      </span>
      <div className="min-w-0">
        <div>
          <NameButton id={entry.id} onOpen={onOpen} testId={`dc-player-${entry.id}`} className="text-[13px] font-semibold text-dp-text">
            {entry.name}
          </NameButton>
          {short && (
            <span
              data-testid={`dc-injury-${entry.id}`}
              title={entry.injuryStatus + (entry.injuryBodyPart ? ' · ' + entry.injuryBodyPart : '')}
              className="font-dp-mono text-[10px] text-dp-down-text ml-1"
            >{short}</span>
          )}
        </div>
        <div data-testid={`dc-rank-${entry.id}`} className="font-dp-mono text-[11px] text-dp-text-2">
          {ranked ? `${fact.position}${fact.posRank} · ${fact.points.toFixed(1)} pts` : '—'}
        </div>
        <div data-testid={`dc-meta-${entry.id}`} className="text-[10.5px] text-dp-muted">{meta.join(' · ')}</div>
        {ownersKnown && <OwnerLine id={entry.id} owner={owner} myTeamName={myTeamName} />}
        {children}
      </div>
    </>
  )
}

function SlotBlock({ code, area, entries, facts, owners, ownersKnown, myTeamName, subjectId, onOpen }) {
  const starter = entries[0]
  return (
    <div
      data-testid={`dc-slot-${code}`}
      style={{ gridArea: area }}
      className="relative z-10 min-w-0 flex flex-row items-start gap-3 text-left md:flex-col md:items-center md:gap-1 md:text-center"
    >
      <span className={`${CODE} w-8 shrink-0 md:hidden`}>{code}</span>
      {!starter ? (
        <div>
          <div className={`${CODE} hidden md:block`}>{code}</div>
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
            <div className="flex flex-col gap-0.5 mt-1">
              {entries.slice(1).map((e, i) => (
                <div key={e.id} className="text-[11.5px] text-dp-muted">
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
  return (
    <div data-testid={`dc-slot-${slot}`} className="flex flex-col items-center gap-1 min-w-0 text-center">
      <span className="flex shrink-0 rounded-full md:mt-2">
        <PlayerHeadshot playerId={entry?.sleeperId ?? null} sizeClass="w-8 h-8" />
      </span>
      {!entry ? (
        <span className="text-[11.5px] text-dp-text">—</span>
      ) : entry.sleeperId ? (
        <NameButton id={entry.sleeperId} onOpen={onOpen} testId={`dc-ol-${entry.sleeperId}`} className="text-[11.5px] text-dp-text">
          {lastName}
        </NameButton>
      ) : (
        <span data-testid="dc-ol-unmapped" className="text-[11.5px] text-dp-text">{lastName}</span>
      )}
      <span className={CODE}>{slot}</span>
    </div>
  )
}

// `ol` = buildOlSlots' result, or null when `olStatus` (loading / not accruing / no baseline) applies.
export function OffenceFormation({
  chart, ol, olStatus, facts, owners, ownersKnown, myTeamName, subjectId, onOpen,
}) {
  return (
    <div className="bg-dp-card-quiet border border-dp-border rounded-[12px] p-4">
      <div data-testid="dc-formation" className="dc-formation relative">
        {/* Line of scrimmage, at the first row's headshot centres. */}
        <div aria-hidden="true" className="hidden md:block absolute left-0 right-0 top-6 border-t border-dashed border-dp-border-raised pointer-events-none" />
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
        <div style={{ gridArea: 'ol' }} className="relative z-10 min-w-0">
          {olStatus ?? (
            <div className="flex flex-wrap md:flex-nowrap justify-between gap-3 md:gap-1">
              {OL_SLOTS.map(s => <OlBlock key={s} slot={s} entry={ol?.slots[s]?.[0] ?? null} onOpen={onOpen} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
