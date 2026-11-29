import { useCallback, useEffect, useMemo, useState } from 'react'
import { PlayerCell, ClickableRow, DeltaCell, PageEyebrow } from '../dp/cells'
import { WeeklyStrip, WEEKS_STRIP_TITLE } from '../dp/WeeklyStrip'
import { WeekSlot, WEEK_SLOT_GAP } from '../dp/WeekSlot'
import { depthLabel } from '../../utils/depthLabel'
import { buildStripsFromWeeklyResult } from '../../utils/weeklySeasonGrid'
import { FrozenScroll } from '../dp/FrozenScroll'
import {
  FROZEN_SLOT_W, FROZEN_SLOT_INNER, FROZEN_FIRST, FROZEN_SECOND, FROZEN_ROW_HOVER, FROZEN_EDGE, FROZEN_POPOVER_LIFT,
  PLAYER_CELL_PHONE_CAP,
} from '../dp/frozen'
import { DefinitionPopover } from '../dp/DefinitionPopover'
import { TwoYearRankCell, AgeCautionMarker } from '../dp/TwoYearRank'
import { buildTwoYearRanks, ageCaution, cautionAge } from '../../utils/twoYearBaseline'
import { deriveLiveSeasons, reconstructPickOwnership } from '../../utils/tradedPicks'
import { pickPrice } from '../../utils/ktcPicks'
import {
  buildLeagueLineups, buildPositionLadders, buildSlotMedians, startingBar, buildWeakestSlots, lineupStanding,
  attachLiveSlotComparison,
} from '../../utils/lineup'
import { rankPositionSeason } from '../../utils/seasonRanks'
import { seasonPhase } from '../../utils/seasonPhase'
import { rankDual, seasonLinesFromCareer, PPG_RANK_MIN_GAMES } from '../../utils/weeklyRanks'
import { RankPair } from '../dp/RankPair'
import { buildInSeasonUsage, buildLiveWeeklyUsage } from '../../utils/portfolioUsage'
import { playedWeeklyMapsFromResult } from '../../utils/weeklyUsage'
import { scaleCss, scaleInk } from '../../utils/percentileColour'
import { USAGE_POOL_MIN_PLAYERS, USAGE_POOL_MIN_WEEKS } from '../../utils/usagePercentiles'
import { seasonsWithoutWeekTeams } from '../../utils/marketWeekly'
import { buildAvailabilityGrid, STATUS_LABEL } from '../../utils/availabilityGrid'
import { deriveDataSeason, buildTeamMetricsTable, rankMetricsTable, lastWeekMargin } from '../../utils/environment'
import { buildFpaTable, rankFpaTable } from '../../utils/opponentStrength'
import { buildSosTable } from '../../utils/strengthOfSchedule'
import { buildDefencesAhead, buildDefenceFailedWeeks } from '../../utils/defencesAhead'
import { buildRegWeekIndex, buildTeamRecords } from '../../utils/weeklySchedule'
import { buildTeamPrimaryPassers } from '../../utils/qbSeason'
import { computeSeasonEfficiency } from '../../utils/seasonEfficiency'
import { describeGameScript, gameScriptFit } from '../../utils/gameScript'
import { normalizeTeamForSchedule } from '../../utils/nflStats'
import { teamName } from '../../utils/nflTeamNames'
import { compareNullsLast } from '../../utils/sortUtils'
import { LeagueLadders } from './LeagueLadders'
import { WeakestSlots } from './WeakestSlots'
import { TeamOffences } from './TeamOffences'
import { DefencesAhead } from './DefencesAhead'
import { slotLabel } from './slotLabel'
import { TH_CLASS, DIVIDER } from './tableClasses'
import { injuryShort, OUT_STATUSES } from '../../utils/injuryStatus'

// My Team (src/components/portfolio/Portfolio.jsx) — Portfolio Slice B. The /portfolio screen:
// header (title, meta line, summary sentence, three lineup tiles), Starting ten (this league's
// best-scoring lineup by projected points) and Bench (everyone else, plus draft-pick holdings).
// View-layer only — nothing here feeds `playerRows`, projections or the dynasty score.
//
// Picks (dp-v2 Slice 7 lineage) — reconstructed ownership + KTC pricing, unchanged from the prior
// Portfolio screen. They render in their own "Draft picks" block under the Bench (no lineup concept —
// picks are never starters, and the player columns mean nothing for them).
//
// In season (myteam-m1-live-season.md) usage reads the live season through Market's games-played share
// (portfolioUsage.js), offences read the live season's teamcontext/gamelogs (dataSeason as the captioned
// fallback), and the header sentence is factual (so far, then ROS) — no projection-only verdict. Out of season
// the header sentence is last season, our projection, then last season's per-position ranks, and SHARE/SNAP read
// the same games-played share (portfolioUsage.js, prior line only). In season
// (from week 1) a Defences ahead card follows the offences table: this week's opponent per starting-ten
// player and the rest of the REG schedule (myteam-m2b-defences-ahead.md). In season the Starting ten and
// Bench carry /week's weekly score strip (M3); Defences ahead and Weakest slots use the shared PlayerCell.
// Starting ten and Bench show every column at once — no column views (myteam-single-table.md).

const VS_MEDIAN_FAR_BELOW = -4
const BENCH_COLLAPSED_ROWS = 10
const EMPTY_FACTS = { last: null, posRank: null, weeks: null, played: null, missed: null, share: null, snap: null, role: null, status: null, soFar: null, ros: null, usage: null, liveUsage: null }

const INJURY_CLAUSES = [
  ['Questionable', n => `${n} questionable now`],
  ['Doubtful', n => `${n} doubtful now`],
  ['Out', n => `${n} out now`],
  ['IR', n => `${n} on IR now`],
  ['PUP', n => `${n} on PUP now`],
  ['Sus', n => `${n} suspended now`],
]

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

// Pick holdings (dp-v2 Slice 7 §4/§7) — the ASSET-column analogue of PlayerCell. A pick carries
// no position/age/team, so it gets its own small cell rather than forcing PlayerCell to grow
// optional fields for a shape it was never meant to describe.
function PickCell({ row }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="font-dp-mono text-[10px] w-[26px] text-center py-0.5 rounded bg-dp-chip text-dp-text-3 shrink-0">
        PICK
      </span>
      <div className="min-w-0">
        <div className="font-semibold text-dp-text truncate">{row.season} {ordinal(row.round)}</div>
        <div className="text-[11px] text-dp-muted truncate">
          {row.tradedFromName ? `via ${row.tradedFromName}` : 'own pick'}
        </div>
      </div>
    </div>
  )
}

// The Early–Late range (§7) — three tier prices for ONE asset, not a league percentile
// distribution. Deliberately carried in `gloss`/`field`, never `percentiles` (that prop is
// `{p10,p50,p90,subject}` and DefinitionPopover would render a subject marker that means nothing
// for three tiers of one pick).
function PickValueCell({ row, maxOwnedKtc }) {
  if (row.ktcValue == null) {
    return (
      // PROVISIONAL(no-data): this pick's value · KTC's snapshot has no row for round 5+ ·
      // nothing will — KTC prices rounds 1–4 only.
      <span className="text-dp-muted text-xs block text-right" title="KTC prices rounds 1–4 only">—</span>
    )
  }
  const gloss = `Early ${row.earlyPrice != null ? row.earlyPrice.toLocaleString() : '—'}`
    + ` · Mid ${row.ktcValue.toLocaleString()}`
    + ` · Late ${row.latePrice != null ? row.latePrice.toLocaleString() : '—'}`
    + ' — priced at Mid'
  return (
    <DefinitionPopover
      term={`${row.season} ${ordinal(row.round)}`}
      gloss={gloss}
      field={`KTC "${row.season} Mid ${ordinal(row.round)}" — untraded picks price at Mid`}
    >
      <div className="flex items-center gap-2.5 justify-end">
        <div className="flex-1 h-1.5 rounded-[3px] bg-dp-border-row overflow-hidden">
          <div className="h-1.5 rounded-[3px] bg-dp-up" style={{ width: `${Math.max(0, Math.min(100, (row.ktcValue / maxOwnedKtc) * 100))}%` }} />
        </div>
        <span className="font-dp-mono text-xs text-dp-text w-[46px] text-right">{row.ktcValue.toLocaleString()}</span>
      </div>
    </DefinitionPopover>
  )
}

// §4.4 — shared cell renderers. Each renders "—" for null.
function PpgPairCell({ last, proj, scaleMax }) {
  const barWidth = v => (v == null || v <= 0 ? 0 : Math.min(100, (v / scaleMax) * 100))
  return (
    <div className="w-[130px]">
      <div className="flex items-center gap-1.5">
        <div className="flex-1 h-1.5 rounded-[3px] bg-dp-border-row overflow-hidden">
          <div className="h-1.5 rounded-[3px] bg-dp-slate" style={{ width: `${barWidth(last)}%` }} />
        </div>
        <span className="font-dp-mono text-[10.5px] text-dp-text-5 w-[30px] text-right">
          {last != null ? last.toFixed(1) : '—'}
        </span>
      </div>
      <div className="flex items-center gap-1.5 mt-0.5">
        <div className="flex-1 h-1.5 rounded-[3px] bg-dp-border-row overflow-hidden">
          <div className="h-1.5 rounded-[3px] bg-dp-up" style={{ width: `${barWidth(proj)}%` }} />
        </div>
        <span className="font-dp-mono text-[13px] font-semibold text-dp-text w-[34px] text-right">
          {proj != null ? proj.toFixed(1) : '—'}
        </span>
      </div>
    </div>
  )
}

// Out of season GAMES: dataSeason's weeks in the shared week marks (dp/WeekSlot.jsx) — a played week is a
// bar above the baseline (uniform height: the row carries no per-week points), a did-not-play week a red ×
// below it, a bye a hollow circle below it, and 'X' (no game recorded — a stored bye in seasons written
// before 'B' existed, availabilityGrid.js) a dashed baseline.
const GAME_SLOT_KIND = { P: 'played', D: 'dnp', B: 'bye', X: 'unknown' }
const GAME_SLOT_W = 5
const GAME_SLOT_TRACK = 12
function GamesStripCell({ weeks, played, missed }) {
  if (weeks === null) return <span className="text-dp-muted">—</span>
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-end" style={{ gap: WEEK_SLOT_GAP }}>
        {weeks.map((code, i) => (
          <WeekSlot
            key={i}
            kind={GAME_SLOT_KIND[code]}
            width={GAME_SLOT_W}
            trackH={GAME_SLOT_TRACK}
            barHeight={GAME_SLOT_TRACK}
            barClassName="bg-dp-slate-2"
            data-testid="games-slot"
            data-code={code}
            title={`WK ${i + 1} · ${STATUS_LABEL[code]}`}
          />
        ))}
      </div>
      <span className="font-dp-mono text-[10.5px] text-dp-text-5">{played}/{played + missed}</span>
    </div>
  )
}

