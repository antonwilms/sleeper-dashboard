import { useState } from 'react'
import { DefinitionPopover } from '../dp/DefinitionPopover'
import { ordinal } from '../../utils/environment'
import { GLOSSARY } from '../../utils/metricGlossary'
import { PRIOR_WEIGHT_GAMES } from '../../utils/opponentStrength'
import { TH_CLASS, TH_SORT_BASE, DIVIDER } from './tableClasses'
import { TeamLogo } from '../dp/SleeperImages'
import { SortTh } from '../dp/cells'
import { stop, stopActivate } from '../dp/stopEvents'
import { useTableSort } from '../../hooks/useTableSort'

// Portfolio Slice D — "The offences your starters play in". Props-only, like LeagueLadders /
// WeakestSlots: Portfolio assembles the rows (already sorted, starters' teams first) and this
// component computes nothing from raw loaders. View-layer only. A header click re-orders the visible
// rows (third click restores the given order).
//
// Colour is this table's verdict channel. Rank tone = blue at top-8, amber at bottom-8, neutral
// between; `invert` flips it where a LOW rank number is bad news for my player (SOS: 1 = hardest;
// DEF EPA ALL: buildLeagueRankTable ranks it higher-is-better, so rank 1 is the WORST defence — the
// inversion lives here, never in environment.js's LOWER_IS_BETTER, which Market and Teams share).
// MARGIN is deliberately uncoloured (a positive margin is good for a back and bad for a receiver —
// that per-position verdict is the GAME SCRIPT column's job), and PROE is uncoloured-by-position:
// it describes the offence, so it is never inverted per roster.
// In season (myteam-m2a-offences.md) WEEK MARGIN (one game, uncoloured like MARGIN) sits right of MARGIN, and
// PACE (rank-toned, lower = faster = rank 1) sits between PROE and PLAYS/G in every phase; out of season WEEK MARGIN does not render.

const MINUS = '−'

const signed = (v, digits) => `${v >= 0 ? '+' : MINUS}${Math.abs(v).toFixed(digits)}`
const fmtPct = v => `${v >= 0 ? '+' : MINUS}${Math.abs(v * 100).toFixed(1)}%`

// 'good' | 'bad' | null. The amber edge is `rankedTeamCount - 7` (25 of 32), computed so a partial
// rank set does not colour half the table amber.
function toneOf(rank, invert, rankedTeamCount) {
  if (rank == null) return null
  const top = rank <= 8
  const bottom = rankedTeamCount > 0 && rank >= rankedTeamCount - 7
  if (invert) return bottom ? 'good' : top ? 'bad' : null
  return top ? 'good' : bottom ? 'bad' : null
}

function toneClass(rank, invert, rankedTeamCount) {
  const t = toneOf(rank, invert, rankedTeamCount)
  return t === 'good' ? 'text-dp-up-text' : t === 'bad' ? 'text-dp-down-text' : 'text-dp-text'
}

const NAME_SUFFIX = new Set(['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv', 'v'])
function lastName(full) {
  const parts = String(full ?? '').trim().split(/\s+/).filter(Boolean)
  while (parts.length > 1 && NAME_SUFFIX.has(parts[parts.length - 1].toLowerCase())) parts.pop()
  return parts.length > 1 ? parts[parts.length - 1] : (parts[0] ?? full ?? '')
}

const Missing = () => <span className="text-dp-muted">—</span>

function Num({ value, format, cls = 'text-dp-text', testId, title }) {
  if (value == null) return <span data-testid={testId} className="text-dp-muted">—</span>
  return <span data-testid={testId} title={title} className={`font-dp-mono ${cls}`}>{format(value)}</span>
}

const POS_ORDER = ['QB', 'RB', 'WR', 'TE']

// Header-sort columns (dir = first-click direction), each the number behind the cell, null where it shows —.
const num = (dir, key) => ({ dir, value: r => r[key] })
const SORT_COLUMNS = {
  team: num('asc', 'team'),
  pts: num('desc', 'pointsPerGame'),
  allowed: num('desc', 'pointsAllowedPerGame'),
  margin: num('desc', 'marginPerGame'),
  weekMargin: { dir: 'desc', value: r => r.weekMargin?.margin ?? null },
  epa: num('desc', 'epaPerPlay'),
  proe: num('desc', 'proe'),
  pace: num('asc', 'pace'),
  plays: num('desc', 'playsPerGame'),
  rz: num('desc', 'rzTripsPerGame'),
  defEpa: num('asc', 'defEpaPerPlay'),
  qb: { dir: 'desc', value: r => r.qb?.epaPerAtt ?? null },
}

