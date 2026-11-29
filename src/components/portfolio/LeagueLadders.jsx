// Portfolio Slice C — "Where you rank, out of twelve". Renders `buildPositionLadders` output
// (Slice A, src/utils/lineup.js) as a per-position distribution strip: every team's value as a dot on a
// points axis shared by the row's two columns (`utils/ladderDistribution.js`), your dot and rank toned
// by `rankTone`/`rungFill`. Ranks come from the ladder props, never from dot order; `null` values draw
// no dot and are counted in a `n without data` note. View-layer only; no lineup recomputation here.
// This block defines its own rank-tone/dot-fill helpers rather than reusing Portfolio.jsx's
// `rankClass` (C5) — the design's neutral colour for this block differs from the tiles', and sharing
// one helper would silently restyle the tiles.
//
// In season (`inSeason`) the first column reads the `live*` fields buildPositionLadders adds when every
// lineup carries a `live` side (the live season's PPG so far: `liveRank`, dots from `liveAll`) and MOVE
// is `liveMove`; out of season it reads `last*` (`lastAll`) / `move` as before
// (myteam-m1-live-season.md §3.4).
//
// Each row stacks its two strips on the shared axis (so the same team's two dots line up vertically),
// label and MOVE beside them from `sm` up, above them on phones.

import { useState } from 'react'
import { ladderDomain, layoutDots, densityPath } from '../../utils/ladderDistribution'

const COUNT_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty',
]
const countWord = n => (n >= 0 && n <= 20 ? COUNT_WORDS[n] : String(n))

