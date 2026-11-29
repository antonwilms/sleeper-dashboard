import { ClickableRow, PlayerCell, StatusChip, SortTh } from '../dp/cells'
import { FrozenScroll } from '../dp/FrozenScroll'
import { allowsToneClass } from '../dp/allowsTone'
import {
  FROZEN_SLOT_W, FROZEN_SLOT_INNER, FROZEN_FIRST, FROZEN_SECOND, FROZEN_ROW_HOVER, FROZEN_EDGE, PLAYER_CELL_PHONE_CAP,
} from '../dp/frozen'
import { TeamLogo } from '../dp/SleeperImages'
import { WeeklyStrip, WEEKS_STRIP_TITLE } from '../dp/WeeklyStrip'
import { WeekSlot, WEEK_SLOT_GAP } from '../dp/WeekSlot'
import { RankPair } from '../dp/RankPair'
import { rankPairText } from '../dp/rankPairText'
import { PPG_RANK_MIN_GAMES } from '../../utils/weeklyRanks'
import { GLOSSARY } from '../../utils/metricGlossary'
import { depthLabel } from '../../utils/depthLabel'
import { scaleCss, scaleInk } from '../../utils/percentileColour'
import { USAGE_POOL_MIN_PLAYERS, USAGE_POOL_MIN_WEEKS } from '../../utils/usagePercentiles'
import { useTableSort } from '../../hooks/useTableSort'

// weekly-decision-1-lineup.md §6, weekly-decision-2a-lineup-truth.md §6, week-lineup-cleanup.md §6 —
// starters as set in Sleeper, slot by slot, then the bench. Rows open in that slot order; a header click
// re-orders the view only (starters and bench separately, third click restores). Fixed columns SLOT · PLAYER (both frozen, dp/frozen.js) · PROJ · OURS · VS, then the matchup
// columns (IMPLIED, SPREAD, ALLOWED / G, YDS ALLOWED, PACE, PROE) and the usage columns, all always
// shown (one view since week-lineup-readability-a.md). Presentational,
// props-only, no fetching. Player rows open the player pop-up (mouse and keyboard); empty slots are
// inert. Usage cells (TD included; a QB's TD is a count only) show count · share, each share chip coloured by league-starter rank (`usagePctByPlayer`), with a neutral week-by-week share trend under SNAP, TARGET (WR/TE) and RUSH (RB) (`usageTrendByPlayer`); the WEEKS column is dp/WeeklyStrip over `stripByPlayer` (one bar per completed week, percentile-coloured from `percentileBasis`); the under-name line is the season rank line (rank pairs: by
// total league-scored points, then per game — weeklyRanks.js's buildLineupRanks, dp/RankPair.jsx); the BACKUP chip from the raw depth entry
// (weeklyLineup.js) sits on the name line beside the injury chip. The grey sub-line is SNAP-only and carries its season
// (weekly-decision-2-panels.md §1a — see weeklyUsage.js's priorSeasonSnapShare header) —
// `priorSnapByPlayer`, keyed by `player_id`, is an optional prop defaulting to `{}`. Player rows
// use dp/cells.jsx's shared `PlayerCell` (W2b-2); the VS cell carries the opponent logo. OURS (week-own-projection.md) is the season
// projection nudged by this week's Vegas implied team total — a heuristic, not a model; BACKUP for
// WR/TE additionally needs a current snap share under 50%.

const SLOT_LABEL = { QB: 'QB', RB: 'RB', WR: 'WR', TE: 'TE', FLEX: 'FLX', SUPER_FLEX: 'SF', BN: 'BN' }

function pctText(v) {
  return v == null ? '—' : `${Math.round(v * 100)}%`
}

const USAGE_TRACK_H = 12
const USAGE_SLOT_W = 3

function usageSlotTitle(cell, v) {
  if (cell.kind === 'played') return Number.isFinite(v) ? `Wk ${cell.week} · ${pctText(v)}` : `Wk ${cell.week} · no share recorded`
  if (cell.kind === 'bye') return 'Bye'
  if (cell.kind === 'dnp') return 'Did not play'
  return `Wk ${cell.week} · not loaded`
}

// Brief item 3 — the share trend on the same week slots as the WEEKS strip: slot kind comes from the
// row's weeklySeasonGrid.js cells (stripByPlayer), the value from buildWeeklyUsageTrend. A value is drawn
// only on a `played` cell, so a week he did not play can never show a bar. Fixed 0–100% scale.
function UsageTrend({ cells, values }) {
  const slots = (cells ?? []).map(cell => ({ cell, v: cell.kind === 'played' ? values?.[cell.week - 1] : null }))
  if (!slots.some(s => Number.isFinite(s.v))) return null
  return (
    <div data-testid="usage-trend" className="flex justify-end items-end mt-1" style={{ gap: WEEK_SLOT_GAP }}>
      {slots.map(({ cell, v }) => (
        <WeekSlot
          key={cell.week}
          kind={cell.kind}
          width={USAGE_SLOT_W}
          trackH={USAGE_TRACK_H}
          barClassName="bg-dp-slate-2"
          barHeight={Number.isFinite(v) ? Math.max(2, Math.round(Math.min(1, Math.max(0, v)) * USAGE_TRACK_H)) : null}
          data-testid="usage-slot"
          data-week={cell.week}
          data-kind={cell.kind}
          title={usageSlotTitle(cell, v)}
        />
      ))}
    </div>
  )
}