export function TeamOffences({
  rows = [], season = null, sosSeason = null, rankedTeamCount = 0, fpaCurrentSeason = null,
  priorSeason = null, inSeason = false, liveSeason = null, fallback = false,
}) {
  const [expanded, setExpanded] = useState(false)
  const hasBenchOnly = rows.some(r => !r.hasStarter)
  const { sortProps, sortRows } = useTableSort({ columns: SORT_COLUMNS, restoreNatural: true })
  const visible = sortRows(expanded ? rows : rows.filter(r => r.hasStarter))

  const liveShown = inSeason && season === liveSeason
  // The defence blend's prior season (last season's weekly rows); falls back to `season`.
  const fpaPriorSeason = priorSeason ?? season
  const sosGloss = (fpaCurrentSeason != null
    ? `Average fantasy points allowed (FPA) to your player's position by the opponents still to come `
      + `on the ${sosSeason} schedule, ranked 1 = hardest. Each defence's rate blends ${fpaCurrentSeason} `
      + `games played so far with ${fpaPriorSeason}, shrinking toward ${fpaPriorSeason} at a ${PRIOR_WEIGHT_GAMES}-game `
      + `rate (derived from measured year-over-year stability of points-allowed; the study is not `
      + `reproduced in-repo), dropping the prior entirely once a defence has enough current-season `
      + `games — not a completed season. `
    : `Average fantasy points allowed (FPA) to your player's position by the opponents still to come `
      + `on the ${sosSeason} schedule, ranked 1 = hardest. Defence rates are ${fpaPriorSeason} season data only — `
      + `no ${sosSeason} games recorded yet, so this is not a blend. `)
    + "This league's scoring (Sleeper weekly stat lines, scored with your settings)."

  const weekMarginGloss = liveShown
    ? 'One game: points scored minus points allowed in the team’s most recent regular-season game before this week — the closest available proxy for time spent leading or trailing, which no field here carries directly.'
    : `No ${liveSeason} games loaded yet, so there is no last week to show.`

  const th = (label, { col = null, divider = false, popover = null } = {}) => {
    // The header word opens its definition; the rest of a sortable cell sorts.
    const content = popover
      ? (
        <span onClick={stop} onKeyDown={stopActivate}>
          <DefinitionPopover term={popover.term ?? label} gloss={popover.gloss} field={popover.field}>{label}</DefinitionPopover>
        </span>
      )
      : label
    if (col == null) return <th className={`${TH_CLASS} ${divider ? DIVIDER : ''}`}>{content}</th>
    return <SortTh col={col} label={content} align="inherit" baseClass={TH_SORT_BASE} className={divider ? DIVIDER : ''} {...sortProps} />
  }

  return (
    <div data-testid="team-offences" className="bg-dp-card border border-dp-border rounded-[12px] overflow-hidden">
      <div className="flex flex-wrap items-baseline gap-2.5 px-[18px] pt-3.5 pb-3 border-b border-dp-border-row">
        <div>
          <div className="text-[13px] font-semibold text-dp-text-strong">The offences your starters play in</div>
          <div className="text-[11.5px] text-dp-muted">
            {`${season} season${liveShown ? ' so far' : ''}, regular season only`} · how they use players, how well they do, what their defence gives back
          </div>
        </div>
        <div className="ml-auto font-dp-mono text-[10px] tracking-[0.06em] text-dp-muted-2">
          teamContext · {rankedTeamCount} TEAMS · BLUE / AMBER = TOP / BOTTOM 8
        </div>
      </div>

      {fallback && (
        <div data-testid="offences-fallback-note" className="px-[18px] py-2 text-[11.5px] text-dp-muted-2 border-b border-dp-border-row">
          {`No ${liveSeason} team data loaded yet — this table shows ${season}, the last full season.`}
        </div>
      )}

      {/* Plain `overflow-x-auto`, same as every other table in the app. This scroller briefly
          carried a `[contain:inline-size]` workaround because AppShell's <main> lacked `min-w-0`
          and these 12 nowrap columns widened the whole page; the fix now lives on <main> itself,
          so one mechanism covers every table rather than this one alone. */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-dp-row-head">
            <tr>
              {th('TEAM', { col: 'team' })}
              {th('YOUR PLAYERS')}
              {th('PTS/G', { col: 'pts', divider: true })}
              {th('PTS ALLOWED', { col: 'allowed' })}
              {th('MARGIN', { col: 'margin' })}
              {inSeason && th('WEEK MARGIN', { col: 'weekMargin', popover: {
                gloss: weekMarginGloss,
                field: 'teamcontext off.pointsScored − def.pointsAllowed, latest REG week before this one',
              } })}
              {th('OFF EPA/PL', { col: 'epa', divider: true })}
              {th('PROE', { col: 'proe', popover: {
                gloss: 'Pass rate over expected: how much more (or less) the team passes than its down, distance and score would predict. Positive = throws more than the situation calls for.',
                field: 'teamcontext off.passPlays ÷ off.plays − off.proeXpassSum ÷ off.proePlays, REG weeks summed',
              } })}
              {th('PACE', { col: 'pace', popover: {
                gloss: `${GLOSSARY.pace.definition} Blue = the eight fastest.`,
                field: 'teamcontext off.neutralSeconds ÷ off.neutralGaps, REG weeks summed',
              } })}
              {th('PLAYS/G', { col: 'plays' })}
              {th('RZ TRIPS/G', { col: 'rz', popover: {
                gloss: 'Red-zone trips per game — drives inside the opponent 20. More trips means more scoring chances for the players who work there.',
                field: 'teamcontext off.rzTrips ÷ REG games',
              } })}
              {th('DEF EPA ALL', { col: 'defEpa', popover: {
                gloss: 'Expected points added per play the defence allows. Lower is better for the defence, so blue here means a stingy defence and amber a leaky one.',
                field: 'teamcontext def.epaSum ÷ def.epaPlays, REG weeks summed',
              } })}
              {th(`QB ${season} · EPA/ATT`, { col: 'qb', divider: true, popover: {
                term: 'QB · EPA/ATT',
                gloss: liveShown
                  ? `${season}'s passer with the most attempts so far, and his EPA per attempt.`
                  : `${season}'s primary passer by attempts, and his EPA per attempt that season. A team that has since changed quarterbacks will show last season's starter.`,
                field: `gamelogs passingEpa ÷ attempts, ${season} REG — needs 100+ attempts`,
              } })}
              {th(`SOS ${sosSeason}`, { divider: true, popover: {
                term: `SOS ${sosSeason}`,
                gloss: sosGloss,
                field: 'league-scored points allowed to the position ÷ games, averaged over remaining opponents',
              } })}
            </tr>
          </thead>
          <tbody>
            {visible.map(r => {
              const pts = r.pointsPerGame
              const barPx = pts == null ? 0 : Math.max(0, Math.min(60, Math.round(((pts - 16) / 16) * 60)))
              const ptsTone = toneOf(r.ptsRank, false, rankedTeamCount)
              const barBg = ptsTone === 'good' ? 'bg-dp-up' : ptsTone === 'bad' ? 'bg-dp-down' : 'bg-dp-slate'
              const sos = [...(r.sos ?? [])].sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position))
              return (
                <tr key={r.team} data-testid={`offence-${r.team}`} title={r.script?.label ?? undefined} className="border-t border-dp-border-row">
                  <td className="px-[10px] py-2 first:pl-[18px] whitespace-nowrap">
                    <TeamLogo team={r.sleeperTeam} size={16} className="inline-block align-[-3px] mr-1.5" />
                    <span className="font-dp-mono font-semibold text-dp-text">{r.team}</span>
                    <span className="text-[11px] text-dp-muted ml-2">{r.name}</span>
                  </td>
                  <td data-testid="offence-players" className="px-[10px] py-2">
                    <div className="flex flex-wrap gap-1">
                      {(r.players ?? []).map(p => (
                        <span
                          key={p.playerId}
                          data-testid={p.starter ? 'chip-starter' : 'chip-bench'}
                          className={`text-[10.5px] rounded px-1.5 py-0.5 ${p.starter
                            ? 'text-dp-up-text bg-dp-up-bg border border-dp-up-border'
                            : 'text-dp-text-5 border border-dp-border'}`}
                        >
                          {lastName(p.name)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td data-testid="offence-pts" className={`px-[10px] py-2 ${DIVIDER}`}>
                    {pts == null ? <Missing /> : (
                      <div className="flex items-center gap-2">
                        <div data-testid="pts-bar" className={`h-1.5 rounded-[3px] shrink-0 ${barBg}`} style={{ width: `${barPx}px` }} />
                        <span className={`font-dp-mono ${toneClass(r.ptsRank, false, rankedTeamCount)}`}>{pts.toFixed(1)}</span>
                      </div>
                    )}
                  </td>
                  <td data-testid="offence-allowed" className="px-[10px] py-2"><Num value={r.pointsAllowedPerGame} format={v => v.toFixed(1)} /></td>
                  <td data-testid="offence-margin" className="px-[10px] py-2"><Num value={r.marginPerGame} format={v => signed(v, 1)} /></td>
                  {inSeason && (
                    <td data-testid="offence-week-margin" className="px-[10px] py-2 whitespace-nowrap">
                      {/* PROVISIONAL(no-data): WEEK MARGIN renders — on the fallback or with no prior REG week · derived null in Portfolio offenceRows · a complete live teamcontext with a played week */}
                      {r.weekMargin == null ? <Missing /> : (
                        <span className="font-dp-mono text-dp-text">
                          <span className="text-dp-muted text-[10px] mr-1">WK {r.weekMargin.week}</span>
                          <Num value={r.weekMargin.margin} format={v => signed(v, 1)} />
                        </span>
                      )}
                    </td>
                  )}
                  <td data-testid="offence-epa" className={`px-[10px] py-2 ${DIVIDER}`}>
                    <Num value={r.epaPerPlay} format={v => signed(v, 3)} cls={toneClass(r.epaRank, false, rankedTeamCount)} />
                  </td>
                  <td data-testid="offence-proe" className="px-[10px] py-2">
                    <Num value={r.proe} format={fmtPct} cls={toneClass(r.proeRank, false, rankedTeamCount)} />
                  </td>
                  <td data-testid="offence-pace" className="px-[10px] py-2">
                    <Num value={r.pace} format={v => v.toFixed(1)} cls={toneClass(r.paceRank, false, rankedTeamCount)} />
                  </td>
                  <td data-testid="offence-plays" className="px-[10px] py-2"><Num value={r.playsPerGame} format={v => v.toFixed(1)} /></td>
                  <td data-testid="offence-rz" className="px-[10px] py-2"><Num value={r.rzTripsPerGame} format={v => v.toFixed(2)} /></td>
                  <td data-testid="offence-def" className="px-[10px] py-2">
                    <Num value={r.defEpaPerPlay} format={v => signed(v, 3)} cls={toneClass(r.defRank, true, rankedTeamCount)} />
                  </td>
                  <td data-testid="offence-qb" className={`px-[10px] py-2 ${DIVIDER} whitespace-nowrap`}>
                    {r.qb == null ? <Missing /> : (
                      <>
                        <span className="text-dp-text">{r.qb.name ?? <Missing />}</span>
                        {' '}
                        <Num value={r.qb.epaPerAtt} format={v => signed(v, 3)} cls={toneClass(r.qb.rank, false, rankedTeamCount)} />
                      </>
                    )}
                  </td>
                  <td data-testid="offence-sos" className={`px-[10px] py-2 last:pr-[18px] ${DIVIDER} whitespace-nowrap`}>
                    {sos.length === 0 ? <Missing /> : sos.map((s, i) => (
                      <span key={s.position}>
                        {i > 0 && <span className="text-dp-muted"> · </span>}
                        <span className="text-[10.5px] text-dp-muted">{s.position} </span>
                        {s.rank == null
                          ? <span data-testid={`sos-${s.position}`} className="text-dp-muted">—</span>
                          : <span data-testid={`sos-${s.position}`} className={`font-dp-mono ${toneClass(s.rank, true, rankedTeamCount)}`}>{ordinal(s.rank)}</span>}
                      </span>
                    ))}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {hasBenchOnly && (
        <div className="px-[18px] py-2 border-t border-dp-border-row">
          <button
            type="button"
            data-testid="offences-toggle"
            className="text-[11.5px] text-dp-up-text"
            onClick={() => setExpanded(v => !v)}
          >
            {expanded ? 'show fewer ←' : `show all ${rows.length} →`}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 px-[18px] py-2.5 border-t border-dp-border-row bg-dp-card-quiet text-[11.5px]">
        <span className="text-dp-muted">
          PTS/G against PTS ALLOWED is the game script: a negative MARGIN means the team usually trails and throws
          to catch up, good for pass-catchers; a big positive margin means leads and a run-heavy fourth quarter.
          A high PROE says the team throws more than the situation calls for.
          {inSeason ? ' WEEK MARGIN is the latest single game; PACE is seconds per neutral play, lower is faster.' : ' PACE is seconds per neutral play, lower is faster.'}
        </span>
        <span className="text-dp-muted-2">
          SOS is the rest of the {sosSeason} schedule — the average fantasy points allowed to your player&apos;s
          position (FPA) by the opponents still to come, ranked 1 = hardest.
        </span>
      </div>
    </div>
  )
}