// P5b — a season's per-game line: PPG over the rank pair (total points · per game) and, for the live
// season, games played. "—" only when all three are missing.
function SeasonLineCell({ ppg, posRank, games = null }) {
  if (ppg == null && posRank == null && games == null) return <span className="text-dp-muted">—</span>
  const gamesText = games != null ? `${games} G` : null
  return (
    <div className="text-right">
      <div className="font-dp-mono text-[12px] text-dp-text">{ppg != null ? ppg.toFixed(1) : '—'}</div>
      {(posRank || gamesText) && (
        <div className="font-dp-mono text-[10.5px] text-dp-text-5 whitespace-nowrap">
          {posRank && <RankPair {...posRank} />}{posRank && gamesText && ' · '}{gamesText}
        </div>
      )}
    </div>
  )
}

// ROS (D4/D5): the scored projection; this season's share of the estimate is model mechanics, so it sits
// in a per-cell popover. The popover is wrapped so opening it never fires ClickableRow's onOpen (the
// TwoYearRank.jsx precedent); only Enter/Space are stopped on keydown, so Escape still reaches
// DefinitionPopover's document listener.
const stop = e => e.stopPropagation()
const stopActivate = e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation() }

function RosCell({ ros }) {
  if (ros == null) return <span className="text-dp-muted">—</span>
  return (
    <span onClick={stop} onKeyDown={stopActivate}>
      <DefinitionPopover
        term="Rest of season"
        gloss={`${Math.round(ros.weight * 100)}% of this estimate comes from this season's games; the rest is the preseason projection.`}
      >
        <span className="font-dp-mono text-[15px] font-semibold text-dp-text whitespace-nowrap">{ros.value.toFixed(1)}</span>
      </DefinitionPopover>
    </span>
  )
}

// In-season SHARE / SNAP: /week's season-so-far share, coloured by league-starter rank like /week's usage
// cells (LineupTable.jsx UsageCell); SNAP keeps the prior season's value in grey beneath (D6), uncoloured.
const pctText = v => `${Math.round(v * 100)}%`
function UsageStackCell({ main, pct = null, sub = null, subSeason = null }) {
  return (
    <div>
      <div>
        {main == null
          // PROVISIONAL(no-data): in-season SHARE/SNAP main value absent · App's live weekly rows not yet a complete load of the live season (or no share for this position) · loadDefenceWeeklyRows resolving complete for the live season
          ? <span className="text-dp-muted">—</span>
          : (
          // PROVISIONAL(no-data): uncoloured usage share · pool below USAGE_POOL_MIN_PLAYERS or row below USAGE_POOL_MIN_WEEKS (usagePercentiles.js) · more completed weeks
          <span
            data-testid="usage-share"
            data-pct={pct != null ? Math.round(pct * 100) : undefined}
            className={`rounded-[3px] px-1 ${pct != null ? '' : 'text-dp-muted'}`}
            style={pct != null ? { backgroundColor: scaleCss(pct), color: scaleInk(pct) } : undefined}
          >{pctText(main)}</span>
        )}
      </div>
      {sub != null && <div data-testid="prior-share" className="font-dp-mono text-[10.5px] text-dp-text-5">{`${subSeason} ${pctText(sub)}`}</div>}
    </div>
  )
}

// In-season WEEKS (M3 §2.2): the live season's weekly score strip, the prior season's played/total in grey beneath.
function LiveWeeksCell({ strip, position, percentileBasis, prior, priorSeason }) {
  return (
    <div>
      {strip == null
        // PROVISIONAL(no-data): in-season WEEKS strip absent · App's live weekly rows not yet a complete load of the live season (or this player has no strip entry) · loadDefenceWeeklyRows resolving complete for the live season
        ? <span className="text-dp-muted">—</span>
        : <WeeklyStrip cells={strip.cells} position={strip.position ?? position} percentileBasis={percentileBasis} />}
      {prior?.weeks != null && (
        <div className="font-dp-mono text-[10.5px] text-dp-text-5">{`${priorSeason} ${prior.played}/${prior.played + prior.missed}`}</div>
      )}
    </div>
  )
}

function PctCell({ value }) {
  if (value == null) return <span className="text-dp-muted">—</span>
  return <>{Math.round(value * 100)}%</>
}

function StatusCell({ status }) {
  if (status == null) return <span className="text-dp-muted">—</span>
  const text = injuryShort(status.status)
    + (status.bodyPart ? ` · ${status.bodyPart.toUpperCase()}` : '')
  return (
    <span className="font-dp-mono text-[10px] tracking-[0.04em] rounded px-1.5 py-0.5 text-dp-down-text bg-dp-down-bg">
      {text}
    </span>
  )
}

// GAME SCRIPT (Slice D): the team's margin/PROE descriptor, coloured by whether it suits THIS
// player's position (gameScriptFit) — blue suits, amber works against, neutral is a split script.
function ScriptCell({ script, position }) {
  if (script?.label == null) return <span className="text-dp-muted">—</span>
  const fit = gameScriptFit(script, position)
  const cls = fit === 'good' ? 'text-dp-up-text' : fit === 'bad' ? 'text-dp-down-text' : 'text-dp-text-5'
  return <span className={`text-[11px] ${cls}`}>{script.label}</span>
}

function KtcCell({ value }) {
  if (value == null) return <span className="text-dp-muted text-right block">—</span>
  return <span className="font-dp-mono text-dp-muted text-right block">{value.toLocaleString()}</span>
}

function VsMedianCell({ proj, bar }) {
  if (proj == null || bar == null) return <span className="text-dp-muted">—</span>
  const g = proj - bar.median
  const text = `${g >= 0 ? '+' : '−'}${Math.abs(g).toFixed(1)} vs ${slotLabel(bar.slot)}`
  const cls = g >= 0 ? 'text-dp-up-text' : g <= VS_MEDIAN_FAR_BELOW ? 'text-dp-down-text' : 'text-dp-muted'
  return <span className={cls}>{text}</span>
}

function formatScoring(rec) {
  if (rec === 1) return 'PPR'
  if (rec === 0.5) return 'half-PPR'
  if (rec === 0) return 'standard'
  if (Number.isFinite(rec)) return `${rec}-PPR`
  return null
}