// weekly-decision-2-panels.md §1a — `priorShare` is set only for the SNAP column; its sub-line is
// labelled with the season it describes (`2025 · 61%`). RUSH/TARGET/TOUCH/RZ pass no prior share (a
// decision, not a gap — see weeklyUsage.js's priorSeasonSnapShare header) and render no sub-line at
// all, never a dash: a dash here would read as "last season was zero" rather than "not computed".
function UsageCell({ testId, count, share, pct = null, priorShare = null, priorSeason = null, trend = null, cells = null }) {
  const empty = count == null && share == null
  return (
    <td data-testid={testId} className="px-2.5 py-2.5 text-right">
      <div className={`font-dp-mono text-[12px] whitespace-nowrap ${empty ? 'text-dp-muted' : 'text-dp-text'}`}>
        {empty ? '—' : (
          // PROVISIONAL(no-data): uncoloured usage share · pool below USAGE_POOL_MIN_PLAYERS or row below USAGE_POOL_MIN_WEEKS (usagePercentiles.js) · more completed weeks
          <>{count ?? '—'}<span className="text-dp-muted"> · </span><span
            data-testid="usage-share"
            data-pct={pct != null ? Math.round(pct * 100) : undefined}
            className={`rounded-[3px] px-1 ${pct != null ? '' : 'text-dp-muted'}`}
            style={pct != null ? { backgroundColor: scaleCss(pct), color: scaleInk(pct) } : undefined}
          >{pctText(share)}</span></>
        )}
      </div>
      <UsageTrend cells={cells} values={trend} />
      {priorShare != null && (
        <div data-testid="prior-share" className="font-dp-mono text-[10px] text-dp-muted-2">
          {priorSeason != null ? `${priorSeason} · ${pctText(priorShare)}` : pctText(priorShare)}
        </div>
      )}
    </td>
  )
}

// The under-name line's segments, oldest first: last-season and this-season position rank, then this-season
// overall rank (QB/RB/WR/TE). A segment without a total rank is omitted, never `—`; a missing per-game rank
// reads `—/g` inside its pair. The visible line and its title are both built from this list.
function rankSegments(r, lastSeason, thisSeason) {
  const k = r.ranks
  const segs = []
  if (k?.lastPos != null && lastSeason != null) segs.push({ key: 'last', label: `${lastSeason} `, prefix: r.position, rank: k.lastPos, rankPpg: k.lastPosPpg ?? null, tail: '' })
  if (k?.thisPos != null && thisSeason != null) segs.push({ key: 'this', label: `${thisSeason} `, prefix: r.position, rank: k.thisPos, rankPpg: k.thisPosPpg ?? null, tail: '' })
  if (k?.thisOverall != null) segs.push({ key: 'overall', label: '', prefix: '#', rank: k.thisOverall, rankPpg: k.thisOverallPpg ?? null, tail: ' overall' })
  return segs
}

function rankLineText(r, lastSeason, thisSeason) {
  const segs = rankSegments(r, lastSeason, thisSeason)
  return segs.length > 0
    ? segs.map(s => `${s.label}${rankPairText(s.prefix, s.rank, s.rankPpg)}${s.tail}`).join(' · ')
    : r.position
}

export const LINEUP_WATERMARK_SIZE = 64

function RankLines({ r, lastSeason, thisSeason }) {
  const segs = rankSegments(r, lastSeason, thisSeason)
  const title = `${rankLineText(r, lastSeason, thisSeason)} — rank by total points, then by points per game (min ${PPG_RANK_MIN_GAMES} games), in this league's scoring; overall is among QB, RB, WR and TE`
  return (
    <div data-testid="rank-lines" title={title} className="text-[11px] leading-snug text-dp-text-4">
      {segs.length === 0
        ? <div data-testid="rank-line" className="truncate">{r.position}</div>
        : segs.map(s => (
          <div key={s.key} data-testid="rank-line" className="truncate">
            {s.label}
            <RankPair prefix={s.prefix} rank={s.rank} rankPpg={s.rankPpg} title={null} rankClassName="text-dp-text-2" ppgClassName="text-dp-text-4" />
            {s.tail}
          </div>
        ))}
    </div>
  )
}

function AllowsCell({ row }) {
  if (row.player_id == null || row.bye || row.allows == null) {
    return (
      <td data-testid="col-allows" className="px-2.5 py-2.5">
        <span className="text-dp-muted text-[12px]">—</span>
      </td>
    )
  }
  const tone = allowsToneClass(row.allowsRank)
  const weightPct = Math.round((row.weight ?? 0) * 100)
  return (
    <td data-testid="col-allows" className="px-2.5 py-2.5">
      <div className="flex items-center gap-2">
        <span className={`font-dp-mono text-[14px] font-semibold w-[42px] text-right ${tone}`}>
          {row.allows.toFixed(1)}
        </span>
        <div className="min-w-0">
          <div className={`font-dp-mono text-[10.5px] whitespace-nowrap ${tone}`}>
            {row.allowsRank != null ? `${row.allowsRank} of 32 · all ${row.position}s` : '—'}
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            <span className="w-[26px] h-1 bg-dp-border rounded-full overflow-hidden block">
              <span className="block h-1 bg-dp-up" style={{ width: `${weightPct}%` }} />
            </span>
            <span className="font-dp-mono text-[9px] text-dp-muted whitespace-nowrap">{weightPct}%</span>
          </div>
        </div>
      </div>
    </td>
  )
}

