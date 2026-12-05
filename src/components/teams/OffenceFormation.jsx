import { useState } from 'react'
import { EspnHeadshot, PlayerHeadshot } from '../dp/SleeperImages'
import { DefinitionPopover } from '../dp/DefinitionPopover'
import { ordinal } from '../../utils/environment'
import { GLOSSARY } from '../../utils/metricGlossary'
import { injuryShort } from '../../utils/injuryStatus'
import { olLastName } from '../../utils/depthChartStats'
import { finishBand } from '../../utils/overviewPerformance'
import { TIER_TEXT } from '../dp/tierScale'
import { MICRO_CHIP, MICRO_LABEL, RANK_TEXT } from '../dp/typeScale'

// The offence formation, shared by the team page and the pop-up (rendered only by
// teams/DepthChart.jsx). One DOM: CSS grid areas (.dc-formation, src/index.css) make it a stacked
// list by position below 1180px (dpwide) and the field from there. Skill starters and backups are tiles
// of one width (a backup has no stats row), three deep per slot with a "+n more" expander that starts
// open when the pop-up's subject is hidden behind it. Linemen are small cards (a Sleeper photo when the
// lineman's id resolves, else his ESPN photo by `espnId`, else a placeholder). Under the linemen, the
// team's line rank (utils/olineRank.js). Under the field, an Injured row of dimmed tiles for skill
// players with no depth slot. View-only.

const OL_SLOTS = ['LT', 'LG', 'C', 'RG', 'RT']
const SLOT_AREAS = [['LWR', 'lwr'], ['SWR', 'swr'], ['RWR', 'rwr'], ['TE', 'te'], ['QB', 'qb'], ['RB', 'rb']]
const CODE = `${MICRO_LABEL} text-dp-muted-2`
const TILE = 'rounded-[10px] border bg-dp-chip text-left'
const tileClass = (subject) => `${TILE} border-dp-border-raised${subject ? ' ring-2 ring-dp-text' : ''}`
// Anton-approved 2026-12-05: starter + two backups visible.
const VISIBLE_BACKUPS = 2

function NameButton({ id, onOpen, testId, title, className, children }) {
  return (
    <button type="button" data-testid={testId} title={title} onClick={() => onOpen?.(id)} className={`[text-align:inherit] hover:underline ${className}`}>
      {children}
    </button>
  )
}

function OwnerLine({ id, owner, myTeamName }) {
  const mine = myTeamName != null && owner === myTeamName
  const text = mine ? 'Your team' : (owner ?? 'Free agent')
  return (
    <div data-testid={`dc-owner-${id}`} title={text} className={`text-xs border-t border-dp-border-raised mt-1.5 pt-1 truncate ${mine ? 'text-dp-accent' : 'text-dp-text-4'}`}>
      {text}
    </div>
  )
}

function InjuryCode({ testId, entry }) {
  const short = injuryShort(entry.injuryStatus)
  if (!short) return null
  return (
    <span
      data-testid={testId}
      title={entry.injuryStatus + (entry.injuryBodyPart ? ' · ' + entry.injuryBodyPart : '')}
      className="font-dp-mono text-xs text-dp-down-text ml-1"
    >{short}</span>
  )
}

function RankChip({ id, fact }) {
  if (fact?.posRank == null || fact?.position == null) return null
  return (
    <span data-testid={`dc-rank-${id}`} className={`font-dp-mono ${RANK_TEXT} font-semibold leading-none rounded-[4px] border border-current px-1 py-0.5 ${TIER_TEXT[finishBand(fact.posRank)]}`}>
      {fact.position}{fact.posRank}
    </span>
  )
}

function Points({ id, value, size }) {
  return (
    <span data-testid={`dc-points-${id}`} className={`font-dp-mono font-semibold text-dp-text leading-none ${size === 'lg' ? 'text-[17px]' : RANK_TEXT}`}>
      {value == null ? '—' : (
        <>
          {value.toFixed(1)}<span className="text-xs font-normal text-dp-text-4"> pts</span>
        </>
      )}
    </span>
  )
}

function Stat({ testId, label, value }) {
  return (
    <div data-testid={testId}>
      <div className={`${MICRO_LABEL} text-dp-muted`}>{label}</div>
      <div className="font-dp-mono text-xs text-dp-text-2">{value}</div>
    </div>
  )
}