export function Portfolio({
  playerRows = [], loaded = false, rosterTeams = [], seasonProjections = null,
  myTeamName = null, onOpenPlayerDetail = () => {},
  tradedPicks = null, ktcPickTable = null, firstLiveDraftSeason = null, draftRounds = null,
  careerStats = null, playerMap = null,
  rosterPositions = [], scoringSettings = null, leagueName = null,
  teamContextByYear = null, gameLogsByYear = null, nflScheduleByYear = null,
  defenceAllowed = null, nflState = null, liveSeasonTotals = null, onNeedGameLogSeason = null,
  percentileBasis = null, liveWeeklyRows = null, starterWeeks = [],
}) {
  // §1 — ownership is the whole screen's filter, derived once.
  const ownedRows = useMemo(
    () => (myTeamName == null ? [] : (playerRows ?? []).filter(r => r.ownerTeamName === myTeamName)),
    [playerRows, myTeamName]
  )

  // ── Pick ownership, league-wide (every roster, not just mine) ────────────────────────────
  const liveSeasons = useMemo(
    () => deriveLiveSeasons(firstLiveDraftSeason, ktcPickTable),
    [firstLiveDraftSeason, ktcPickTable]
  )
  const allPickOwnership = useMemo(
    () => reconstructPickOwnership({ rosterTeams, tradedPicks, liveSeasons, draftRounds }),
    [rosterTeams, tradedPicks, liveSeasons, draftRounds]
  )
  const rosterNameById = useMemo(
    () => new Map(rosterTeams.map(t => [t.rosterId, t.teamName])),
    [rosterTeams]
  )
  const myRosterId = useMemo(
    () => rosterTeams.find(t => t.teamName === myTeamName)?.rosterId ?? null,
    [rosterTeams, myTeamName]
  )
  const myPickRows = useMemo(() => {
    if (myRosterId == null) return []
    return allPickOwnership
      .filter(p => p.ownerRosterId === myRosterId)
      .map(p => {
        const tradedFromName = p.originalRosterId !== p.ownerRosterId
          ? (rosterNameById.get(p.originalRosterId) ?? null)
          : null
        return {
          kind: 'pick',
          // originalRosterId, not just (season, round) — a roster can own more than one pick in
          // the same round (e.g. two acquired 2nd-rounders), and (season, round) alone would
          // collide both a React key and this row's own data-testid.
          id: `pick-${p.season}-${p.round}-${p.originalRosterId}`,
          season: p.season,
          round: p.round,
          tradedFromName,
          full_name: `${p.season} ${ordinal(p.round)}`,
          ktcValue: pickPrice(ktcPickTable, p.season, p.round, 'Mid'),
          earlyPrice: pickPrice(ktcPickTable, p.season, p.round, 'Early'),
          latePrice: pickPrice(ktcPickTable, p.season, p.round, 'Late'),
          age: null,
        }
      })
  }, [allPickOwnership, myRosterId, rosterNameById, ktcPickTable])

  const myPricedPickRows = useMemo(() => myPickRows.filter(p => p.ktcValue != null), [myPickRows])

  // ── §4.2 — derived data ───────────────────────────────────────────────────────────────────
  const dataSeason = useMemo(() => deriveDataSeason(careerStats), [careerStats])
  const projSeason = dataSeason != null ? dataSeason + 1 : null

  // P5b — the shared season-phase rule picks the tables' layout (seasonPhase.js). `now` only matters
  // for an `off` payload (the pre-rollover window, D5).
  const phase = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity -- read only for season_type 'off'; recomputed per nflState
    const now = Date.now()
    return seasonPhase(nflState, { now })
  }, [nflState])
  const inSeasonLayout = phase?.lead === 'current-plus-ros'
  const phaseLiveSeason = phase?.liveSeason ?? null
  // D4 — the same field WeekView reads; WEEK MARGIN uses the latest REG week <= currentWeek - 1.
  const currentWeek = nflState?.week ?? 0
  // App passes the live file only when usableLiveSeason holds; the season match is belt and braces.
  const liveRows = liveSeasonTotals != null && liveSeasonTotals.season === phaseLiveSeason
    ? (liveSeasonTotals.players ?? null) : null
  // post / pre-rollover: the season just played is not in careerStats yet (D5).
  const seasonLag = phase != null && !inSeasonLayout && dataSeason != null && phase.lastCompleteSeason > dataSeason

  const leagueLineups = useMemo(
    () => buildLeagueLineups({
      rosterTeams, careerStats, seasonProjections, rosterPositions, season: dataSeason,
      liveRows: inSeasonLayout ? liveRows : null,
    }),
    [rosterTeams, careerStats, seasonProjections, rosterPositions, dataSeason, inSeasonLayout, liveRows]
  )
  const ladders = useMemo(() => buildPositionLadders(leagueLineups, myRosterId), [leagueLineups, myRosterId])
  const ladderBy = useMemo(() => Object.fromEntries(ladders.map(l => [l.pos, l])), [ladders])
  const teamCount = leagueLineups.length

  const slotMedians = useMemo(() => buildSlotMedians(leagueLineups, 'proj'), [leagueLineups])
  const myLineup = useMemo(
    () => leagueLineups.find(l => l.rosterId === myRosterId)?.proj ?? null,
    [leagueLineups, myRosterId]
  )
  const weakestSlots = useMemo(() => buildWeakestSlots(leagueLineups, myRosterId), [leagueLineups, myRosterId])
  const weakestRows = useMemo(
    () => (inSeasonLayout ? attachLiveSlotComparison(weakestSlots, leagueLineups, myRosterId, liveRows) : weakestSlots),
    [inSeasonLayout, weakestSlots, leagueLineups, myRosterId, liveRows]
  )

  // View-only two-year-average rank (S3/S4a baseline B2): league-wide pool, never the roster alone.
  const twoYearRanks = useMemo(() => buildTwoYearRanks(playerRows, careerStats, playerMap), [playerRows, careerStats, playerMap])
  const ageMarkerFor = row => {
    const kind = ageCaution(row, playerMap?.[row.player_id], careerStats)
    return kind ? <AgeCautionMarker kind={kind} ageSource={cautionAge(playerMap?.[row.player_id], careerStats)?.source ?? null} /> : undefined
  }

  const rowById = useMemo(() => new Map(ownedRows.map(r => [r.player_id, r])), [ownedRows])

  const rankByPos = useMemo(() => {
    if (careerStats == null || playerMap == null || dataSeason == null) return {}
    const seasonData = careerStats[dataSeason]
    if (seasonData == null) return {}
    const out = {}
    for (const pos of ['QB', 'RB', 'WR', 'TE']) out[pos] = rankPositionSeason(seasonData, playerMap, pos)
    return out
  }, [careerStats, playerMap, dataSeason])

  // D2 — position rank by total league-scored points with the per-game rank beside it (weeklyRanks.js's
  // rankDual, /week's basis)
  const lastRanks = useMemo(
    () => (careerStats == null || dataSeason == null ? new Map()
      : rankDual(seasonLinesFromCareer(careerStats[dataSeason]), playerMap)),
    [careerStats, dataSeason, playerMap]
  )
  const liveRanks = useMemo(
    () => (liveRows == null ? new Map() : rankDual(seasonLinesFromCareer(liveRows), playerMap)),
    [liveRows, playerMap]
  )

  // Starters ∪ owned players: the id set both the facts map and the in-season usage lines cover.
  const factIds = useMemo(() => {
    const ids = new Set()
    if (myLineup) for (const s of myLineup.slots) { if (s.player_id != null) ids.add(s.player_id) }
    for (const r of ownedRows) ids.add(r.player_id)
    return ids
  }, [myLineup, ownedRows])

  // Live gamelogs give each played week its team (traded players' shares); like Market's Usage view, the
  // window stats rebuild once, when the live season's file has settled, not once per arriving file.
  const shareLogs = useMemo(
    () => (inSeasonLayout && gameLogsByYear?.[phaseLiveSeason] !== undefined ? gameLogsByYear : null),
    [inSeasonLayout, phaseLiveSeason, gameLogsByYear]
  )
  const inSeasonUsage = useMemo(
    () => (inSeasonLayout
      ? buildInSeasonUsage({ ids: factIds, liveRows, liveSeason: phaseLiveSeason, careerStats, dataSeason, playerMap, gameLogsByYear: shareLogs })
      : null),
    [inSeasonLayout, factIds, liveRows, phaseLiveSeason, careerStats, dataSeason, playerMap, shareLogs]
  )

  // In season SHARE/SNAP show /week's own usage and its league-starter colour (myteam-single-table.md §2):
  // App's live weekly rows — the same Sleeper rows /week reads — over weeks before the current one.
  // PROVISIONAL(no-data): in-season SHARE/SNAP main value absent · App's live weekly rows not yet a complete load of the live season · loadDefenceWeeklyRows resolving complete for the live season
  const liveUsageMaps = useMemo(
    () => (inSeasonLayout ? playedWeeklyMapsFromResult(liveWeeklyRows, phaseLiveSeason, currentWeek) : null),
    [inSeasonLayout, liveWeeklyRows, phaseLiveSeason, currentWeek]
  )
  const liveWeeklyUsage = useMemo(
    () => buildLiveWeeklyUsage({ ids: factIds, playedWeeklyMaps: liveUsageMaps, starterWeeks, playerMap }),
    [factIds, liveUsageMaps, starterWeeks, playerMap]
  )

  // Out of season SHARE/SNAP are the dataSeason line in-season shows in grey: Market's games-played share.
  const priorShareLogs = useMemo(
    () => (!inSeasonLayout && gameLogsByYear?.[dataSeason] !== undefined ? gameLogsByYear : null),
    [inSeasonLayout, dataSeason, gameLogsByYear]
  )
  const outOfSeasonUsage = useMemo(
    () => (!inSeasonLayout
      ? buildInSeasonUsage({ ids: factIds, liveRows: null, liveSeason: null, careerStats, dataSeason, playerMap, gameLogsByYear: priorShareLogs })
      : null),
    [inSeasonLayout, factIds, careerStats, dataSeason, playerMap, priorShareLogs]
  )

  // In season, My Team asks for the live season's gamelogs (QB column, week teams for the shares) through
  // App's on-demand loader — Market's precedent. No state write here, so no `cancelled` flag.
  useEffect(() => {
    if (inSeasonLayout && Number.isInteger(phaseLiveSeason) && phaseLiveSeason !== dataSeason
      && gameLogsByYear?.[phaseLiveSeason] === undefined && onNeedGameLogSeason) {
      onNeedGameLogSeason(phaseLiveSeason)
    }
  }, [inSeasonLayout, phaseLiveSeason, dataSeason, gameLogsByYear, onNeedGameLogSeason])

  const playerFactsById = useMemo(() => {
    const ids = factIds

    const map = new Map()
    for (const id of ids) {
      const row = rowById.get(id)
      const position = row?.position ?? myLineup?.slots.find(s => s.player_id === id)?.position ?? null

      const last = rankByPos[position]?.get(id)?.ppg ?? null
      const pair = (r) => (r?.posRank != null && position ? { prefix: position, rank: r.posRank, rankPpg: r.posRankPpg ?? null } : null)
      const posRank = pair(lastRanks.get(id))

      let soFar = null, ros = null
      if (liveRows != null) {
        const live = liveRows[id] ?? null
        soFar = {
          games: Number.isFinite(live?.gamesPlayed) ? live.gamesPlayed : null,
          ppg: live?.gamesPlayed > 0 && Number.isFinite(live.fantasyPoints) ? live.fantasyPoints / live.gamesPlayed : null,
          posRank: pair(liveRanks.get(id)),
        }
        const proj = seasonProjections?.[id]
        const ins = proj?.inSeason
        if (ins && Number.isFinite(proj.projectedPPG) && Number.isFinite(ins.ros?.weight)) {
          ros = {
            value: proj.projectedPPG,
            weight: ins.ros.weight,
            delta: Number.isFinite(ins.ros.value) && Number.isFinite(ins.ros.prior) ? ins.ros.value - ins.ros.prior : null,
          }
        }
      }

      let weeks = null, played = null, missed = null
      if (careerStats?.[dataSeason]?.[id] !== undefined && dataSeason != null) {
        weeks = buildAvailabilityGrid(careerStats, id, [dataSeason]).rows[0].weeks
        played = weeks.filter(w => w === 'P').length
        missed = weeks.filter(w => w === 'D').length
      }

      const prior = outOfSeasonUsage?.get(id)?.prior ?? null
      const share = prior?.share ?? null
      const snap = prior?.snap ?? null

      const p = playerMap?.[id]
      const role = depthLabel(p?.position, p?.depth_chart_position, p?.depth_chart_order)
      const status = p?.injury_status ? { status: p.injury_status, bodyPart: p.injury_body_part ?? null } : null

      map.set(id, { last, posRank, weeks, played, missed, share, snap, role, status, soFar, ros, usage: inSeasonUsage?.get(id) ?? null, liveUsage: liveWeeklyUsage.get(id) ?? null })
    }
    return map
  }, [factIds, rowById, myLineup, rankByPos, lastRanks, liveRows, liveRanks, seasonProjections, careerStats, dataSeason, outOfSeasonUsage, playerMap, inSeasonUsage, liveWeeklyUsage])

  const factsFor = useCallback(id => playerFactsById.get(id) ?? EMPTY_FACTS, [playerFactsById])

  // §3.6 — live file usable but no Starting-ten player carries an in-season record (empty slots excluded).
  const rosMissing = inSeasonLayout && liveRows != null
    && !(myLineup?.slots ?? []).some(s => s.player_id != null && factsFor(s.player_id).ros != null)

  // L1 — the tiles' in-season state. ROS tile only where the Starting ten shows ROS (D2).
  const rosTileReady = inSeasonLayout && liveRows != null && !rosMissing
  const liveStanding = useMemo(
    () => (inSeasonLayout && liveRows != null ? lineupStanding(leagueLineups, 'live', myRosterId) : null),
    [inSeasonLayout, liveRows, leagueLineups, myRosterId]
  )

  // PROVISIONAL(heuristic): out-of-season SHARE credits a week to the season team when that season's gamelogs are not complete · makeWeekTeam's fallback · complete gamelogs for dataSeason
  const priorUnsplitClause = !inSeasonLayout && seasonsWithoutWeekTeams([dataSeason], priorShareLogs).length > 0 ? ` Mid-season team changes are not split for ${dataSeason}.` : ''

  // ── Slice D — team offences ────────────────────────────────────────────────────────────────
  // Gated on the loader's own `complete` flag, never key presence (CLAUDE.md loader rule).
  // In season the live season's file is used once it is `complete`; until then (or when it never arrives)
  // dataSeason's file is shown with a caption (myteam-m1-live-season.md §1).
  const liveTc = inSeasonLayout ? teamContextByYear?.[phaseLiveSeason] : null
  const offenceSeason = liveTc?.complete ? phaseLiveSeason : dataSeason
  const offenceFallback = inSeasonLayout && !liveTc?.complete
  const offenceLive = inSeasonLayout && offenceSeason === phaseLiveSeason
  const tcForSeason = teamContextByYear?.[offenceSeason]
  const teamMetrics = useMemo(
    () => (tcForSeason?.complete ? buildTeamMetricsTable(tcForSeason) : {}),
    [tcForSeason]
  )
  // Ranks over the SAME metrics object — not buildLeagueRankTable, which would run a second
  // computeTeamSeasonMetrics pass over all 32 teams for one render.
  const teamRanks = useMemo(
    () => rankMetricsTable(teamMetrics, ['pointsPerGame', 'epaPerPlay', 'proe', 'defEpaPerPlay', 'pace']),
    [teamMetrics]
  )
  const scriptByTeam = useMemo(
    () => Object.fromEntries(
      Object.entries(teamMetrics).map(([team, m]) => [team, describeGameScript(m.marginPerGame, m.proe)])
    ),
    [teamMetrics]
  )

  // Same source as Teams.jsx: App.jsx's `defenceAllowed` (Sleeper weekly stat rows, league-scored).
  const currentSeason = defenceAllowed?.current?.season ?? null
  const sosSeason = projSeason
  const priorAllowed = defenceAllowed?.prior?.teams ?? null
  const currentAllowed = defenceAllowed?.current?.teams ?? null
  const priorAllowedSeason = defenceAllowed?.prior?.season ?? dataSeason
  const fpaTable = useMemo(
    () => buildFpaTable({ prior: priorAllowed, current: currentAllowed }),
    [priorAllowed, currentAllowed]
  )
  const fpaRanks = useMemo(() => rankFpaTable(fpaTable), [fpaTable])
  const sosTable = useMemo(() => {
    const sched = nflScheduleByYear?.[sosSeason]
    return buildSosTable(sched?.complete ? sched : null, fpaTable)
  }, [fpaTable, nflScheduleByYear, sosSeason])
  const sosRanks = useMemo(() => rankFpaTable(sosTable), [sosTable])

  // myteam-m2b-defences-ahead.md D1 — Defences ahead shows in season from week 1 (not `inSeasonLayout`,
  // which turns on only from week 2). The live season's schedule supplies this week's opponent and the
  // rest of the REG weeks (D5); records follow the hook's old two calls (D8).
  const defencesInSeason = phase?.phase === 'in-season' && currentWeek >= 1
  const liveSchedule = useMemo(() => {
    const e = defencesInSeason ? nflScheduleByYear?.[phaseLiveSeason] : null
    return e?.complete ? e : null
  }, [defencesInSeason, nflScheduleByYear, phaseLiveSeason])
  const liveScheduleIndex = useMemo(() => buildRegWeekIndex(liveSchedule), [liveSchedule])
  // M3 D1/D3 — the weekly score strip, in season only: /week's own cells from App's live weekly rows.
  const stripByPlayer = useMemo(() => {
    if (!inSeasonLayout) return null
    const players = [...factIds].map(id => {
      const row = rowById.get(id)
      const slot = myLineup?.slots.find(s => s.player_id === id)
      return { id, name: row?.full_name ?? slot?.name ?? null, team: row?.nfl_team ?? null, position: row?.position ?? slot?.position ?? null }
    })
    return buildStripsFromWeeklyResult({ players, weeklyResult: liveWeeklyRows, season: phaseLiveSeason, scheduleIndex: liveScheduleIndex, scoringSettings, currentWeek })
  }, [inSeasonLayout, factIds, rowById, myLineup, liveWeeklyRows, phaseLiveSeason, liveScheduleIndex, scoringSettings, currentWeek])
  const priorSchedule = useMemo(() => {
    const e = nflScheduleByYear?.[dataSeason]
    return e?.complete ? e : null
  }, [nflScheduleByYear, dataSeason])
  const priorRecords = useMemo(() => buildTeamRecords(priorSchedule), [priorSchedule])
  const currentRecords = useMemo(
    () => buildTeamRecords(liveSchedule, { throughWeek: Math.max(0, currentWeek - 1) }),
    [liveSchedule, currentWeek]
  )
  const defenceFailedWeeks = useMemo(() => buildDefenceFailedWeeks(defenceAllowed), [defenceAllowed])
  const defencesAhead = useMemo(
    () => (defencesInSeason
      ? buildDefencesAhead({
        slots: myLineup?.slots ?? [],
        teamOf: id => rowById.get(id)?.nfl_team ?? null,
        scheduleIndex: liveScheduleIndex,
        currentWeek,
        lastWeek: phase.regularWeeks,
        fpaTable, fpaRanks, priorAllowed, currentAllowed, priorRecords, currentRecords,
      })
      : null),
    [defencesInSeason, myLineup, rowById, liveScheduleIndex, currentWeek, phase, fpaTable, fpaRanks,
      priorAllowed, currentAllowed, priorRecords, currentRecords]
  )

  const primaryPassers = useMemo(
    () => buildTeamPrimaryPassers(gameLogsByYear?.[offenceSeason] ?? null),
    [gameLogsByYear, offenceSeason]
  )
  const efficiency = useMemo(
    () => computeSeasonEfficiency(gameLogsByYear?.[offenceSeason] ?? null, tcForSeason, offenceSeason),
    [gameLogsByYear, tcForSeason, offenceSeason]
  )
  // team → { playerId, epaPerAtt, rank }. epaPerAtt is computeSeasonEfficiency's (100-attempt floor);
  // a passer under the floor has a null EPA and therefore a null rank. Higher EPA = rank 1.
  const qbByTeam = useMemo(() => {
    const out = {}
    for (const [team, { playerId }] of Object.entries(primaryPassers)) {
      out[team] = { playerId, epaPerAtt: efficiency[playerId]?.epaPerAtt ?? null, rank: null }
    }
    Object.entries(out)
      .filter(([, q]) => q.epaPerAtt != null)
      .sort((a, b) => b[1].epaPerAtt - a[1].epaPerAtt)
      .forEach(([, q], i) => { q.rank = i + 1 })
    return out
  }, [primaryPassers, efficiency])

  // ── §4.3 header ────────────────────────────────────────────────────────────────────────────
  const metaParts = useMemo(() => {
    const parts = []
    // The fantasy team name, as /week's meta line shows it (not the Sleeper username).
    if (myTeamName != null) parts.push(myTeamName)
    if (leagueName != null) parts.push(leagueName)
    if (teamCount > 0) {
      const qbFormat = (rosterPositions ?? []).includes('SUPER_FLEX')
        ? 'superflex'
        : (rosterPositions ?? []).filter(s => s === 'QB').length >= 2
          ? '2QB'
          : '1QB'
      parts.push(`${teamCount}-team ${qbFormat}`)
    }
    const scoringPart = formatScoring(scoringSettings?.rec)
    if (scoringPart != null) parts.push(scoringPart)
    return parts
  }, [myTeamName, leagueName, teamCount, rosterPositions, scoringSettings])

  const f1 = v => v.toFixed(1)

  const summarySentence = useMemo(() => {
    const L = ladderBy.Lineup
    if (!L) return null

    if (inSeasonLayout) {
      // In season the sentence is factual: so far, then ROS, then the per-position so-far ranks. No
      // projection-only carry/weak-spot verdict, and never last season (myteam-m1-live-season.md §2).
      const hasSoFar = L.liveMine != null && L.liveRank != null
      const hasProj = L.projMine != null && L.projRank != null
      if (!hasSoFar && !hasProj) return null
      const parts = []
      if (hasSoFar) {
        parts.push('Your starting ten is scoring ')
        parts.push(<span key="liveMine" className="font-dp-mono font-semibold text-dp-text">{f1(L.liveMine)}</span>)
        parts.push(` points a week in ${phaseLiveSeason} so far, ${ordinal(L.liveRank)} of ${teamCount}.`)
      }
      if (hasProj) {
        const projSpan = <span key="projMine" className="font-dp-mono font-semibold text-dp-up-text">{f1(L.projMine)}</span>
        if (rosTileReady) {
          parts.push(hasSoFar ? ' Rest-of-season projection ' : "Your starting ten's rest-of-season projection is ")
          parts.push(projSpan)
          parts.push(hasSoFar ? `, ${ordinal(L.projRank)}.` : `, ${ordinal(L.projRank)} of ${teamCount}.`)
        } else {
          parts.push(hasSoFar ? ' Season projection ' : "Your starting ten's season projection is ")
          parts.push(projSpan)
          parts.push(hasSoFar ? ` for ${projSeason}, ${ordinal(L.projRank)}.` : ` for ${projSeason}, ${ordinal(L.projRank)} of ${teamCount}.`)
        }
      }
      const posGroups = ['QB', 'RB', 'WR', 'TE'].filter(g => ladderBy[g]?.liveRank != null)
      const byPos = posGroups.length > 0
        ? ` So far by position: ${posGroups.map(g => `${g} ${ordinal(ladderBy[g].liveRank)}`).join(', ')}.`
        : null
      return (
        <>
          {parts}
          {byPos}
        </>
      )
    }

    const s1Ready = L.lastMine != null && L.lastRank != null
    const s2Ready = L.projMine != null && L.projRank != null
    if (!s1Ready && !s2Ready) return null

    // Every literal text fragment below is a plain JS string, never bare JSX text — JSX collapses
    // and trims whitespace around line breaks, which would silently eat the spaces this sentence
    // depends on for an exact-text assertion.
    const parts = []
    if (s1Ready) {
      parts.push('Your starting ten scored ')
      parts.push(<span key="lastMine" className="font-dp-mono font-semibold text-dp-text">{f1(L.lastMine)}</span>)
      parts.push(` points a week last season, ${ordinal(L.lastRank)} of ${teamCount}.`)
    }
    if (s2Ready) {
      parts.push(s1Ready ? ' ' : '')
      parts.push(s1Ready ? 'Our projection: ' : 'Our projection for your starting ten is ')
      parts.push(<span key="projMine" className="font-dp-mono font-semibold text-dp-up-text">{f1(L.projMine)}</span>)
      parts.push(s1Ready
        ? ` for ${projSeason}, ${ordinal(L.projRank)}.`
        : ` for ${projSeason}, ${ordinal(L.projRank)} of ${teamCount}.`)
    }

    // Out of season the sentence stays factual: last season, our projection, then last season's per-position
    // ranks (only with s1, which states last season). No carry/weak-spot verdict.
    const lastGroups = ['QB', 'RB', 'WR', 'TE'].filter(g => ladderBy[g]?.lastRank != null)
    const byPosLast = s1Ready && lastGroups.length > 0
      ? ` Last season by position: ${lastGroups.map(g => `${g} ${ordinal(ladderBy[g].lastRank)}`).join(', ')}.`
      : null

    return (
      <>
        {parts}
        {byPosLast}
      </>
    )
  }, [ladderBy, teamCount, projSeason, inSeasonLayout, phaseLiveSeason, rosTileReady])

  const thirdForTiles = Math.ceil(teamCount / 3)
  const rankClass = r => (r <= thirdForTiles ? 'text-dp-up-text' : r > teamCount - thirdForTiles ? 'text-dp-down-text' : 'text-dp-text-5')

  const gamesMissedTile = useMemo(() => {
    const L = ladderBy.Lineup
    const starterIds = (myLineup?.slots ?? []).filter(s => s.player_id != null).map(s => s.player_id)
    let missedSum = 0, totalSum = 0, any = false
    const liveTile = inSeasonLayout
    const season = liveTile ? phaseLiveSeason : dataSeason
    for (const id of starterIds) {
      let weeks
      if (liveTile) {
        // No row, or a row without the status array, has no games line (offseason: `f.weeks === null`).
        if (!Array.isArray(liveRows?.[id]?.weeklyStatus)) continue
        weeks = buildAvailabilityGrid({ [phaseLiveSeason]: liveRows }, id, [phaseLiveSeason]).rows[0].weeks
        any = true
        // Served 'D' already covers a week Sleeper omitted him while his team played (CR-28).
        missedSum += weeks.filter(w => w === 'D').length
        totalSum += weeks.filter(w => w === 'P' || w === 'D').length
      } else {
        const f = factsFor(id)
        if (f.weeks === null) continue
        weeks = f.weeks
        any = true
        missedSum += weeks.filter(w => w === 'D').length
        totalSum += weeks.filter(w => w === 'P' || w === 'D').length
      }
    }
    const injuryCounts = new Map()
    if (playerMap != null) {
      for (const id of starterIds) {
        const status = factsFor(id).status
        if (status == null) continue
        injuryCounts.set(status.status, (injuryCounts.get(status.status) ?? 0) + 1)
      }
    }
    const injuryClause = INJURY_CLAUSES
      .filter(([key]) => (injuryCounts.get(key) ?? 0) > 0)
      .map(([key, text]) => ` · ${text(injuryCounts.get(key))}`)
      .join('')
    return { value: any ? missedSum : null, of: any ? totalSum : null, injuryClause, L, season }
  }, [ladderBy, myLineup, factsFor, playerMap, inSeasonLayout, liveRows, phaseLiveSeason, dataSeason])

  // ── §4.5 Starting ten scale ────────────────────────────────────────────────────────────────
  const scaleMaxStarters = useMemo(() => {
    if (!myLineup) return 1
    const vals = []
    for (const s of myLineup.slots) {
      if (s.player_id == null) continue
      const f = factsFor(s.player_id)
      if (Number.isFinite(f.last)) vals.push(f.last)
      if (Number.isFinite(s.points)) vals.push(s.points)
    }
    return Math.max(1, ...vals)
  }, [myLineup, factsFor])

  const rookieNames = useMemo(() => {
    if (!myLineup) return []
    const names = []
    for (const s of myLineup.slots) {
      if (s.player_id == null) continue
      const row = rowById.get(s.player_id)
      const f = factsFor(s.player_id)
      if (row?.years_exp === 0 && f.last == null) names.push(row.full_name)
    }
    return names
  }, [myLineup, rowById, factsFor])

  // ── §4.6 Bench ─────────────────────────────────────────────────────────────────────────────
  const [benchExpanded, setBenchExpanded] = useState(false)

  const starterIdSet = useMemo(
    () => new Set((myLineup?.slots ?? []).filter(s => s.player_id != null).map(s => s.player_id)),
    [myLineup]
  )

  const benchPlayerRows = useMemo(() => {
    return ownedRows
      .filter(r => !starterIdSet.has(r.player_id))
      .map(r => ({
        kind: 'player',
        row: r,
        proj: Number.isFinite(r.projectedPPG) ? r.projectedPPG : null,
        bar: startingBar(slotMedians, r.position),
      }))
  }, [ownedRows, starterIdSet, slotMedians])

  // Players on my reserve (IR) list, plus anyone whose injury status takes him off the field (D7), sink to
  // the bottom of the Bench; each group keeps the order below.
  const myReserveIds = useMemo(
    () => new Set((rosterTeams.find(t => t.rosterId === myRosterId)?.reserve ?? []).map(p => p.id)),
    [rosterTeams, myRosterId]
  )
  const benchRows = useMemo(() => {
    const unavailable = row => OUT_STATUSES.includes(playerMap?.[row.player_id]?.injury_status) || myReserveIds.has(row.player_id)
    const ordered = list => {
      const withProj = list.filter(p => p.proj != null).sort((a, b) => b.proj - a.proj || a.row.full_name.localeCompare(b.row.full_name))
      const withoutProj = list.filter(p => p.proj == null).sort((a, b) => {
        const av = a.row.ktcValue, bv = b.row.ktcValue
        if (av == null && bv == null) return a.row.full_name.localeCompare(b.row.full_name)
        if (av == null) return 1
        if (bv == null) return -1
        return bv - av || a.row.full_name.localeCompare(b.row.full_name)
      })
      return [...withProj, ...withoutProj]
    }
    return [
      ...ordered(benchPlayerRows.filter(p => !unavailable(p.row))),
      ...ordered(benchPlayerRows.filter(p => unavailable(p.row))),
    ]
  }, [benchPlayerRows, playerMap, myReserveIds])

  // Draft picks have their own block below the Bench, sorted by KTC value.
  const pickRows = useMemo(() => [...myPickRows].sort((a, b) => {
    const av = a.ktcValue, bv = b.ktcValue
    if (av == null && bv == null) return a.full_name.localeCompare(b.full_name)
    if (av == null) return 1
    if (bv == null) return -1
    return bv - av || a.full_name.localeCompare(b.full_name)
  }).map(p => ({ kind: 'pick', row: p })), [myPickRows])

  const benchScaleMax = useMemo(() => {
    const vals = []
    for (const b of benchPlayerRows) {
      const f = factsFor(b.row.player_id)
      if (Number.isFinite(f.last)) vals.push(f.last)
      if (Number.isFinite(b.proj)) vals.push(b.proj)
    }
    return Math.max(1, ...vals)
  }, [benchPlayerRows, factsFor])

  const visibleBenchRows = benchExpanded || benchRows.length <= BENCH_COLLAPSED_ROWS ? benchRows : benchRows.slice(0, BENCH_COLLAPSED_ROWS)

  const offenceRows = useMemo(() => {
    if (Object.keys(teamMetrics).length === 0) return []
    const buckets = new Map()
    for (const r of ownedRows) {
      // 'FA' is Sleeper's literal free-agent code, not a team; LAR → LA (CR-16) or the Rams vanish.
      if (!r.nfl_team || r.nfl_team === 'FA') continue
      const team = normalizeTeamForSchedule(r.nfl_team)
      if (!buckets.has(team)) buckets.set(team, [])
      buckets.get(team).push(r)
    }
    const rows = []
    for (const [team, members] of buckets) {
      const m = teamMetrics[team]
      const players = members
        .map(r => ({ playerId: r.player_id, name: r.full_name, position: r.position, starter: starterIdSet.has(r.player_id) }))
        .sort((a, b) => Number(b.starter) - Number(a.starter) || a.name.localeCompare(b.name))
      const held = new Set(players.map(p => p.position))
      const sos = ['QB', 'RB', 'WR', 'TE']
        .filter(pos => held.has(pos))
        .map(pos => ({ position: pos, rank: sosRanks[team]?.[pos.toLowerCase()] ?? null }))
      // D9: the passer key is gamelogs' CURRENT-FRANCHISE domain and `team` here is era-accurate
      // teamcontext. The two key sets are identical for every season since 2020, which covers dataSeason
      // and the live season, so they may be compared directly — but ONLY for those seasons. The same
      // join over a pre-2020 season would silently drop LV/LAC/LA (STL/SD/OAK in teamcontext).
      const passer = qbByTeam[team]
      rows.push({
        team, sleeperTeam: members[0].nfl_team,
        name: teamName(team),
        hasStarter: players.some(p => p.starter),
        players,
        pointsPerGame: m?.pointsPerGame ?? null,
        ptsRank: teamRanks.pointsPerGame?.[team] ?? null,
        pointsAllowedPerGame: m?.pointsAllowedPerGame ?? null,
        marginPerGame: m?.marginPerGame ?? null,
        // PROVISIONAL(no-data): WEEK MARGIN null in season until the live teamcontext is complete · offenceLive gates it to the live season's file · a complete teamcontext/<liveSeason>.json
        weekMargin: offenceLive ? lastWeekMargin(tcForSeason, team, currentWeek) : null,
        epaPerPlay: m?.epaPerPlay ?? null,
        epaRank: teamRanks.epaPerPlay?.[team] ?? null,
        proe: m?.proe ?? null,
        proeRank: teamRanks.proe?.[team] ?? null,
        pace: m?.pace ?? null,
        paceRank: teamRanks.pace?.[team] ?? null,
        playsPerGame: m?.playsPerGame ?? null,
        rzTripsPerGame: m?.rzTripsPerGame ?? null,
        defEpaPerPlay: m?.defEpaPerPlay ?? null,
        defRank: teamRanks.defEpaPerPlay?.[team] ?? null,
        qb: passer
          ? { name: playerMap?.[passer.playerId]?.full_name ?? null, epaPerAtt: passer.epaPerAtt, rank: passer.rank }
          : null,
        sos: sos.every(s => s.rank == null) ? [] : sos,
        script: scriptByTeam[team] ?? null,
      })
    }
    return rows.sort((a, b) =>
      Number(b.hasStarter) - Number(a.hasStarter)
      || compareNullsLast(a.pointsPerGame, b.pointsPerGame, -1)
      || a.team.localeCompare(b.team))
  }, [ownedRows, starterIdSet, teamMetrics, teamRanks, sosRanks, qbByTeam, scriptByTeam, playerMap, offenceLive, tcForSeason, currentWeek])

  const maxOwnedKtc = Math.max(1, ...ownedRows.map(r => r.ktcValue ?? 0), ...myPricedPickRows.map(r => r.ktcValue))

  if (myTeamName == null) {
    return (
      <div className="bg-dp-canvas rounded-lg py-12 text-center">
        <div>
          <PageEyebrow>Manage</PageEyebrow>
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] text-dp-text mb-3">My Team</h1>
        </div>
        <p className="text-dp-muted text-sm max-w-sm mx-auto">
          No roster found for your account in this league.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-dp-canvas flex flex-col gap-[18px]">
      {/* ── Header ── */}
      {/* Breakpoint is `xl`, not `lg`: the three tiles' own content floors them around 764px, so
          between 1024 and 1280 a horizontal row leaves the title block nothing and it collapses to
          zero width. This was invisible while AppShell's <main> lacked `min-w-0` — the page simply
          grew sideways instead, so the starvation never showed. Stack until there is genuinely
          room. */}
      <div className="flex flex-col xl:flex-row xl:items-end gap-4 xl:gap-7">
        <div className="flex-1 min-w-0">
          <div>
            <PageEyebrow>Manage</PageEyebrow>
            <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] text-dp-text">My Team</h1>
          </div>
          <p className="text-[13px] text-dp-muted mt-1">{metaParts.join(' · ')}</p>
          {summarySentence && (
            <p
              data-testid="summary-sentence"
              className="text-[15px] text-dp-text-3 leading-normal max-w-[760px] mt-2"
            >
              {summarySentence}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 xl:shrink-0">
          {(() => {
            const L = ladderBy.Lineup
            return (
              <>
                {inSeasonLayout ? (
                  <div data-testid="tile-lineup-last" className="bg-dp-card border border-dp-border rounded-[12px] px-4 py-3 min-w-[150px]">
                    <div className="font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted">
                      {`LINEUP PPG · ${phaseLiveSeason ?? '—'} SO FAR`}
                    </div>
                    {liveStanding?.mine != null ? (
                      <>
                        <div className="flex items-baseline gap-2">
                          <span data-testid="tile-lineup-last-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-text">
                            {f1(liveStanding.mine)}
                          </span>
                          {liveStanding.rank != null && (
                            <span className={`font-dp-mono text-xs ${rankClass(liveStanding.rank)}`}>{ordinal(liveStanding.rank)}</span>
                          )}
                        </div>
                        {liveStanding.median != null && (
                          <div className="text-[11px] text-dp-muted mt-[3px]">{`league median ${f1(liveStanding.median)}`}</div>
                        )}
                      </>
                    ) : (
                      <>
                        <span data-testid="tile-lineup-last-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-muted">—</span>
                        {liveRows == null && (
                          <div className="text-[11px] text-dp-muted mt-[3px]">{`no ${phaseLiveSeason ?? '—'} season data loaded`}</div>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div data-testid="tile-lineup-last" className="bg-dp-card border border-dp-border rounded-[12px] px-4 py-3 min-w-[150px]">
                    <div className="font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted">
                      LINEUP PPG · {dataSeason ?? '—'}
                    </div>
                    {L?.lastMine != null ? (
                      <>
                        <div className="flex items-baseline gap-2">
                          <span data-testid="tile-lineup-last-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-text">
                            {f1(L.lastMine)}
                          </span>
                          {L.lastRank != null && (
                            <span className={`font-dp-mono text-xs ${rankClass(L.lastRank)}`}>{ordinal(L.lastRank)}</span>
                          )}
                        </div>
                        {L.lastMedian != null && (
                          <div className="text-[11px] text-dp-muted mt-[3px]">league median {f1(L.lastMedian)}</div>
                        )}
                      </>
                    ) : (
                      <span data-testid="tile-lineup-last-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-muted">—</span>
                    )}
                  </div>
                )}
                {rosTileReady ? (
                  <div data-testid="tile-lineup-proj" className="bg-dp-card border border-dp-border rounded-[12px] px-4 py-3 min-w-[150px]">
                    <div className="font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted">
                      {`ROS · ${phaseLiveSeason ?? '—'}`}
                    </div>
                    {L?.projMine != null ? (
                      <>
                        <div className="flex items-baseline gap-2">
                          <span data-testid="tile-lineup-proj-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-up-text">
                            {f1(L.projMine)}
                          </span>
                          {L.projRank != null && (
                            <span className={`font-dp-mono text-xs ${rankClass(L.projRank)}`}>{ordinal(L.projRank)}</span>
                          )}
                        </div>
                        {L.projMedian != null && (
                          <div className="text-[11px] text-dp-muted mt-[3px]">
                            {`league median ${f1(L.projMedian)}`}
                            {liveStanding?.mine != null &&
                              ` · ${L.projMine - liveStanding.mine >= 0 ? '+' : '−'}${f1(Math.abs(L.projMine - liveStanding.mine))} on ${phaseLiveSeason} so far`}
                          </div>
                        )}
                      </>
                    ) : (
                      <span data-testid="tile-lineup-proj-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-muted">—</span>
                    )}
                  </div>
                ) : (
                  <div data-testid="tile-lineup-proj" className="bg-dp-card border border-dp-border rounded-[12px] px-4 py-3 min-w-[150px]">
                    <div className="font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted">
                      PROJECTED · {projSeason ?? '—'}
                    </div>
                    {L?.projMine != null ? (
                      <>
                        <div className="flex items-baseline gap-2">
                          <span data-testid="tile-lineup-proj-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-up-text">
                            {f1(L.projMine)}
                          </span>
                          {L.projRank != null && (
                            <span className={`font-dp-mono text-xs ${rankClass(L.projRank)}`}>{ordinal(L.projRank)}</span>
                          )}
                        </div>
                        {L.projMedian != null && (
                          <div className="text-[11px] text-dp-muted mt-[3px]">
                            league median {f1(L.projMedian)}
                            {L.lastMine != null && (
                              <>
                                {' · '}
                                {L.projMine - L.lastMine >= 0 ? '+' : '−'}
                                {f1(Math.abs(L.projMine - L.lastMine))} on last year
                              </>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <span data-testid="tile-lineup-proj-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-muted">—</span>
                    )}
                  </div>
                )}
                <div data-testid="tile-games-missed" className="bg-dp-card border border-dp-border rounded-[12px] px-4 py-3 min-w-[150px]">
                  <div className="font-dp-mono text-[9.5px] tracking-[0.08em] text-dp-muted">
                    {`GAMES MISSED · ${gamesMissedTile.season ?? '—'}`}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span data-testid="tile-games-missed-value" className="font-dp-mono text-2xl font-semibold tracking-[-0.02em] text-dp-text">
                      {gamesMissedTile.value != null ? gamesMissedTile.value : <span className="text-dp-muted">—</span>}
                    </span>
                    {gamesMissedTile.of != null && (
                      <span className="font-dp-mono text-xs text-dp-text-5">of {gamesMissedTile.of}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-dp-muted mt-[3px]">
                    by your ten starters{gamesMissedTile.injuryClause}
                  </div>
                </div>
              </>
            )
          })()}
        </div>
      </div>

      {/* ── Starting ten ── */}
      <div data-testid="starting-ten" className="bg-dp-card border border-dp-border rounded-[12px] overflow-hidden">
        <div className="flex flex-wrap items-baseline gap-2.5 px-[18px] pt-3.5 pb-3 border-b border-dp-border-row">
          <div>
            <div className="text-[13px] font-semibold text-dp-text-strong">Starting ten</div>
            <div className="text-[11.5px] text-dp-muted">
              {inSeasonLayout
                ? `best lineup by rest-of-season projection · ${dataSeason ?? '—'}, ${phaseLiveSeason} so far and the rest of the season`
                : 'best lineup by projected points · last season beside next'}
            </div>
          </div>
          <div className="w-full flex flex-wrap gap-3.5 text-[11px] text-dp-text-5">
            {!inSeasonLayout && (
              <>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-dp-slate" /> {dataSeason} PPG</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-dp-up" /> {projSeason} projected</span>
              </>
            )}
            {inSeasonLayout ? (
              <>
                <span className="flex items-center gap-1.5"><svg aria-hidden="true" width={8} height={8} viewBox="0 0 5 5"><path d="M1 1L4 4M4 1L1 4" stroke="var(--color-dp-missed)" strokeWidth="1.25" strokeLinecap="round" fill="none" /></svg> did not play</span>
                <span className="flex items-center gap-1.5"><svg aria-hidden="true" width="8" height="8" viewBox="0 0 5 5" className="shrink-0"><circle cx="2.5" cy="2.5" r="1.75" fill="none" stroke="var(--color-dp-muted-2)" strokeWidth="1" /></svg> bye</span>
                <span className="flex items-center gap-1.5">bar height = points, colour = rank among league starters</span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-1.5"><svg aria-hidden="true" width={5} height={8} viewBox="0 0 5 8"><rect x="0" y="0" width="5" height="8" rx="1" fill="var(--color-dp-slate-2)" /></svg> played</span>
                <span className="flex items-center gap-1.5"><svg aria-hidden="true" width={8} height={8} viewBox="0 0 5 5"><path d="M1 1L4 4M4 1L1 4" stroke="var(--color-dp-missed)" strokeWidth="1.25" strokeLinecap="round" fill="none" /></svg> did not play</span>
                <span className="flex items-center gap-1.5"><svg aria-hidden="true" width="8" height="8" viewBox="0 0 5 5" className="shrink-0"><circle cx="2.5" cy="2.5" r="1.75" fill="none" stroke="var(--color-dp-muted-2)" strokeWidth="1" /></svg> bye</span>
                <span className="flex items-center gap-1.5"><svg aria-hidden="true" width={8} height={8} viewBox="0 0 8 8"><line x1="0" y1="4" x2="8" y2="4" stroke="var(--color-dp-slate-2)" strokeDasharray="2 1" /></svg> bye or no game recorded</span>
              </>
            )}
          </div>
        </div>
        {!loaded && (
          <p className="text-sm text-dp-muted italic px-[18px] py-3">Player data loading in background…</p>
        )}
        {!myLineup || myLineup.slots.length === 0 ? (
          <p className="text-sm text-dp-muted px-[18px] py-6">No starting lineup — league slots or roster not loaded.</p>
        ) : (
          <>
            <FrozenScroll>
              <table className="w-full text-xs border-collapse">
                <thead className="bg-dp-row-head">
                  <tr>
                    <th className={`${TH_CLASS} pr-1 ${FROZEN_SLOT_W} ${FROZEN_FIRST} bg-dp-row-head`}></th>
                    <th className={`${TH_CLASS} ${FROZEN_SECOND} ${FROZEN_EDGE} bg-dp-row-head`}>PLAYER</th>
                    <th className={TH_CLASS}>STATUS</th>
                    {inSeasonLayout ? (
                      <>
                        <th className={`${TH_CLASS} ${DIVIDER} text-dp-text`}>{dataSeason ?? '—'}</th>
                        <th className={TH_CLASS}>{phaseLiveSeason} so far</th>
                        <th className={`${TH_CLASS} ${DIVIDER}`}>
                      <DefinitionPopover
                        term="Rest of season"
                        gloss="The preseason projection updated with this season's games."
                      >
                        ROS
                      </DefinitionPopover>
                    </th>
                        <th className={TH_CLASS}>Δ</th>
                      </>
                    ) : (
                      <>
                        <th className={`${TH_CLASS} ${DIVIDER} text-dp-text`}>{dataSeason ?? '—'} → {projSeason ?? '—'} PPG</th>
                        <th className={TH_CLASS}>Δ</th>
                        <th className={TH_CLASS}>POS RANK</th>
                      </>
                    )}
                    <th className={`${TH_CLASS} ${DIVIDER}`} title={inSeasonLayout ? WEEKS_STRIP_TITLE : undefined}>{inSeasonLayout ? `${phaseLiveSeason} WEEKS` : `GAMES ${dataSeason}`}</th>
                    <th className={TH_CLASS}>SHARE{inSeasonLayout ? ` ${phaseLiveSeason ?? '—'}` : ''}</th>
                    <th className={TH_CLASS}>SNAP{inSeasonLayout ? ` ${phaseLiveSeason ?? '—'}` : ''}</th>
                    <th className={`${TH_CLASS} ${DIVIDER}`}>
                      <DefinitionPopover
                        term="Game script"
                        gloss={`The offence's scoring margin and pass rate over expected, blue when it suits this player's position and amber when it works against it. Team margin and pass rate are ${inSeasonLayout ? `${offenceSeason}'s regular season${offenceSeason === phaseLiveSeason ? ' so far' : ''}` : "last season's regular season"}.`}
                      >
                        GAME SCRIPT
                      </DefinitionPopover>
                    </th>
                    <th className={`${TH_CLASS} ${DIVIDER}`}>ROLE</th>
                    <th className={`${TH_CLASS} ${DIVIDER}`}>KTC</th>
                    <th className={`${TH_CLASS} last:pr-[18px]`}>2-YR RANK</th>
                  </tr>
                </thead>
                <tbody>
                  {myLineup.slots.map((slot, i) => {
                    if (slot.player_id === null) {
                      return (
                        <tr key={i} data-testid={`starter-${i}`} className="border-t border-dp-border-row">
                          <td data-testid="col-slot" className={`pl-[18px] pr-1 py-2 font-dp-mono text-[10.5px] text-dp-muted ${FROZEN_SLOT_W} ${FROZEN_FIRST} bg-dp-card ${FROZEN_ROW_HOVER}`}><span className={FROZEN_SLOT_INNER} title={slot.slot}>{slotLabel(slot.slot)}</span></td>
                          <td data-testid="col-player" className={`px-[10px] py-2 text-dp-muted italic ${FROZEN_SECOND} ${FROZEN_EDGE} bg-dp-card ${FROZEN_ROW_HOVER}`}>empty</td>
                          <td data-testid="col-status" className="px-[10px] py-2 text-dp-muted">—</td>
                          {inSeasonLayout ? (
                            <>
                              <td data-testid="col-last" className="px-[10px] py-2 text-dp-muted">—</td>
                              <td data-testid="col-sofar" className="px-[10px] py-2 text-dp-muted">—</td>
                              <td data-testid="col-ros" className="px-[10px] py-2 text-dp-muted bg-dp-accent-bg">—</td>
                              <td data-testid="col-delta" className="px-[10px] py-2 text-dp-muted">—</td>
                            </>
                          ) : (
                            <>
                              <td data-testid="col-ppg" className="px-[10px] py-2 text-dp-muted bg-dp-accent-bg">—</td>
                              <td data-testid="col-delta" className="px-[10px] py-2 text-dp-muted">—</td>
                              <td data-testid="col-posrank" className="px-[10px] py-2 text-dp-muted">—</td>
                            </>
                          )}
                          <td data-testid="col-games" className="px-[10px] py-2 text-dp-muted">—</td>
                          <td data-testid="col-share" className="px-[10px] py-2 text-dp-muted">—</td>
                          <td data-testid="col-snap" className="px-[10px] py-2 text-dp-muted">—</td>
                          <td data-testid="col-script" className="px-[10px] py-2 text-dp-muted">—</td>
                          <td data-testid="col-role" className="px-[10px] py-2 text-dp-muted">—</td>
                          <td data-testid="col-ktc" className="px-[10px] py-2 text-dp-muted">—</td>
                          <td data-testid="col-2yr" className="px-[10px] py-2 last:pr-[18px] text-dp-muted"></td>
                        </tr>
                      )
                    }
                    const row = rowById.get(slot.player_id) ?? {
                      player_id: slot.player_id, full_name: slot.name, position: slot.position,
                      nfl_team: null, age: null, years_exp: null, ktcValue: null,
                    }
                    const f = factsFor(slot.player_id)
                    return (
                      <ClickableRow key={slot.player_id} row={row} onOpen={onOpenPlayerDetail}>
                        <td data-testid="col-slot" className={`pl-[18px] pr-1 py-2 font-dp-mono text-[10.5px] text-dp-muted ${FROZEN_SLOT_W} ${FROZEN_FIRST} bg-dp-card ${FROZEN_ROW_HOVER}`}><span className={FROZEN_SLOT_INNER} title={slot.slot}>{slotLabel(slot.slot)}</span></td>
                        <td data-testid="col-player" className={`px-[10px] py-2 ${FROZEN_SECOND} ${FROZEN_EDGE} bg-dp-card ${FROZEN_ROW_HOVER} ${FROZEN_POPOVER_LIFT}`}><PlayerCell row={row} marker={ageMarkerFor(row)} photoFromMd className={PLAYER_CELL_PHONE_CAP} /></td>
                        <td data-testid="col-status" className="px-[10px] py-2"><StatusCell status={f.status} /></td>
                        {inSeasonLayout ? (
                          <>
                            <td data-testid="col-last" className="px-[10px] py-2"><SeasonLineCell ppg={f.last} posRank={f.posRank} /></td>
                            <td data-testid="col-sofar" className="px-[10px] py-2">{f.soFar ? <SeasonLineCell {...f.soFar} /> : <span className="text-dp-muted">—</span>}</td>
                            <td data-testid="col-ros" className="px-[10px] py-2 bg-dp-accent-bg"><RosCell ros={f.ros} /></td>
                            <td data-testid="col-delta" className="px-[10px] py-2"><DeltaCell delta={f.ros?.delta ?? null} /></td>
                          </>
                        ) : (
                          <>
                            <td data-testid="col-ppg" className="px-[10px] py-2 bg-dp-accent-bg"><PpgPairCell last={f.last} proj={slot.points} scaleMax={scaleMaxStarters} /></td>
                            <td data-testid="col-delta" className="px-[10px] py-2"><DeltaCell delta={f.last != null && slot.points != null ? slot.points - f.last : null} /></td>
                            <td data-testid="col-posrank" className="px-[10px] py-2 font-dp-mono text-dp-text-5 text-right">{f.posRank ? <RankPair {...f.posRank} /> : <span className="text-dp-muted">—</span>}</td>
                          </>
                        )}
                        <td data-testid="col-games" className="px-[10px] py-2">{inSeasonLayout ? <LiveWeeksCell strip={stripByPlayer?.[row.player_id] ?? null} position={row.position} percentileBasis={percentileBasis} prior={f.usage?.prior} priorSeason={dataSeason} /> : <GamesStripCell weeks={f.weeks} played={f.played} missed={f.missed} />}</td>
                        <td data-testid="col-share" className="px-[10px] py-2">{inSeasonLayout ? <UsageStackCell main={f.liveUsage?.share ?? null} pct={f.liveUsage?.sharePct ?? null} /> : <PctCell value={f.share} />}</td>
                        <td data-testid="col-snap" className="px-[10px] py-2">{inSeasonLayout ? <UsageStackCell main={f.liveUsage?.snap ?? null} pct={f.liveUsage?.snapPct ?? null} sub={f.usage?.prior?.snap} subSeason={dataSeason} /> : <PctCell value={f.snap} />}</td>
                        <td data-testid="col-script" className="px-[10px] py-2"><ScriptCell script={scriptByTeam[normalizeTeamForSchedule(row.nfl_team)] ?? null} position={row.position} /></td>
                        <td data-testid="col-role" className="px-[10px] py-2 font-dp-mono text-[10px] text-dp-text-2">{f.role ?? <span className="text-dp-muted">—</span>}</td>
                        <td data-testid="col-ktc" className="px-[10px] py-2"><KtcCell value={row.ktcValue} /></td>
                        <td data-testid="col-2yr" className="px-[10px] py-2 last:pr-[18px]"><TwoYearRankCell entry={twoYearRanks.get(row.player_id) ?? null} position={row.position} /></td>
                      </ClickableRow>
                    )
                  })}
                </tbody>
              </table>
            </FrozenScroll>
            <div className="flex flex-wrap gap-3.5 px-[18px] py-2.5 border-t border-dp-border-row bg-dp-card-quiet text-[11.5px]">
              <details data-testid="starting-ten-legend" className="w-full text-dp-muted">
                <summary className="cursor-pointer select-none text-dp-text-4 hover:text-dp-text-2 w-fit">How to read these columns</summary>
                <p className="mt-1.5 leading-relaxed max-w-[960px]">
                {inSeasonLayout
                  ? `${dataSeason ?? '—'} and ${phaseLiveSeason} SO FAR are points per game in this league's scoring, with position rank by total points and, dimmer, by points per game (/g, among players with at least ${PPG_RANK_MIN_GAMES} games — fewer until someone at the position has played ${PPG_RANK_MIN_GAMES}); SO FAR adds games played. ROS is the preseason projection updated with this season's games — open a ROS value for how much of it is this season — and Δ is ROS minus that projection. ${phaseLiveSeason} WEEKS has one bar per completed week: height is his points that week on one scale for every player at his position (full height is a top-5% week among this league's starters there), colour is how that week ranked among this league's starters at his position — the same scale as This week. A red × below the baseline is a week he did not play, a small hollow circle below it a bye, a dashed slot a week that did not load. The grey line beneath is ${dataSeason ?? '—'}'s games played of games. SHARE and SNAP are ${phaseLiveSeason}'s so far over the weeks he played, as on This week: SHARE is targets ÷ team pass attempts for a WR or TE and carries ÷ team rush attempts for an RB (a quarterback has none); SNAP is offensive snaps ÷ his team's offensive snaps, with ${dataSeason ?? '—'} in grey beneath. A coloured share is how it ranks among this league's starters at his position this season, each compared on his own season share over the weeks he played: light green the top, dark purple the bottom, the same scale as ${phaseLiveSeason} WEEKS. A share stays uncoloured until he has played ${USAGE_POOL_MIN_WEEKS} games and at least ${USAGE_POOL_MIN_PLAYERS} league starters at his position have that share.`
                  : `POS RANK is last season's position rank among all players at the position in this league's scoring: by total points, then, dimmer, by points per game (/g, at least ${PPG_RANK_MIN_GAMES} games). SHARE is the player's share of his team's targets (pass-catchers) or carries (backs) in the games he played, as on Market. SNAP is offensive snap share; not tracked for quarterbacks. In GAMES, a bar is a week he played, a red × below the baseline a week he did not play, a small hollow circle below it a bye, and a dashed slot a bye or a week with no game recorded.${priorUnsplitClause}`}
                </p>
              </details>
              {inSeasonLayout && liveRows == null && (
                <span data-testid="live-missing-note" className="text-dp-muted-2">
                  No {phaseLiveSeason} season data is loaded — SO FAR, ROS and Δ read —; the lineup is picked on the season projection.
                </span>
              )}
              {rosMissing && (
                <span data-testid="ros-missing-note" className="text-dp-muted-2">
                  ROS is not computed yet — ROS and Δ read —; the lineup is picked on the season projection.
                </span>
              )}
              {seasonLag && (
                <span data-testid="season-lag-note" className="text-dp-muted-2">
                  The {phase.lastCompleteSeason} season is over. It joins these columns when Sleeper rolls over to {phase.lastCompleteSeason + 1}; until then they compare {dataSeason} with {projSeason}.
                </span>
              )}
              {rookieNames.length > 0 && (
                <span className="ml-auto text-dp-muted-2">
                  {rookieNames.length === 1
                    ? `${rookieNames[0]} is a rookie: no ${dataSeason} line, projection from draft capital and college profile.`
                    : `${rookieNames.join(', ')} are rookies: no ${dataSeason} line, projections from draft capital and college profile.`}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Where you rank / Weakest slots ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-[18px] items-start">
        <LeagueLadders ladders={ladders} teamCount={teamCount} dataSeason={dataSeason} projSeason={projSeason} inSeason={inSeasonLayout} liveSeason={phaseLiveSeason} rosReady={rosTileReady} />
        <WeakestSlots rows={weakestRows} slots={myLineup?.slots ?? []} inSeason={inSeasonLayout} liveSeason={phaseLiveSeason} teamOf={id => rowById.get(id)?.nfl_team ?? null} />
      </div>

      {/* ── The offences your starters play in ── */}
      {offenceRows.length > 0 && (
        <TeamOffences
          rows={offenceRows}
          season={offenceSeason}
          inSeason={inSeasonLayout}
          liveSeason={phaseLiveSeason}
          fallback={offenceFallback}
          sosSeason={sosSeason}
          rankedTeamCount={Object.keys(teamRanks.pointsPerGame ?? {}).length}
          fpaCurrentSeason={currentSeason}
          priorSeason={priorAllowedSeason}
        />
      )}

      {/* ── Defences ahead (in season) ── */}
      {defencesAhead && defencesAhead.rows.length > 0 && (
        <DefencesAhead
          rows={defencesAhead.rows}
          weeks={defencesAhead.weeks}
          currentWeek={currentWeek}
          liveSeason={phaseLiveSeason}
          priorSeason={priorAllowedSeason}
          currentSeason={currentSeason}
          failedWeeks={defenceFailedWeeks}
          scheduleLoaded={liveScheduleIndex != null}
        />
      )}

      {/* ── Bench ── */}
      <div data-testid="bench" className="bg-dp-card border border-dp-border rounded-[12px] overflow-hidden">
        <div className="flex flex-wrap items-baseline gap-2.5 px-[18px] pt-3.5 pb-3 border-b border-dp-border-row">
          <div>
            <div className="text-[13px] font-semibold text-dp-text-strong">
              Bench · {benchPlayerRows.length} player{benchPlayerRows.length === 1 ? '' : 's'}
            </div>
            <div className="text-[11.5px] text-dp-muted">
              {inSeasonLayout
                ? 'same columns, sorted by rest-of-season projection · the top of this list is who steps in'
                : 'same columns, sorted by projected points · the top of this list is who steps in'}
            </div>
          </div>
          {benchRows.length > BENCH_COLLAPSED_ROWS && (
            <button
              type="button"
              data-testid="bench-toggle"
              className="ml-auto text-[11.5px] text-dp-up-text"
              onClick={() => setBenchExpanded(v => !v)}
            >
              {benchExpanded ? 'show fewer' : `show all ${benchRows.length} →`}
            </button>
          )}
        </div>
        <FrozenScroll>
          <table className="w-full text-xs border-collapse">
            <thead className="bg-dp-row-head">
              <tr>
                <th className={`${TH_CLASS} ${FROZEN_FIRST} ${FROZEN_EDGE} bg-dp-row-head`}>PLAYER</th>
                <th className={TH_CLASS}>STATUS</th>
                {inSeasonLayout ? (
                  <>
                    <th className={`${TH_CLASS} ${DIVIDER} text-dp-text`}>{dataSeason ?? '—'}</th>
                    <th className={TH_CLASS}>{phaseLiveSeason} so far</th>
                    <th className={`${TH_CLASS} ${DIVIDER}`}>
                  <DefinitionPopover
                    term="Rest of season"
                    gloss="The preseason projection updated with this season's games."
                  >
                    ROS
                  </DefinitionPopover>
                </th>
                    <th className={TH_CLASS}>Δ</th>
                    <th className={TH_CLASS}>VS MEDIAN STARTER</th>
                  </>
                ) : (
                  <>
                    <th className={`${TH_CLASS} ${DIVIDER} text-dp-text`}>{dataSeason ?? '—'} → {projSeason ?? '—'} PPG</th>
                    <th className={TH_CLASS}>Δ</th>
                    <th className={TH_CLASS}>VS MEDIAN STARTER</th>
                    <th className={TH_CLASS}>POS RANK</th>
                  </>
                )}
                <th className={`${TH_CLASS} ${DIVIDER}`} title={inSeasonLayout ? WEEKS_STRIP_TITLE : undefined}>{inSeasonLayout ? `${phaseLiveSeason} WEEKS` : `GAMES ${dataSeason}`}</th>
                <th className={TH_CLASS}>SHARE{inSeasonLayout ? ` ${phaseLiveSeason ?? '—'}` : ''}</th>
                <th className={TH_CLASS}>SNAP{inSeasonLayout ? ` ${phaseLiveSeason ?? '—'}` : ''}</th>
                <th className={`${TH_CLASS} ${DIVIDER}`}>
                  <DefinitionPopover
                    term="Game script"
                    gloss={`The offence's scoring margin and pass rate over expected, blue when it suits this player's position and amber when it works against it. Team margin and pass rate are ${inSeasonLayout ? `${offenceSeason}'s regular season${offenceSeason === phaseLiveSeason ? ' so far' : ''}` : "last season's regular season"}.`}
                  >
                    GAME SCRIPT
                  </DefinitionPopover>
                </th>
                <th className={`${TH_CLASS} ${DIVIDER}`}>ROLE</th>
                <th className={`${TH_CLASS} ${DIVIDER}`}>KTC</th>
                    <th className={`${TH_CLASS} last:pr-[18px]`}>2-YR RANK</th>
              </tr>
            </thead>
            <tbody>
              {visibleBenchRows.map(entry => {
                const row = entry.row
                const f = factsFor(row.player_id)
                return (
                  <ClickableRow key={row.player_id} row={row} onOpen={onOpenPlayerDetail}>
                    <td data-testid="col-player" className={`px-[10px] py-2 first:pl-[18px] ${FROZEN_FIRST} ${FROZEN_EDGE} bg-dp-card ${FROZEN_ROW_HOVER} ${FROZEN_POPOVER_LIFT}`}><PlayerCell row={row} marker={ageMarkerFor(row)} photoFromMd className={PLAYER_CELL_PHONE_CAP} /></td>
                    <td data-testid="col-status" className="px-[10px] py-2"><StatusCell status={f.status} /></td>
                    {inSeasonLayout ? (
                      <>
                        <td data-testid="col-last" className="px-[10px] py-2"><SeasonLineCell ppg={f.last} posRank={f.posRank} /></td>
                        <td data-testid="col-sofar" className="px-[10px] py-2">{f.soFar ? <SeasonLineCell {...f.soFar} /> : <span className="text-dp-muted">—</span>}</td>
                        <td data-testid="col-ros" className="px-[10px] py-2 bg-dp-accent-bg"><RosCell ros={f.ros} /></td>
                        <td data-testid="col-delta" className="px-[10px] py-2"><DeltaCell delta={f.ros?.delta ?? null} /></td>
                        <td data-testid="col-vsmedian" className="px-[10px] py-2"><VsMedianCell proj={entry.proj} bar={entry.bar} /></td>
                      </>
                    ) : (
                      <>
                        <td data-testid="col-ppg" className="px-[10px] py-2 bg-dp-accent-bg"><PpgPairCell last={f.last} proj={entry.proj} scaleMax={benchScaleMax} /></td>
                        <td data-testid="col-delta" className="px-[10px] py-2"><DeltaCell delta={f.last != null && entry.proj != null ? entry.proj - f.last : null} /></td>
                        <td data-testid="col-vsmedian" className="px-[10px] py-2"><VsMedianCell proj={entry.proj} bar={entry.bar} /></td>
                        <td data-testid="col-posrank" className="px-[10px] py-2 font-dp-mono text-dp-text-5 text-right">{f.posRank ? <RankPair {...f.posRank} /> : <span className="text-dp-muted">—</span>}</td>
                      </>
                    )}
                    <td data-testid="col-games" className="px-[10px] py-2">{inSeasonLayout ? <LiveWeeksCell strip={stripByPlayer?.[row.player_id] ?? null} position={row.position} percentileBasis={percentileBasis} prior={f.usage?.prior} priorSeason={dataSeason} /> : <GamesStripCell weeks={f.weeks} played={f.played} missed={f.missed} />}</td>
                    <td data-testid="col-share" className="px-[10px] py-2">{inSeasonLayout ? <UsageStackCell main={f.liveUsage?.share ?? null} pct={f.liveUsage?.sharePct ?? null} /> : <PctCell value={f.share} />}</td>
                    <td data-testid="col-snap" className="px-[10px] py-2">{inSeasonLayout ? <UsageStackCell main={f.liveUsage?.snap ?? null} pct={f.liveUsage?.snapPct ?? null} sub={f.usage?.prior?.snap} subSeason={dataSeason} /> : <PctCell value={f.snap} />}</td>
                    <td data-testid="col-script" className="px-[10px] py-2"><ScriptCell script={scriptByTeam[normalizeTeamForSchedule(row.nfl_team)] ?? null} position={row.position} /></td>
                    <td data-testid="col-role" className="px-[10px] py-2 font-dp-mono text-[10px] text-dp-text-2">{f.role ?? <span className="text-dp-muted">—</span>}</td>
                    <td data-testid="col-ktc" className="px-[10px] py-2"><KtcCell value={row.ktcValue} /></td>
                        <td data-testid="col-2yr" className="px-[10px] py-2 last:pr-[18px]"><TwoYearRankCell entry={twoYearRanks.get(row.player_id) ?? null} position={row.position} /></td>
                  </ClickableRow>
                )
              })}
              {benchRows.length === 0 && (
                <tr>
                  <td colSpan={inSeasonLayout ? 14 : 13} className="py-10 text-center text-dp-muted">
                    {loaded ? 'No bench players.' : 'Loading player data…'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </FrozenScroll>
        <div className="flex flex-wrap gap-3.5 px-[18px] py-2.5 border-t border-dp-border-row bg-dp-card-quiet text-[11.5px] text-dp-muted">
          VS MEDIAN STARTER is the gap to the league&apos;s median projected starter at the weakest slot this player
          could fill — positive means he would start on a typical team.
        </div>
      </div>

      {/* ── Draft picks ── */}
      {pickRows.length > 0 && (
        <div data-testid="bench-picks" className="bg-dp-card border border-dp-border rounded-[12px] overflow-hidden">
          <div className="flex flex-wrap items-baseline gap-2.5 px-[18px] pt-3.5 pb-3 border-b border-dp-border-row">
            <div>
              <div className="text-[13px] font-semibold text-dp-text-strong">Draft picks · {pickRows.length}</div>
              <div className="text-[11.5px] text-dp-muted">sorted by KTC value · untraded picks price at Mid</div>
            </div>
          </div>
          <FrozenScroll>
            <table className="w-full text-xs border-collapse">
              <thead className="bg-dp-row-head">
                <tr>
                  <th className={`${TH_CLASS} ${FROZEN_FIRST} ${FROZEN_EDGE} bg-dp-row-head`}>PICK</th>
                  <th className={`${TH_CLASS} last:pr-[18px]`}>KTC</th>
                </tr>
              </thead>
              <tbody>
                {pickRows.map(({ row }) => (
                  <tr key={row.id} data-testid={`bench-${row.id}`} className="border-t border-dp-border-row">
                    <td data-testid="col-player" className={`px-[10px] py-2 first:pl-[18px] ${FROZEN_FIRST} ${FROZEN_EDGE} bg-dp-card ${FROZEN_ROW_HOVER}`}><PickCell row={row} /></td>
                    <td data-testid="col-ktc" className="px-[10px] py-2 last:pr-[18px]"><PickValueCell row={row} maxOwnedKtc={maxOwnedKtc} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </FrozenScroll>
        </div>
      )}
    </div>
  )
}