const MINUS = '\u2212'

const f1 = v => (Number.isFinite(v) ? v.toFixed(1) : '—')

// week-w-matchup-flags-visuals.md §2b — the start/sit flag sub-line. Cites both PROJ numbers (and
// OURS beside them); a comparison, not a recommendation.
function flagText(flag) {
  const b = flag.bench
  const label = s => SLOT_LABEL[s] ?? s
  let lead
  if (flag.kind === 'unavailable') {
    lead = flag.cause === 'bye' ? 'BYE' : flag.cause === 'status' ? flag.status : 'No PROJ'
  }
  const via = flag.via
    ? ` two moves: ${flag.via.moveName} ${f1(flag.via.moveProj)} ${label(flag.via.fromSlot)} \u2192 ${label(flag.via.toSlot)}, ${b.name} ${f1(b.proj)} bench \u2192 ${label(flag.via.fromSlot)}`
    : null
  if (flag.kind === 'unavailable') {
    return via ? `${lead} \u00b7${via}` : `${lead} \u00b7 ${b.name} ${f1(b.proj)} PROJ on bench`
  }
  let text = via
    ? `PROJ \u00b7${via}; ${f1(b.proj)} > ${f1(flag.starterProj)}`
    : `PROJ \u00b7 ${b.name} ${f1(b.proj)} on bench > ${f1(flag.starterProj)}`
  if (flag.ours != null) {
    // PROVISIONAL(heuristic): OURS comparison in a lineup flag · compares weeklyOwnProjection.js's heuristic values, not a model verdict · a fitted, graded weekly model would make it real
    const verdict = flag.ours === 'agree' ? 'PROJ and OURS agree' : flag.ours === 'disagree' ? 'PROJ and OURS disagree' : 'OURS level'
    text += ` \u00b7 OURS ${f1(b.ours)} vs ${f1(flag.starterOurs)} \u00b7 ${verdict}`
  }
  return text
}

// week-w2a-lineup-matchup-layout.md §4b — the matchup cells, from matchupCols (weeklyMatchupColumns.js).
const DASH = <span className="text-dp-muted text-[12px]">—</span>

// Copy of TeamOffences.jsx's fmtPct (not exported); equality pinned by LineupTable.test.jsx.
const signedPct = v => `${v >= 0 ? '+' : MINUS}${Math.abs(v * 100).toFixed(1)}%`

function MatchupTd({ testId, title, children }) {
  return (
    <td data-testid={testId} title={title} className="px-2.5 py-2.5 text-right font-dp-mono">
      {children}
    </td>
  )
}

function Grey({ children, testId }) {
  return <div data-testid={testId} className="text-[10px] text-dp-muted-2 whitespace-nowrap">{children}</div>
}

function ImpliedCell({ r, c }) {
  if (c?.implied == null) return <MatchupTd testId="col-implied">{DASH}</MatchupTd>
  const base = c.impliedBaseline
  const title = `Vegas implied points for ${r.team} this week (nflverse schedule: total ÷ 2 ± spread ÷ 2). Grey: difference from his team's average implied total over ${c.impliedBaselineWeeks} earlier games with a line.`
  return (
    <MatchupTd testId="col-implied" title={title}>
      <div className="text-[12px] text-dp-text whitespace-nowrap">{c.implied.toFixed(1)}</div>
      {base != null && (
        <Grey>{`${c.implied >= base ? '+' : MINUS}${Math.abs(c.implied - base).toFixed(1)} vs avg`}</Grey>
      )}
    </MatchupTd>
  )
}

function SpreadCell({ c }) {
  const sp = c?.spread
  if (sp == null) return <MatchupTd testId="col-spread">{DASH}</MatchupTd>
  const text = Math.abs(sp) < 0.05 ? 'PK' : `${sp > 0 ? '+' : MINUS}${Math.abs(sp).toFixed(1)}`
  return (
    <MatchupTd testId="col-spread">
      <div className="text-[12px] text-dp-text whitespace-nowrap">{text}</div>
    </MatchupTd>
  )
}

function YardsCell({ c }) {
  const y = c?.yards
  if (!y) return <MatchupTd testId="col-yds">{DASH}</MatchupTd>
  return (
    <MatchupTd testId="col-yds">
      <div className="text-[12px] text-dp-text whitespace-nowrap">
        {y.current != null ? <>{Math.round(y.current)}<span className="text-dp-muted">{` ${y.kind}`}</span></> : DASH}
      </div>
      {y.prior != null && <Grey>{`${y.priorSeason ?? 'last season'} · ${Math.round(y.prior)}`}</Grey>}
    </MatchupTd>
  )
}