function ordinal(n) {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

const third = n => Math.ceil(n / 3)
// Design's rankC, generalised off 12 teams (C2). Used for the rank NUMBER.
const rankTone = (r, n) =>
  r == null ? 'text-dp-muted'
    : r <= third(n) ? 'text-dp-up-text'
    : r > n - third(n) ? 'text-dp-down-text'
    : 'text-dp-text'
// Your dot's FILL — one step stronger than the number, per the design.
const rungFill = (r, n) =>
  r <= third(n) ? 'bg-dp-up' : r > n - third(n) ? 'bg-dp-down' : 'bg-dp-text-strong'

const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 sm:grid-cols-[96px_minmax(0,1fr)_96px] sm:gap-x-[22px]'

function DistStrip({ tag, rank, teamCount, entries, domain, myRosterId, cellTestId }) {
  const [hover, setHover] = useState(null)
  const density = densityPath(entries.map(e => e.value), domain)
  const nullCount = entries.filter(e => e.value == null).length
  return (
    <div className="flex items-center gap-2 sm:gap-3" data-testid={cellTestId}>
      <span
        data-testid="ladder-tag"
        className="font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted-2 w-[44px] sm:w-[52px] shrink-0"
      >
        {tag}
      </span>
      <span
        data-testid="ladder-rank"
        className={`font-dp-mono text-base sm:text-lg font-semibold w-[34px] sm:w-[44px] shrink-0 ${rankTone(rank, teamCount)}`}
      >
        {rank == null ? '—' : ordinal(rank)}
      </span>
      <div className="flex-1 min-w-0">
        <div data-testid="ladder-strip" className="relative h-[30px]">
          <span className="absolute inset-x-0 bottom-0 h-px bg-dp-border-row" />
          <div className="absolute inset-y-0 inset-x-[5px]">
            {density != null && (
              <svg
                data-testid="ladder-density"
                viewBox="0 0 100 24"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-6 w-full"
              >
                <path d={density} className="fill-dp-border stroke-dp-border-raised" vectorEffect="non-scaling-stroke" strokeWidth="1" />
              </svg>
            )}
            {layoutDots(entries, domain).map(d => {
              const isMine = myRosterId != null && d.rosterId === myRosterId
              return (
                <span
                  key={d.rosterId}
                  style={{ left: `${d.x * 100}%`, bottom: `${1 + d.lane * 9}px` }}
                  role="img"
                  aria-label={`${d.teamName ?? '—'} · ${d.value.toFixed(1)}`}
                  data-roster-id={d.rosterId}
                  data-testid={isMine ? 'ladder-dot-mine' : 'ladder-dot'}
                  className={isMine
                    ? `absolute -translate-x-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-dp-card z-10 ${rank == null ? 'bg-dp-text-strong' : rungFill(rank, teamCount)}`
                    : 'absolute -translate-x-1/2 w-2 h-2 rounded-full bg-dp-muted-2'}
                  onMouseEnter={() => setHover(d)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => setHover(h => (h?.rosterId === d.rosterId ? null : d))}
                />
              )
            })}
            {hover && (
              <span
                data-testid="ladder-tip"
                role="tooltip"
                className="absolute bottom-full mb-1 whitespace-nowrap pointer-events-none z-20 rounded border border-dp-border-raised bg-dp-card-quiet px-1.5 py-0.5 font-dp-mono text-[10.5px] text-dp-text"
                style={{ left: `${hover.x * 100}%`, transform: `translateX(-${hover.x * 100}%)` }}
              >
                {`${hover.teamName ?? '—'} · ${hover.value.toFixed(1)}`}
              </span>
            )}
          </div>
        </div>
        <div className="flex justify-between font-dp-mono text-[9.5px] text-dp-muted-2 h-3 mt-0.5">
          <span data-testid="ladder-axis-lo">{domain?.lo}</span>
          {nullCount > 0 ? <span data-testid="ladder-nodata">{nullCount} without data</span> : <span />}
          <span data-testid="ladder-axis-hi">{domain?.hi}</span>
        </div>
      </div>
    </div>
  )
}

function MoveCell({ move }) {
  let text = '—'
  let cls = 'text-dp-muted'
  if (move != null) {
    if (move < 0) { text = `up ${-move}`; cls = 'text-dp-up-text' }
    else if (move > 0) { text = `down ${move}`; cls = 'text-dp-down-text' }
    else { text = 'no change'; cls = 'text-dp-text-5' }
  }
  return <span data-testid="ladder-move" className={`font-dp-mono text-xs font-semibold ${cls}`}>{text}</span>
}

export function LeagueLadders({
  ladders = [], teamCount = 0, dataSeason = null, projSeason = null,
  inSeason = false, liveSeason = null, rosReady = false, myRosterId = null,
}) {
  return (
    <div data-testid="league-ladders" className="bg-dp-card border border-dp-border rounded-[12px] px-[18px] pt-3.5 pb-3.5">
      <div className="flex flex-wrap items-baseline gap-2.5">
        <span className="text-[13px] font-semibold text-dp-text-strong">
          {teamCount === 0 ? 'Where you rank' : `Where you rank, out of ${countWord(teamCount)}`}
        </span>
        <span className="text-[11.5px] text-dp-muted">by points from the starters at each position</span>
      </div>

      {ladders.length === 0 ? (
        <p className="text-sm text-dp-muted py-6">No league lineups — league rosters or slots not loaded.</p>
      ) : (
        <>
          <div className={`${ROW_GRID} font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted-2 mt-3`}>
            <span className="hidden sm:block"></span>
            <span className="col-span-2 sm:col-span-1">
              <span>{inSeason ? `${liveSeason ?? '—'} · SO FAR` : `${dataSeason ?? '—'} · SCORED`}</span>
              <span aria-hidden="true"> / </span>
              <span>{inSeason && rosReady ? 'ROS' : `${projSeason ?? '—'} · PROJECTED`}</span>
            </span>
            <span className="hidden sm:block">MOVE</span>
          </div>

          {ladders.map(l => {
            const col1 = inSeason ? (l.liveAll ?? []) : (l.lastAll ?? [])
            const rank1 = inSeason ? (l.liveRank ?? null) : l.lastRank
            const col2 = l.projAll ?? []
            const domain = ladderDomain(col1, col2)
            return (
              <div
                key={l.pos}
                data-testid={`ladder-row-${l.pos}`}
                className={`${ROW_GRID} items-center py-3 border-t border-dp-border-row`}
              >
                <div>
                  <div className="text-sm font-bold text-dp-text">{l.pos}</div>
                  <div className="text-[10.5px] text-dp-muted mt-px">{l.slotsLabel}</div>
                </div>
                <div data-testid="ladder-stack" className="flex flex-col gap-1.5 col-span-2 order-last sm:col-span-1 sm:order-none">
                  <DistStrip tag={inSeason ? 'SO FAR' : 'SCORED'} rank={rank1} teamCount={teamCount} entries={col1} domain={domain} myRosterId={myRosterId} cellTestId="ladder-last" />
                  <DistStrip tag={inSeason && rosReady ? 'ROS' : 'PROJ'} rank={l.projRank} teamCount={teamCount} entries={col2} domain={domain} myRosterId={myRosterId} cellTestId="ladder-proj" />
                </div>
                <div className="justify-self-end sm:justify-self-start">
                  <MoveCell move={inSeason ? (l.liveMove ?? null) : l.move} />
                </div>
              </div>
            )
          })}

          <p data-testid="ladder-key" className="text-[11px] text-dp-muted leading-normal mt-1 pt-2.5 border-t border-dp-border-row">
            Dot = a team · highlighted = you · curve = spread · PPG over games played, higher to the right
          </p>
        </>
      )}
    </div>
  )
}