// `children` (the backups) sit under the card, in the same column, in both layouts.
function Starter({ entry, fact, owner, ownersKnown, myTeamName, subject, onOpen, children }) {
  const qb = fact?.position === 'QB'
  return (
    <div className="flex-1 min-w-0 dpwide:flex-none dpwide:w-full">
      <div
        data-testid={`dc-card-${entry.id}`}
        data-subject={subject ? 'true' : undefined}
        className={`${tileClass(subject)} w-full px-2 py-1.5`}
      >
        <div className="flex items-center gap-2">
          <PlayerHeadshot playerId={entry.id} sizeClass="w-10 h-10" shapeClass="rounded-[8px]" />
          <div className="min-w-0 flex flex-col gap-1">
            <div>
              <NameButton id={entry.id} onOpen={onOpen} testId={`dc-player-${entry.id}`} title={entry.name} className="max-w-full align-top text-[14px] font-bold text-dp-text">
                <span className="block overflow-hidden text-ellipsis">{entry.name}</span>
              </NameButton>
              <InjuryCode testId={`dc-injury-${entry.id}`} entry={entry} />
            </div>
          </div>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <RankChip id={entry.id} fact={fact} />
          <Points id={entry.id} value={fact?.points ?? null} size="lg" />
        </div>
        <div data-testid={`dc-meta-${entry.id}`} className="mt-1.5 flex justify-between gap-2">
          <Stat testId={`dc-age-${entry.id}`} label="Age" value={fact?.age ?? '—'} />
          {!qb && <Stat testId={`dc-snaps-${entry.id}`} label="Snaps" value={fact?.snapPct != null ? `${Math.round(fact.snapPct * 100)}%` : '—'} />}
          <Stat testId={`dc-dyn-${entry.id}`} label="Dyn" value={fact?.dyn != null ? Math.round(fact.dyn) : '—'} />
        </div>
        {ownersKnown && <OwnerLine id={entry.id} owner={owner} myTeamName={myTeamName} />}
      </div>
      {children}
    </div>
  )
}

function BackupTile({ entry, depth, fact, owner, ownersKnown, myTeamName, subject, onOpen }) {
  return (
    <div data-testid={`dc-backup-${entry.id}`} data-subject={subject ? 'true' : undefined} className={`${tileClass(subject)} w-full px-2 py-1.5`}>
      <div className="flex items-center gap-2">
        <PlayerHeadshot playerId={entry.id} sizeClass="w-10 h-10" shapeClass="rounded-[8px]" />
        <div className="min-w-0 flex flex-col gap-1">
          <div>
            <NameButton id={entry.id} onOpen={onOpen} testId={`dc-player-${entry.id}`} title={entry.name} className="max-w-full align-top text-[13px] font-semibold text-dp-text-2">
              <span className="block overflow-hidden text-ellipsis">{entry.name}</span>
            </NameButton>
            <InjuryCode testId={`dc-injury-${entry.id}`} entry={entry} />
          </div>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span data-testid={`dc-depth-${entry.id}`} className="font-dp-mono text-xs text-dp-muted">#{depth}</span>
        <RankChip id={entry.id} fact={fact} />
        <Points id={entry.id} value={fact?.points ?? null} size="sm" />
      </div>
      {ownersKnown && <OwnerLine id={entry.id} owner={owner} myTeamName={myTeamName} />}
    </div>
  )
}

function SlotBlock({ code, area, entries, facts, owners, ownersKnown, myTeamName, subjectId, onOpen }) {
  const starter = entries[0]
  // Collapsed on mount, unless the pop-up's subject is one of the hidden entries.
  const [expanded, setExpanded] = useState(() => subjectId != null && entries.slice(1 + VISIBLE_BACKUPS).some(e => e.id === subjectId))
  const hidden = entries.length - 1 - VISIBLE_BACKUPS
  return (
    <div
      data-testid={`dc-slot-${code}`}
      style={{ gridArea: area }}
      className="relative z-10 min-w-0 flex flex-row items-start gap-2 text-left dpwide:flex-col dpwide:items-center dpwide:gap-1 dpwide:text-center dpwide:w-full dpwide:max-w-[160px] dpwide:justify-self-center"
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
            <div className="flex flex-col gap-1 mt-1">
              {entries.slice(1, expanded ? undefined : 1 + VISIBLE_BACKUPS).map((e, i) => (
                <BackupTile
                  key={e.id}
                  entry={e}
                  depth={i + 2}
                  fact={facts.get(e.id)}
                  owner={owners.get(e.id) ?? null}
                  ownersKnown={ownersKnown}
                  myTeamName={myTeamName}
                  subject={subjectId != null && e.id === subjectId}
                  onOpen={onOpen}
                />
              ))}
              {hidden > 0 && (
                <button
                  type="button"
                  data-testid={`dc-more-${code}`}
                  aria-expanded={expanded}
                  onClick={() => setExpanded(v => !v)}
                  className="text-xs text-dp-text-4 hover:underline self-start"
                >{expanded ? 'Show fewer' : `+${hidden} more`}</button>
              )}
            </div>
          )}
        </Starter>
      )}
    </div>
  )
}