function RankedCell({ testId, m, format }) {
  if (!m) return <MatchupTd testId={testId}>{DASH}</MatchupTd>
  return (
    <MatchupTd testId={testId}>
      <div className="text-[12px] text-dp-text whitespace-nowrap">{format(m.value)}</div>
      {m.rank != null && <Grey>{`${m.rank} of ${m.of}`}</Grey>}
    </MatchupTd>
  )
}

function ownTitle(own, season) {
  const label = season ?? "this season's"
  if (own.reason === null && own.share != null) {
    const v = own.vegas
    const kind = own.baseKind === 'ros' ? 'rest-of-season' : 'season'
    return `Starting QB this week: ${kind} starter rate ${own.base.toFixed(1)} PPG (the season projection assumes he starts ${Math.round(own.share * 100)}% of remaining games) \u00d7 ${v.factor.toFixed(2)} = ${own.value.toFixed(1)}. The factor is half the percentage difference between this week's Vegas implied team total (${v.implied.toFixed(1)}) and his team's average over ${v.baselineWeeks} earlier ${label} games with a line (${v.baseline.toFixed(1)}). A heuristic, not a model.`
  }
  if (own.reason === null) {
    const kind = own.baseKind === 'ros' ? 'Rest-of-season' : 'Season'
    const v = own.vegas
    return `${kind} projection ${own.base.toFixed(1)} PPG \u00d7 ${v.factor.toFixed(2)} = ${own.value.toFixed(1)}. The factor is half the percentage difference between this week's Vegas implied team total (${v.implied.toFixed(1)}) and his team's average over ${v.baselineWeeks} earlier ${label} games with a line (${v.baseline.toFixed(1)}). A heuristic, not a model.`
  }
  if (own.reason === 'qb-backup') return 'Not his team\u2019s starting QB this week (Sleeper depth chart and injury list) \u2014 no number.'
  if (own.reason === 'qb-no-role') return 'No Sleeper depth chart for his team\u2019s QBs \u2014 can\u2019t tell who starts, no number.'
  if (own.reason === 'no-baseline') {
    return `Vegas implied team total ${own.vegas.implied.toFixed(1)}, but fewer than ${own.vegas.minBaselineWeeks} earlier ${label} games with a line to compare it with \u2014 no number.`
  }
  if (own.reason === 'no-line') return 'No Vegas line for this game in the schedule file \u2014 no number.'
  if (own.reason === 'no-base') return 'No season projection for this player \u2014 no number.'
  if (own.reason === 'out') return `Listed ${own.status} in Sleeper \u2014 no number.`
  if (own.reason === 'bye') return 'Bye week.'
  return undefined
}

// PROVISIONAL(heuristic): OURS cell · renders weeklyOwnProjection.js's heuristic, not a model verdict · a fitted, graded weekly model would make it real
function OwnCell({ own, thisSeason, oursPending }) {
  let top
  if (oursPending) {
    top = <span data-testid="ours-pending" className="text-dp-muted">…</span>
  } else if (own?.value != null) {
    top = <span className="text-dp-text-2">{own.value.toFixed(1)}</span>
  } else if (own?.reason === 'out') {
    top = <span className="text-[11px] text-dp-muted">OUT</span>
  } else {
    top = <span className="text-dp-muted">—</span>
  }
  const title = oursPending
    ? 'Season projections not available yet — OURS fills in when they arrive.'
    : own ? ownTitle(own, thisSeason) : undefined
  return (
    <td data-testid="col-ours" className="px-2.5 py-2.5 text-right" title={title}>
      <div className="font-dp-mono text-[13px]">{top}</div>
    </td>
  )
}

function LineupRow({ r, i, flag = null, priorSnapByPlayer, ownByPlayer, matchupCols, oursPending, lastSeason, thisSeason, onOpenPlayerDetail, stripByPlayer, usageTrendByPlayer, usagePctByPlayer, percentileBasis }) {
  const own = ownByPlayer?.[r.player_id] ?? null
  const c = matchupCols?.[r.player_id] ?? null
  const t = usageTrendByPlayer?.[r.player_id] ?? null
  const s = stripByPlayer?.[r.player_id]
  const pc = usagePctByPlayer?.[r.player_id] ?? null
  const depth = depthLabel(r.position, r.depth?.position, r.depth?.order)
  const cells = (
    <>
      <td data-testid="col-slot" className={`pl-[18px] pr-1 py-2.5 font-dp-mono text-[10.5px] text-dp-muted ${FROZEN_SLOT_W} ${FROZEN_FIRST} bg-dp-card ${FROZEN_ROW_HOVER}`}>
        <span className={FROZEN_SLOT_INNER} title={r.slot}>{SLOT_LABEL[r.slot] ?? r.slot}</span>
      </td>
      <td data-testid="col-player" className={`px-2.5 py-2.5 ${FROZEN_SECOND} bg-dp-card ${FROZEN_ROW_HOVER} ${FROZEN_EDGE}`}>
        {r.player_id == null ? (
          <span className="text-dp-muted text-[12px]">Empty</span>
        ) : (
          <PlayerCell
            row={{ player_id: r.player_id, full_name: r.name, position: r.position, nfl_team: r.team }}
            showPosition={false}
            photoFromMd
            className={PLAYER_CELL_PHONE_CAP}
            marker={
              <span className="ml-1.5 shrink-0 flex items-center gap-1.5">
                <StatusChip status={r.injuryStatus} bodyPart={r.injuryBodyPart} />
                {/* PROVISIONAL(heuristic): BACKUP chip hidden for a QB starting this week · reads OURS's qbRole (lowest Sleeper depth order not listed out), no game-day confirmation · a confirmed weekly-starter source would make it real */}
                {r.backup && own?.qbRole !== 'starter' && (
                  <span
                    data-testid="backup-flag"
                    title={depth != null ? `Depth chart: ${depth}` : undefined}
                    className="font-dp-mono text-[9px] tracking-[0.08em] text-dp-text-4 border border-dp-border-raised rounded px-1"
                  >
                    BACKUP
                  </span>
                )}
              </span>
            }
            depth={depth}
            sub={null}
            watermarkSize={LINEUP_WATERMARK_SIZE}
            footer={(
              <>
                <RankLines r={r} lastSeason={lastSeason} thisSeason={thisSeason} />
                {flag && (
                  <div
                    id={`startsit-flag-${flag.slotIndex}`}
                    data-testid="startsit-flag"
                    title="Comparison by Sleeper's weekly projection (PROJ); OURS shown alongside. Not a recommendation."
                    className="text-[10.5px] text-dp-down-text w-0 min-w-full"
                  >
                    {/* w-0 min-w-full: the flag never sets the column width — it wraps to the width photo + name + sub-line set (W-fix D1); never truncate, a flag always shows its numbers. */}
                    {flagText(flag)}
                  </div>
                )}
              </>
            )}
          />
        )}
      </td>
      <td data-testid="col-proj" className="px-3 py-2.5 font-dp-mono text-[16px] font-semibold text-dp-text text-right bg-dp-accent-bg">
        {r.points != null ? r.points.toFixed(1) : '—'}
      </td>
      <OwnCell own={own} thisSeason={thisSeason} oursPending={oursPending && r.player_id != null} />
      <td data-testid="col-vs" className="px-2.5 py-2.5 border-l border-dp-border-row">
        {r.player_id == null ? (
          <span className="text-dp-muted">—</span>
        ) : r.bye ? (
          <span className="font-dp-mono text-[11px] text-dp-muted">BYE</span>
        ) : (
          <div className="font-dp-mono text-[11.5px] text-dp-text-2 flex items-center gap-1.5">
            <TeamLogo team={r.opponent} size={14} />
            {r.opponent ?? '—'}
          </div>
          // PROVISIONAL(no-data): opponent W-L record · not rendered on this row · buildTeamRecords
          // (weeklySchedule.js) supplies it; My Team's Defences ahead renders it for starters — wire here if wanted
        )}
      </td>
      <ImpliedCell r={r} c={c} />
      <SpreadCell c={c} />
      <AllowsCell row={r} />
      <YardsCell c={c} />
      <RankedCell testId="col-pace" m={c?.pace} format={v => `${v.toFixed(1)}s`} />
      <RankedCell testId="col-proe" m={c?.proe} format={signedPct} />
      <UsageCell testId="col-rush" count={r.counts?.rush ?? null} share={r.usage?.rush ?? null} pct={pc?.rush ?? null} trend={t?.shareKind === 'rush' ? t.share : null} cells={s?.cells ?? null} />
      <UsageCell testId="col-target" count={r.counts?.target ?? null} share={r.usage?.target ?? null} pct={pc?.target ?? null} trend={t?.shareKind === 'target' ? t.share : null} cells={s?.cells ?? null} />
      <UsageCell testId="col-touch" count={r.counts?.touch ?? null} share={r.usage?.touch ?? null} pct={pc?.touch ?? null} />
      <UsageCell testId="col-rzrush" count={r.counts?.rzRush ?? null} share={r.usage?.rzRush ?? null} pct={pc?.rzRush ?? null} />
      <UsageCell testId="col-rztgt" count={r.counts?.rzTarget ?? null} share={r.usage?.rzTarget ?? null} pct={pc?.rzTarget ?? null} />
      <UsageCell testId="col-td" count={r.counts?.td ?? null} share={r.usage?.td ?? null} pct={pc?.td ?? null} />
      <UsageCell
        testId="col-snap"
        count={r.counts?.snap ?? null}
        share={r.usage?.snap ?? null}
        pct={pc?.snap ?? null}
        priorShare={priorSnapByPlayer?.[r.player_id] ?? null}
        priorSeason={lastSeason}
        trend={t?.snap ?? null}
        cells={s?.cells ?? null}
      />
      <td data-testid="col-weeks" className="px-2.5 py-2.5 pr-[18px]">
        {r.player_id == null ? (
          <span className="text-dp-muted text-[12px]">—</span>
        ) : (
          <WeeklyStrip cells={s?.cells ?? []} position={s?.position ?? r.position} percentileBasis={percentileBasis} />
        )}
      </td>
    </>
  )
  if (r.player_id == null) {
    return <tr key={`${r.slot}-${i}`} className="border-t border-dp-border-row">{cells}</tr>
  }
  return <ClickableRow row={r} onOpen={onOpenPlayerDetail}>{cells}</ClickableRow>
}