function InjuredRow({ entries, facts, owners, ownersKnown, myTeamName, subjectId, onOpen }) {
  return (
    <div data-testid="dc-offchart" className="mt-3 pt-3 border-t border-dp-border">
      <div className={`${MICRO_LABEL} text-dp-muted mb-1.5`}>Injured</div>
      <div className="flex flex-wrap gap-2">
        {entries.map(entry => {
          const fact = facts.get(entry.id)
          const subject = subjectId != null && entry.id === subjectId
          return (
            <div key={entry.id} data-testid={`dc-injured-${entry.id}`} data-subject={subject ? 'true' : undefined} className={`${tileClass(subject)} w-[160px] px-2 py-1.5`}>
              <div className="flex items-baseline gap-1">
                <span className={`${MICRO_CHIP} text-dp-text-4`}>{entry.position}</span>
                <InjuryCode testId={`dc-offchart-injury-${entry.id}`} entry={entry} />
              </div>
              <div data-testid={`dc-injured-body-${entry.id}`} className="opacity-60">
                <div className="flex items-center gap-2">
                  <PlayerHeadshot playerId={entry.id} sizeClass="w-10 h-10" shapeClass="rounded-[8px]" />
                  <div className="min-w-0 flex flex-col gap-1">
                    <div>
                      <NameButton id={entry.id} onOpen={onOpen} testId={`dc-offchart-${entry.id}`} title={entry.name} className="max-w-full align-top text-[13px] font-semibold text-dp-text-2">
                        <span className="block overflow-hidden text-ellipsis">{entry.name}</span>
                      </NameButton>
                    </div>
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <RankChip id={entry.id} fact={fact} />
                  <Points id={entry.id} value={fact?.points ?? null} size="sm" />
                </div>
                {ownersKnown && <OwnerLine id={entry.id} owner={owners.get(entry.id) ?? null} myTeamName={myTeamName} />}
              </div>
            </div>
          )
        })}
      </div>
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
    <div data-testid={`dc-slot-${slot}`} className="w-[72px] flex flex-col items-center gap-1 rounded-[8px] border border-dp-border-raised bg-dp-chip px-1 pt-1.5 pb-1 text-center">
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
  chart, ol, olStatus, lineRank, facts, owners, ownersKnown, myTeamName, subjectId, onOpen, injured = [],
}) {
  return (
    <div className="bg-dp-card-quiet border border-dp-border rounded-[12px] p-3">
      <div data-testid="dc-formation" className="dc-formation relative dpwide:overflow-x-auto dpwide:-m-0.5 dpwide:p-0.5">
        {/* The 2px padding (cancelled by the margin) keeps the subject's ring inside the scroll box.
            Line of scrimmage at photo height (22px below the cards' top, plus that padding), running behind the
            OL block: its row is filled with the formation ground, so the line never shows between the linemen. */}
        <div data-testid="dc-scrimmage" aria-hidden="true" className="hidden dpwide:block absolute left-0 right-0 top-[24px] border-t border-dashed border-dp-border-raised pointer-events-none" />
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
            <div data-testid="dc-ol-row" className="flex flex-wrap justify-center gap-1.5 dpwide:flex-nowrap dpwide:bg-dp-card-quiet">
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
      {injured.length > 0 && (
        <InjuredRow
          entries={injured}
          facts={facts}
          owners={owners}
          ownersKnown={ownersKnown}
          myTeamName={myTeamName}
          subjectId={subjectId}
          onOpen={onOpen}
        />
      )}
    </div>
  )
}