export function LineupTable({
  starters = [], bench = [], loading = false, priorSnapByPlayer = {}, ownByPlayer = {}, matchupCols = {},
  oursPending = false, defenceSeason = null,
  onOpenPlayerDetail = () => {}, lastSeason = null, thisSeason = null, startSit = null, legendLead = null,
  stripByPlayer = {}, usageTrendByPlayer = {}, usagePctByPlayer = {}, percentileBasis = null,
}) {
  if (loading) {
    return (
      <div className="bg-dp-card border border-dp-border rounded-[12px] py-10 text-center text-dp-muted text-sm">
        Loading this week…
      </div>
    )
  }

  return <LineupTableBody {...{ starters, bench, priorSnapByPlayer, ownByPlayer, matchupCols, oursPending, defenceSeason, onOpenPlayerDetail, lastSeason, thisSeason, startSit, legendLead, stripByPlayer, usageTrendByPlayer, usagePctByPlayer, percentileBasis }} />
}

const COLUMN_COUNT = 19

// Header-sort columns (dir = first-click direction). Each getter returns the value behind the cell's main
// line and null exactly where the cell renders — or blank; `e` is { r, i } so a row keeps its slot index.
function lineupColumns({ matchupCols, ownByPlayer, oursPending }) {
  const num = (dir, get) => ({ dir, value: e => get(e.r) ?? null })
  const matchup = (dir, get) => num(dir, r => get(matchupCols?.[r.player_id]))
  const usage = key => num('desc', r => r.usage?.[key])
  return {
    name: num('asc', r => (r.player_id == null ? null : r.name || null)),
    proj: num('desc', r => r.points),
    ours: num('desc', r => (oursPending ? null : ownByPlayer?.[r.player_id]?.value)),
    implied: matchup('desc', c => c?.implied),
    spread: matchup('asc', c => c?.spread),
    allows: num('desc', r => (r.player_id == null || r.bye ? null : r.allows)),
    yds: matchup('desc', c => c?.yards?.current),
    pace: matchup('asc', c => c?.pace?.value),
    proe: matchup('desc', c => c?.proe?.value),
    rush: usage('rush'),
    target: usage('target'),
    touch: usage('touch'),
    rzRush: usage('rzRush'),
    rzTarget: usage('rzTarget'),
    td: num('desc', r => r.counts?.td),
    snap: usage('snap'),
  }
}

function LineupTableBody({ starters, bench, priorSnapByPlayer, ownByPlayer, matchupCols, oursPending, defenceSeason, onOpenPlayerDetail, lastSeason, thisSeason, startSit, legendLead, stripByPlayer, usageTrendByPlayer, usagePctByPlayer, percentileBasis }) {
  const { sortProps, sortRows } = useTableSort({ columns: lineupColumns({ matchupCols, ownByPlayer, oursPending }), restoreNatural: true })
  const starterEntries = sortRows(starters.map((r, i) => ({ r, i })))
  const benchEntries = sortRows(bench.map((r, i) => ({ r, i })))
  const flagsBySlot = new Map((startSit?.flags ?? []).map(f => [f.slotIndex, f]))
  const rowProps = { priorSnapByPlayer, ownByPlayer, matchupCols, oursPending, lastSeason, thisSeason, onOpenPlayerDetail, stripByPlayer, usageTrendByPlayer, usagePctByPlayer, percentileBasis }
  const TH = 'font-dp-mono text-[10px] tracking-[0.08em] font-medium text-dp-muted whitespace-nowrap px-2.5 py-2.5'
  const SORT_TYPE = 'font-dp-mono text-[10px] tracking-[0.08em] font-medium whitespace-nowrap py-2.5'
  const SORT_BASE = `${SORT_TYPE} px-2.5`
  const sortTh = (col, label, { align = 'right', tooltip, baseClass = SORT_BASE, className } = {}) => (
    <SortTh col={col} label={label} align={align} tooltip={tooltip} baseClass={baseClass} className={className} {...sortProps} />
  )
  return (
    <div className="bg-dp-card border border-dp-border rounded-[12px] overflow-hidden">
      <div className="flex items-baseline gap-2.5 px-[18px] py-3 border-b border-dp-border-row flex-wrap">
        <span className="text-[13px] font-semibold text-dp-text-strong">The lineup</span>
        <span className="text-[11.5px] text-dp-muted">
          {starters.length} slots as set in Sleeper, then the bench · matchup, usage and form beside each
        </span>
      </div>
      <FrozenScroll>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-dp-card-quiet border-b border-dp-border">
              <th className={`${TH} pl-[18px] pr-1 ${FROZEN_SLOT_W} ${FROZEN_FIRST} bg-dp-card-quiet`}></th>
              {sortTh('name', 'PLAYER', { align: 'left', className: `${FROZEN_SECOND} bg-dp-card-quiet ${FROZEN_EDGE}` })}
              {sortTh('proj', 'PROJ', { baseClass: SORT_TYPE, className: 'px-3' })}
              {sortTh('ours', 'OURS', { tooltip: "Our number: the season projection nudged by this week's Vegas implied team total. A heuristic, not a model. A QB is valued only if he starts this week." })}
              <th className={`${TH} text-left`}>VS</th>
              {sortTh('implied', 'IMPLIED', { tooltip: "His team's Vegas implied points this week. The one matchup input our backtest found useful (OURS uses it)." })}
              {sortTh('spread', 'SPREAD', { tooltip: "His team's point spread this week: negative means favoured (−3.0 = expected to win by 3). Opponent's implied total minus his team's." })}
              {sortTh('allows', 'ALLOWED / G', { align: 'left', tooltip: "Opponent defence: fantasy points per game it allows to all players at his position combined (every WR, split backfields in full), blended with last season, in this league's scoring. A group total — not comparable to one player's PROJ. Rank 1 is the toughest of 32." })}
              {sortTh('yds', 'YDS ALLOWED', { tooltip: `Opponent's yards allowed per game for his play type — passing (net of sacks) for QB, WR and TE, rushing for RB — ${thisSeason ?? 'this season'} so far; grey is ${defenceSeason ?? 'last season'}.` })}
              {sortTh('pace', 'PACE', { tooltip: `His team's pace, ${thisSeason ?? 'this season'} so far (nflverse team context): ${GLOSSARY.pace.definition} Rank 1 is the fastest.` })}
              {sortTh('proe', 'PROE', { tooltip: `His team's pass rate over expected, ${thisSeason ?? 'this season'} so far. Rank 1 is the most pass-leaning.` })}
              {sortTh('rush', 'RUSH', { tooltip: 'Carries · share of team rush attempts' })}
              {sortTh('target', 'TARGET', { tooltip: 'Targets · share of team pass attempts' })}
              {sortTh('touch', 'TOUCH', { tooltip: 'Carries + receptions · share of team rush + pass attempts' })}
              {sortTh('rzRush', 'RZ RUSH', { tooltip: 'Red-zone carries · share of team red-zone rush attempts' })}
              {sortTh('rzTarget', 'RZ TGT', { tooltip: 'Red-zone targets · share of team red-zone pass attempts' })}
              {sortTh('td', 'TD', { tooltip: 'Rushing + receiving TDs · share of team rushing + receiving TDs (a QB: passing + rushing TDs, count only). TD share is noisy on small samples — the count beside it shows the sample.' })}
              {sortTh('snap', 'SNAP', { tooltip: `Offensive snaps · share of his team's; the grey line is ${lastSeason ?? 'last season'}` })}
              <th className={`${TH} text-left pr-[18px]`} title={WEEKS_STRIP_TITLE}>
                {thisSeason != null ? `${thisSeason} WEEKS` : 'WEEKS'}
              </th>
            </tr>
          </thead>
          <tbody>
            {starterEntries.map(({ r, i }) => <LineupRow key={`starter-${r.slot}-${i}`} r={r} i={i} flag={flagsBySlot.get(i) ?? null} {...rowProps} />)}
            {bench.length > 0 && (
              <tr>
                <td colSpan={COLUMN_COUNT} className="px-[18px] py-1.5 border-t border-dp-border-row bg-dp-card-quiet font-dp-mono text-[9px] tracking-[0.1em] text-dp-muted">
                  BENCH · {bench.length}
                </td>
              </tr>
            )}
            {benchEntries.map(({ r, i }) => <LineupRow key={`bench-${r.player_id}-${i}`} r={r} i={i} {...rowProps} />)}
          </tbody>
        </table>
      </FrozenScroll>
      <details data-testid="lineup-legend" className="px-[18px] py-2.5 border-t border-dp-border-row bg-dp-card-quiet">
        <summary className="cursor-pointer select-none text-[11.5px] text-dp-text-4 hover:text-dp-text-2 w-fit">How to read these columns</summary>
      {legendLead && <div className="pt-2.5">{legendLead}</div>}
      <div className="flex gap-6 pt-2.5 flex-wrap">
        <span className="text-[11px] text-dp-muted leading-relaxed flex-1 min-w-[260px]">
          ALLOWED / G is the opponent defence&rsquo;s fantasy points per game allowed to all players
          at that position combined &mdash; every WR&rsquo;s points against it that season, divided by
          its games, with split backfields counted in full &mdash; blended with last season, in this
          league&rsquo;s scoring (Sleeper weekly stat lines, scored with your settings). It is a group
          total, not comparable to one player&rsquo;s PROJ. Rank 1 is the toughest of 32; the bar
          beneath is how much of the blend is the current season.
        </span>
        <span className="text-[11px] text-dp-muted leading-relaxed flex-1 min-w-[260px]">
          IMPLIED is his team&rsquo;s Vegas implied points this week, with the difference from his
          team&rsquo;s average implied total in earlier weeks. SPREAD is his team&rsquo;s point spread
          (negative = favoured). YDS ALLOWED is the opponent&rsquo;s passing yards (net of sacks) per
          game for a QB, WR or TE and rushing yards per game for an RB, this season so far, with last
          season in grey. PACE is the game-clock seconds between his team&rsquo;s snaps within a drive
          while the game is close (lower is faster; compare the rank, not the seconds) and PROE its
          pass rate over expected, this season, ranked across the league. Only the implied total has
          backtest support here (OURS uses it); scaling by ALLOWED made projections worse. The rest are
          context, untested.
        </span>
        <span className="text-[11px] text-dp-muted leading-relaxed flex-1 min-w-[260px]">
          Each usage cell is a count over the weeks he played, then its share. RUSH is carries ÷ team
          rush attempts, TARGET is targets ÷ team pass attempts, TOUCH is (carries + receptions) ÷
          (team rush + pass attempts) — attempts, not plays: they exclude sacks and include kneels. RZ
          RUSH and RZ TGT are the same inside the opponent&rsquo;s 20: red-zone carries ÷ team red-zone
          rush attempts, red-zone targets ÷ team red-zone pass attempts. SNAP is{' '}
          <span className="font-dp-mono text-dp-text-4">off_snp</span> ÷ that player&rsquo;s own{' '}
          <span className="font-dp-mono text-dp-text-4">tm_off_snp</span>; the grey line beneath is{' '}
          {lastSeason ?? 'last season'}. All live and weekly from the Sleeper stats endpoint. Under
          SNAP, and under TARGET for a WR or TE and RUSH for an RB, a small grey trend shows that
          share week by week on a 0–100% scale, on the same week slots as{' '}
          {thisSeason ?? 'this season'} WEEKS: a red × below the baseline is a week he did not play, a small hollow circle below it a bye,
          a dashed slot a week that did not load or a game with no share recorded, a short stub a real
          zero. TD is his rushing + receiving touchdowns over the weeks he played, then their share of his
          team&rsquo;s rushing + receiving touchdowns in those weeks (a QB: passing + rushing touchdowns,
          count only) &mdash; noisy on small samples, so read the count beside it. A coloured share is how
          it ranks among this league&rsquo;s starters at his position this season, each compared on his own
          season share over the weeks he played: light green the top, dark purple the bottom, the same
          scale as {thisSeason ?? 'this season'}{' '}
          WEEKS. A share stays uncoloured until he has played {USAGE_POOL_MIN_WEEKS}{' '}
          games and at least {USAGE_POOL_MIN_PLAYERS}{' '}
          league starters at his position have that share; a share that does not apply to his position
          reads —.
        </span>
        <span className="text-[11px] text-dp-muted leading-relaxed flex-1 min-w-[260px]">
          {thisSeason ?? 'This season'} WEEKS has one bar per completed week: height is his points that
          week on one scale for every player at his position (full height is a top-5% week among this
          league&rsquo;s starters there), colour is how that week ranked among this league&rsquo;s
          starters at his position — the same scale and cut-offs as the season grid below. A red × below
          the baseline is a week he did not play, a small hollow circle below it a bye, a dashed slot a week that did
          not load.
        </span>
        <span className="text-[11px] text-dp-muted leading-relaxed flex-1 min-w-[260px]">
          Under each name: position rank last season and this season, and overall rank this season
          among QB, RB, WR and TE — each by total points, then by points per game (/g; at least {PPG_RANK_MIN_GAMES}{' '}
          games, fewer until someone at the position has played {PPG_RANK_MIN_GAMES}), in this league&rsquo;s
          scoring (the same basis as My Team&rsquo;s position ranks). Beside the team, his spot on
          Sleeper&rsquo;s current depth chart at his position (WR2 is his team&rsquo;s second WR) &mdash; it
          can change week to week and may be up to a day old. BACKUP marks a player listed second or lower on his
          NFL depth chart (for a QB, unless the one above him is listed out, so he starts this week) &mdash; for WR and TE only while his snap share this season is under 50%,
          since Sleeper lists receivers by side.
        </span>
        <span className="text-[11px] text-dp-muted leading-relaxed flex-1 min-w-[260px]">
          OURS is a stand-in, not a model: our season projection (rest of season once this
          season&rsquo;s games count), moved by half the percentage difference between this
          week&rsquo;s Vegas implied team total and his team&rsquo;s average implied total in earlier
          weeks. In a 2024&ndash;25 backtest (weeks 5&ndash;18) that nudge beat no nudge by under 1%,
          scaling fully by ALLOWED / G made it worse (so ALLOWED / G is shown but not used), and Sleeper&rsquo;s
          PROJ was 2&ndash;4% more accurate. A quarterback counts only if he is his
          team&rsquo;s starter this week &mdash; the top QB on Sleeper&rsquo;s depth chart not listed
          out &mdash; and is then valued at his starter rate rather than his rest-of-season average,
          which assumes he may not start every game. Other QBs are blank. Blank when any input is missing; OUT when Sleeper lists
          him out. The implied total it uses is in the IMPLIED column.
        </span>
        <span className="text-[11px] text-dp-muted leading-relaxed flex-1 min-w-[260px]">
          Lineup flags compare Sleeper&rsquo;s weekly projection (PROJ) only: a flag marks a starter
          when a bench player eligible for that slot projects higher, or when the starter is on a
          bye, listed Doubtful or worse, or has no PROJ while an eligible bench player has one. OURS
          is shown beside it, and whether the two agree. A &ldquo;two moves&rdquo; flag is the same
          comparison when it only works if one starter changes slots first (e.g. a WR in FLEX moves
          to WR so a bench RB can take FLEX); only one such move is checked. A bench player can
          appear in more than one flag. Nothing is swapped, reordered or recommended.
        </span>
      </div>
      </details>
    </div>
  )
}
