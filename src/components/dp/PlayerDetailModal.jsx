import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { teamDepthChartPath } from '../../utils/teamLink'
import { usePlayerProfile } from '../../hooks/usePlayerProfile'
import { useProfileData } from '../../context/ProfileDataContext'
import { computeConsistency } from '../../utils/outlookConsistency'
import { buildSeasonPositionRanks, computeCeilingFloor } from '../../utils/seasonRanks'
import { computeDynastySignalBadges } from '../../utils/dynastySignalBadges'
import { seasonPhase } from '../../utils/seasonPhase'
import { liveSeasonLines } from '../../utils/liveSeasonLog'
import { rankDual, seasonLinesFromCareer, buildRankPeers, PPG_RANK_MIN_GAMES, OVERALL_POSITIONS } from '../../utils/weeklyRanks'
import { buildRegWeekIndex } from '../../utils/weeklySchedule'
import { buildPerformanceSeries, weeklyStripFromCareer, weeklyStripFromLive } from '../../utils/overviewPerformance'
import { USAGE_GRID_ROWS } from '../../utils/usageEfficiency'
import { OverviewPerformance } from './OverviewPerformance'
import { OverviewUsage } from './OverviewUsage'
import { OverviewEnvironment } from './OverviewEnvironment'
import { RankPair, RANK_PAIR_TITLE } from './RankPair'
import { GameLogSection, LiveGameLogSection } from './GameLogSection'
import { DistributionSection } from './DistributionSection'
import { UsageEfficiencySection } from './UsageEfficiencySection'
import { AvailabilityRoleSection } from './AvailabilityRoleSection'
import { EnvironmentSection } from './EnvironmentSection'
import { DepthSection } from './DepthSection'
import { PlayerHeadshot, TeamLogo } from './SleeperImages'
import { buildTwoYearRanks, ageCaution, cautionAge } from '../../utils/twoYearBaseline'
import { TwoYearRankCell, AgeCautionMarker } from './TwoYearRank'
import { DefinitionPopover } from './DefinitionPopover'
import { GLOSSARY, TILE_GLOSSARY_IDS } from '../../utils/metricGlossary'
import { buildInSeasonPosteriors, oppBeforeAfter, usableLiveSeason, NEW_ROLE_TITLE, IN_SEASON_POSITIONS } from '../../utils/inSeasonEvidence'
import { deriveDataSeason } from '../../utils/environment'
import { FactStrip } from './FactStrip'
import { buildFactStrip } from '../../utils/factStrip'
import { useMarketWindowId } from '../../hooks/useMarketWindowId'
import { availableWindows, defaultWindow, buildWindowStats } from '../../utils/marketWindowStats'
import { MARKET_METRICS, rankWindow } from '../../utils/marketMetrics'
import { buildWindowWeeks, weeklyMedians } from '../../utils/marketWeekly'
import { rankOptionsFor } from '../market/factViews'
import { MICRO_CHIP, MICRO_LABEL, RANK_TEXT } from './typeScale'

// Breakpoint variants here are the `dpwide:`/`max-dpwide:` tokens (--breakpoint-dpwide, src/index.css
// @theme) — never an interpolated `max-[1180px]:`. Tailwind v4 scans class names as literal strings,
// so an interpolated arbitrary variant emits no CSS at all and fails silently at runtime.

// Facts first: Model (dynasty score, market value, projection, drivers, signals, comps) stays last.
const BODY_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'game-log', label: 'Game log' },
  { id: 'usage', label: 'Usage' },
  { id: 'team', label: 'Team' },
  { id: 'model', label: 'Model' },
]

// dynastyScore.js's driver-panel copy, originally mirrored verbatim from the Explorer's tooltip
// strings (not new copy) — `PlayersTab.jsx` was deleted with that surface in 1b Slice viii, so
// this is now the copy's only home.
const DRIVER_NOTES = {
  ageAdjusted: "How the player's current PPG compares to what the empirical age curve predicts for someone their age and position.",
  trajectory: 'Slope of a recency-weighted regression through all career seasons. Positive = improving over career, negative = declining.',
  currentLevel: 'Percentile rank vs all active players at their position using weighted recent PPG.',
  opportunityQuality: 'Combines efficiency (yards per attempt/carry/reception), volume (touches/targets per game), and market share (carry share for RBs, target share for WRs/TEs) when available.',
  reliability: 'Composite of PPG consistency (week-to-week variance) and durability (average games played, penalised for recurring injury seasons).',
}

const TONE_DOT = {
  positive: 'bg-dp-up',
  caution: 'bg-dp-down',
  neutral: 'bg-dp-muted',
}

// Headshot, name, meta line, then the Window select (shared with Market) and Compare. `ownerLabel`
// null omits the owner segment: with no playerRows row the owner is unknown, never "Unowned".
function IdentityRow({ playerId, player, ownerLabel, windows, activeWindow, onWindowChange, onCompare, onNavigateAway }) {
  const teamLinkPath = teamDepthChartPath(player.team)
  const teamNode = (
    <>
      <TeamLogo team={player.team} size={14} className="inline-block align-[-2px] mr-1" />
      {player.team ?? 'FA'}
    </>
  )
  const metaParts = [
    teamLinkPath
      ? <Link to={teamLinkPath} onClick={onNavigateAway} data-testid="popup-team-link" className="hover:underline">{teamNode}</Link>
      : teamNode,
    player.age != null ? `Age ${player.age}` : null,
    player.years_exp != null ? `Year ${player.years_exp + 1}` : null,
    ownerLabel,
  ].filter(part => part != null)

  return (
    <div className="flex flex-wrap items-start gap-4 px-7 pt-5 pb-4">
      <PlayerHeadshot
        playerId={playerId}
        size={52}
        shapeClass="rounded-[12px]"
        badge={
          <span data-testid="headshot-position" className={`${MICRO_CHIP} absolute -bottom-1 -right-1 leading-none px-1 py-0.5 rounded bg-dp-chip text-dp-text-3 border border-dp-border`}>{player.position ?? '—'}</span>
        }
        fallback={
          <div className="w-[52px] h-[52px] rounded-[12px] bg-dp-chip flex items-center justify-center font-dp-mono text-xs text-dp-text-4 shrink-0">
            {player.position ?? '—'}
          </div>
        }
      />
      <div className="flex-1 min-w-[180px]">
        <div className="text-2xl font-bold tracking-[-0.02em] text-dp-text truncate">{player.full_name ?? playerId}</div>
        <div className="text-[13px] text-dp-muted mt-1">
          {metaParts.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && ' · '}
              {part}
            </Fragment>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
        {windows.length > 0 && (
          <label className="flex items-center gap-1.5 text-xs text-dp-muted">
            Window
            <select
              data-testid="popup-window"
              aria-label="Window"
              value={activeWindow.id}
              onChange={e => onWindowChange(e.target.value)}
              className="text-xs bg-dp-chip text-dp-text-2 border border-dp-border rounded-md px-2 py-1.5"
            >
              {windows.map(w => <option key={w.id} value={w.id}>{w.label}</option>)}
            </select>
          </label>
        )}
        <button onClick={onCompare} className="text-xs px-3.5 py-2 rounded-lg border border-dp-border text-dp-text-4">
          Compare
        </button>
      </div>
    </div>
  )
}

// The Model tab's career per-game bar chart: the seasons plus the projection bar.
function CareerPpgChart({ testId, title, caption, bars }) {
  const maxBarValue = Math.max(1, ...bars.map(b => b.value))
  return (
    <div data-testid={testId} className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
      <div className="flex justify-between items-baseline mb-4">
        <span className="text-[13px] font-semibold text-dp-text">{title}</span>
        <span className="text-xs text-dp-muted">{caption}</span>
      </div>
      {bars.length === 0 ? (
        <p className="text-xs text-dp-muted italic">No season history available.</p>
      ) : (
        <div className="flex items-end gap-2.5 h-[200px]">
          {bars.map(b => (
            <div key={b.key} data-testid={`chart-bar-${b.key}`} className="flex-1 flex flex-col items-center gap-1.5">
              <span className="font-dp-mono text-xs text-dp-text-4">{b.value.toFixed(1)}</span>
              <div
                className={`w-full rounded-t-[5px] rounded-b-[2px] ${
                  b.kind === 'projection' ? 'bg-dp-proj' : b.kind === 'latest' ? 'bg-dp-up' : 'bg-dp-slate'
                }`}
                style={{ height: `${Math.max(4, Math.round((b.value / maxBarValue) * 150))}px` }}
              />
              <span className="text-xs text-dp-muted">{b.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// The pop-up's body: a header (identity row + fact strip) over five tabs, Overview first and Model
// last; only the selected panel is mounted. The scrim, panel, close ×, Escape handling and player
// tab strip live in the shell, src/components/dp/PlayerDetailTabs.jsx, which renders this component
// for whichever player tab is active and holds the selected body tab (`bodyTab`/`onBodyTabChange`;
// uncontrolled without them). onCompare opens the shell's "+ Add player to compare" dropdown.
// Overview = Performance, Usage and Environment over the player's history, beside the rail; the header's
// Window select scopes the fact strip only.
export function PlayerDetailModal({
  playerId, myTeamName, onCompare = () => {}, onNavigateAway = () => {}, onOpenPlayerDetail = () => {},
  bodyTab, onBodyTabChange,
}) {
  const {
    player,
    dynastyScore,
    ownership,
    ktcValue,
    divergenceSignal,
    careerHistory,
    careerAvgPPG,
    comps,
    projection,
    mostRecentSeason,
    positionPeakPPG,
    availableSeasons,
  } = usePlayerProfile(playerId)
  const {
    careerStats, playersMap, playerRows, gameLogsByYear, nflScheduleByYear, teamContextByYear,
    nflState, liveWeeklyRows, scoringSettings, onNeedGameLogSeason, currentSeasonTotals,
    rosterTeams, oline, onNeedOline,
  } = useProfileData()

  // Lock background scroll while the full-viewport overlay is open.
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // PROVISIONAL(heuristic): per-game SD/mean over weeklyPoints — exact league weeks where served weeklyStats sum to the season, ratio-scaled otherwise · fallback rows lack per-week scoring keys · weeklyStats on every played row (D-47)
  const consistency = useMemo(() => computeConsistency(careerStats, playerId), [careerStats, playerId])
  const floorRiskSd = consistency?.sd ?? null
  // Best/worst single-season positional finish — moved from Market's retired Value set (market-model-view.md §7).
  const playerPosition = player?.position
  const ceilingFloor = useMemo(() => {
    const { ranksByPlayer, refByPosRank } = buildSeasonPositionRanks(careerStats, playersMap)
    return computeCeilingFloor(ranksByPlayer.get(playerId), playerPosition, refByPosRank)
  }, [careerStats, playersMap, playerId, playerPosition])

  // P5c — the shared season-phase rule picks the header (seasonPhase.js). `now` only matters for an
  // `off` payload (the pre-rollover window).
  const phase = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity -- read only for season_type 'off'; recomputed per nflState
    const now = Date.now()
    return seasonPhase(nflState, { now })
  }, [nflState])
  const inSeasonLayout = phase?.lead === 'current-plus-ros'
  const liveReady = liveWeeklyRows?.complete === true
  const liveSeason = liveReady ? liveWeeklyRows.year : null
  const liveLines = useMemo(
    () => (liveReady ? liveSeasonLines(liveWeeklyRows.weeks, scoringSettings) : null),
    [liveReady, liveWeeklyRows, scoringSettings])
  const liveRanks = useMemo(
    () => (liveLines ? rankDual(liveLines, playersMap) : null), [liveLines, playersMap])
  const pastLines = useMemo(
    () => (mostRecentSeason != null ? seasonLinesFromCareer(careerStats?.[mostRecentSeason]) : null),
    [careerStats, mostRecentSeason])
  const pastRanks = useMemo(() => (pastLines ? rankDual(pastLines, playersMap) : null), [pastLines, playersMap])
  const soFar = useMemo(() => {
    const line = liveLines?.[playerId]
    if (!line || line.games === 0) return null
    return {
      ppg: line.points / line.games, games: line.games,
      posRank: liveRanks?.get(playerId)?.posRank ?? null,
      posRankPpg: liveRanks?.get(playerId)?.posRankPpg ?? null,
    }
  }, [liveLines, liveRanks, playerId])
  // The rail, both phases: the top five at the position by total points (+ this player) — from the live
  // Sleeper rows in season, from careerStats[mostRecentSeason] otherwise.
  const railPeers = useMemo(() => {
    if (!inSeasonLayout) {
      return pastLines
        ? buildRankPeers({ lines: pastLines, ranks: pastRanks, playersMap, position: player.position, playerId })
        : []
    }
    if (!liveLines) return []
    return buildRankPeers({ lines: liveLines, ranks: liveRanks, playersMap, position: player.position, playerId })
  }, [inSeasonLayout, pastLines, pastRanks, liveLines, liveRanks, playersMap, player.position, playerId])
  // post / pre-rollover: the season just played is not in careerStats yet.
  const seasonLag = phase != null && !inSeasonLayout && mostRecentSeason != null
    && phase.lastCompleteSeason > mostRecentSeason

  // P5c — the game-log season switcher. Options: seasons played (careerStats) + the live season
  // (Sleeper weekly rows); newest first; default the newest. View-local UI state.
  const liveGames = liveLines?.[playerId]?.games ?? 0
  const gameLogSeasons = useMemo(() => {
    const set = new Set(availableSeasons)
    if (mostRecentSeason != null) set.add(mostRecentSeason)
    if (liveSeason != null && liveGames > 0) set.add(liveSeason)
    return [...set].sort((a, b) => b - a)
  }, [availableSeasons, mostRecentSeason, liveSeason, liveGames])
  const [pickedGameLogSeason, setPickedGameLogSeason] = useState(null)
  const gameLogSeason = pickedGameLogSeason != null && gameLogSeasons.includes(pickedGameLogSeason)
    ? pickedGameLogSeason : (gameLogSeasons[0] ?? null)
  const isLiveLog = gameLogSeason != null && gameLogSeason === liveSeason
  const onDemandLog = gameLogSeason != null && mostRecentSeason != null && gameLogSeason < mostRecentSeason
  useEffect(() => {
    if (onDemandLog) onNeedGameLogSeason?.(gameLogSeason)
  }, [onDemandLog, gameLogSeason, onNeedGameLogSeason])

  // Game log / Distribution (dp-v2 Slice 4a) — loader results for the season the card header's
  // switcher picks (default: the newest the player has). The live season reads Sleeper's weekly
  // rows instead (LiveGameLogSection); an absent or incomplete result degrades, never a
  // different season.
  const gameLogsResult = gameLogsByYear?.[gameLogSeason]
  const nflScheduleResult = nflScheduleByYear?.[gameLogSeason]

  // Shared season axis for Usage & efficiency and Availability & role (dp-v2 Slice 4b §3.2a) —
  // the last 5 seasons this player actually has a careerStats entry for (not 5 consecutive
  // calendar years), so a player whose recent seasons predate 2020 still shows real seasons in
  // the window rather than being padded with years he never played. Built once here so every
  // metric row and the games-played grid share the exact same x-axis.
  const axisSeasons = useMemo(
    () => careerHistory.slice(-5).map(h => h.season),
    [careerHistory]
  )

  // The Usage tab's live column — App.jsx's `liveSeasonUsable` rule. Out of season it is false.
  const liveUsable = useMemo(
    () => !!careerStats && usableLiveSeason(currentSeasonTotals, deriveDataSeason(careerStats)),
    [careerStats, currentSeasonTotals]
  )
  const usageLiveSeason = currentSeasonTotals?.season
  const liveLabel = phase?.liveSeasonComplete ? String(usageLiveSeason) : `${usageLiveSeason} so far`

  // Environment's OWN axis (dp-v2 Slice 4c §4.3) — the last 5 LEAGUE seasons, the same window
  // App.jsx's teamContext effect loads. Deliberately NOT `axisSeasons` above: that's the player's
  // last 5 seasons WITH DATA, which for an older player can be entirely disjoint from the loaded
  // window — every Environment bar would be void. Independent of any one player.
  const envAxisSeasons = useMemo(
    () => Object.keys(careerStats ?? {}).map(Number).sort().slice(-5),
    [careerStats]
  )

  // Overview Performance. This season follows the rank rail beside it (in-season layout + loaded weekly
  // rows), not the season-totals file, so the chart and the rail never disagree about a live rank.
  const liveOn = inSeasonLayout && liveReady && liveSeason === phase.liveSeason
  const perfSeries = useMemo(() => {
    // Live rows are skill positions only, so a K/DEF gets no live column.
    const live = liveOn && OVERALL_POSITIONS.includes(player.position)
      ? {
        season: phase.liveSeason,
        label: phase.liveSeasonComplete ? String(phase.liveSeason) : `'${String(phase.liveSeason).slice(-2)} so far`,
        lines: liveLines, ranks: liveRanks,
      }
      : null
    return buildPerformanceSeries({ careerStats, playersMap, playerId, position: player.position, axisSeasons, live })
  }, [liveOn, phase, liveLines, liveRanks, careerStats, playersMap, playerId, player.position, axisSeasons])
  const perfStrip = useMemo(() => {
    if (!OVERALL_POSITIONS.includes(player.position)) return { strip: { status: 'positions' }, season: null }
    if (inSeasonLayout) {
      const season = phase.liveSeason
      if (!liveOn) return { strip: { status: 'not-loaded' }, season }
      const schedule = nflScheduleByYear?.[season]?.complete ? nflScheduleByYear[season] : null
      const strip = weeklyStripFromLive({
        weeklyResult: liveWeeklyRows, scheduleIndex: buildRegWeekIndex(schedule), playersMap, playerId,
        position: player.position, playerTeam: player.team, scoringSettings,
        completedWeeks: phase.completedWeeks, regularWeeks: phase.regularWeeks,
      })
      return { strip, season }
    }
    const season = axisSeasons.at(-1)
    if (season == null) return { strip: null, season: null }
    const strip = weeklyStripFromCareer({
      season, seasonRows: careerStats[season], playersMap, playerId, position: player.position,
    })
    return { strip, season }
  }, [inSeasonLayout, liveOn, phase, liveWeeklyRows, nflScheduleByYear, scoringSettings, careerStats, playersMap,
    playerId, player.position, player.team, axisSeasons])

  // "Current season PPG" for the Next-season delta — the most recent season already returned by
  // the hook's own careerHistory, not a new field. null (not 0) when the player has no games
  // played in the most recent season, so the delta is omitted rather than inflated.
  const currentSeasonPPG = useMemo(
    () => careerHistory.find(h => h.isMostRecent)?.ppg ?? null,
    [careerHistory]
  )
  const nextSeasonDelta = (projection?.projectedPPG != null && currentSeasonPPG != null)
    ? projection.projectedPPG - currentSeasonPPG
    : null
  const projNextSeason = mostRecentSeason != null ? mostRecentSeason + 1 : null
  // The next tile's delta follows the record: a rest-of-season posterior moves from its preseason
  // prior (the movement the note describes); anything else keeps projection − last season's PPG.
  const ros = projection?.inSeason?.ros
  const nextDelta = Number.isFinite(ros?.value) && Number.isFinite(ros?.prior)
    ? ros.value - ros.prior
    : nextSeasonDelta

  const badges = useMemo(
    () => computeDynastySignalBadges(dynastyScore?.signals ?? null, player),
    [dynastyScore, player]
  )

  // POSITION IN PORTFOLIO — ktcValue ÷ Σ ktcValue over rows the user owns. Skips rows with a
  // null ktcValue in both numerator and denominator; "—" when the player isn't the user's.
  const isMine = myTeamName != null && ownership === myTeamName
  const portfolioShare = useMemo(() => {
    if (!isMine || ktcValue == null || !playerRows) return null
    const total = playerRows.reduce((sum, r) => (
      r.ownerTeamName === myTeamName && r.ktcValue != null ? sum + r.ktcValue : sum
    ), 0)
    return total > 0 ? (ktcValue / total) * 100 : null
  }, [isMine, ktcValue, playerRows, myTeamName])

  const liveBarSoFar = inSeasonLayout ? soFar : null
  const chartBars = useMemo(() => {
    const bars = careerHistory.slice(-5).map(h => ({
      key: `s${h.season}`,
      label: String(h.season),
      value: h.ppg,
      kind: h.isMostRecent && !liveBarSoFar ? 'latest' : 'historical',
    }))
    if (liveBarSoFar) {
      bars.push({ key: 'live', label: `'${String(phase.liveSeason).slice(-2)} so far`, value: liveBarSoFar.ppg, kind: 'latest' })
    }
    // Omit the projection bar entirely when there's no projection — never a zero-height bar.
    if (projection?.projectedPPG != null) {
      const projSeason = mostRecentSeason != null ? mostRecentSeason + 1 : null
      bars.push({
        key: 'proj',
        label: projSeason != null ? `'${String(projSeason).slice(-2)} ${projection.inSeason ? 'ROS' : 'proj'}` : (projection.inSeason ? 'ROS' : 'proj'),
        value: projection.projectedPPG,
        kind: 'projection',
      })
    }
    return bars
  }, [careerHistory, projection, mostRecentSeason, liveBarSoFar, phase])

  // View-only two-year-average rank + age caution (S3/S4a baseline B2) for the dynasty figure.
  const twoYear = useMemo(() => {
    const row = (playerRows ?? []).find(r => r.player_id === playerId)
    if (!row) return { entry: null, kind: null, ageSource: null }
    const entry = buildTwoYearRanks(playerRows, careerStats, playersMap).get(playerId) ?? null
    return {
      entry,
      kind: ageCaution(row, playersMap?.[playerId], careerStats),
      ageSource: cautionAge(playersMap?.[playerId], careerStats)?.source ?? null,
    }
  }, [playerRows, careerStats, playersMap, playerId])

  // popup-opp-before-after — the Opp/G before → now line: Market's Model-view result for this one player.
  // buildInSeasonPosteriors' per-player result depends only on that row (plus the league-wide basis check over
  // careerStats/live rows/playerMap, not the row list), so a one-row call equals Market's whole-list call.
  const inSeasonOpp = useMemo(() => {
    const row = (playerRows ?? []).find(r => r.player_id === playerId)
    if (!row) return null
    const res = buildInSeasonPosteriors({
      playerRows: [row], careerStats, dataSeason: deriveDataSeason(careerStats), playerMap: playersMap,
      currentSeasonTotals,
    })
    return res ? (res.byId.get(playerId) ?? null) : undefined
  }, [playerRows, playerId, careerStats, playersMap, currentSeasonTotals])

  const seasonsOfData = dynastyScore?.signals?.seasonsOfData ?? null

  const [localTab, setLocalTab] = useState('overview')
  const tab = bodyTab ?? localTab
  const setTab = onBodyTabChange ?? setLocalTab

  // The Window select and the fact strip: Market's window setting, window resolution, window stats
  // and ranks, so a value here equals Market's. Computed above the empty state — facts do not need
  // the model.
  const [windowId, setWindowId] = useMarketWindowId()
  const windows = useMemo(
    () => (careerStats ? availableWindows({ careerStats, currentSeasonTotals, liveUsable }) : []),
    [careerStats, currentSeasonTotals, liveUsable]
  )
  const activeWindow = useMemo(
    () => windows.find(w => w.id === windowId) ?? defaultWindow(windows),
    [windows, windowId]
  )
  // PROVISIONAL(heuristic): fact-strip shares credit a traded player's weeks to his season team when a window season's gamelogs are not loaded · the pop-up requests no gamelogs · complete gamelogs for every window season
  const stripLogs = useMemo(() => {
    if (!activeWindow) return null
    const dataSeason = deriveDataSeason(careerStats)
    const settled = activeWindow.seasons.every(y => y === dataSeason || gameLogsByYear?.[y] !== undefined)
    return settled ? (gameLogsByYear ?? null) : null
  }, [activeWindow, careerStats, gameLogsByYear])
  const windowStats = useMemo(
    () => (activeWindow
      ? buildWindowStats({ window: activeWindow, careerStats, currentSeasonTotals, playerMap: playersMap, gameLogsByYear: stripLogs })
      : null),
    [activeWindow, careerStats, currentSeasonTotals, playersMap, stripLogs]
  )
  const windowRanks = useMemo(
    () => (windowStats ? rankWindow(windowStats, MARKET_METRICS, rankOptionsFor(activeWindow)) : null),
    [windowStats, activeWindow]
  )
  // PROVISIONAL(heuristic): an FP/G median can rest on ratio-scaled weekly points · the row has no served weeklyStats, or they did not sum to the season · weeklyStats on every played row (D-47)
  const stripMedian = useMemo(() => {
    if (!windowStats?.get(playerId)) return null
    const weeks = buildWindowWeeks({ window: activeWindow, careerStats, currentSeasonTotals, pids: [playerId] }).get(playerId)
    return weeklyMedians(weeks, MARKET_METRICS.filter(m => m.kind === 'perGame')).fpPerG ?? null
  }, [windowStats, activeWindow, careerStats, currentSeasonTotals, playerId])
  const factItems = useMemo(
    () => buildFactStrip({
      position: player.position,
      ws: windowStats?.get(playerId) ?? null,
      rank: windowRanks?.[playerId] ?? null,
      fpPerGMedian: stripMedian,
    }),
    [player.position, windowStats, windowRanks, playerId, stripMedian]
  )

  const header = ownerLabel => (
    <div data-testid="popup-header" className="shrink-0">
      <IdentityRow
        playerId={playerId}
        player={player}
        ownerLabel={ownerLabel}
        windows={windows}
        activeWindow={activeWindow}
        onWindowChange={setWindowId}
        onCompare={onCompare}
        onNavigateAway={onNavigateAway}
      />
      <FactStrip items={factItems} position={player.position} />
    </div>
  )

  // ── Whole-modal empty state: id absent from playerRows entirely ──────────────────────────
  // Never dereference dynastyScore.score/.components/.signals below this point without it.
  // Header (facts need no model) and one line; no tabs.
  if (!dynastyScore) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto">
        {header(null)}
        <p className="px-7 pb-8 text-dp-muted text-sm">No dynasty data available for this player.</p>
      </div>
    )
  }

  const ownerLabel = ownership == null ? 'Unowned'
    : ownership === myTeamName ? 'Owned by you'
    : `Owned by ${ownership}`

  const tiles = [
    {
      key: 'dynasty',
      glossaryId: TILE_GLOSSARY_IDS.dynasty,
      label: 'DYNASTY SCORE',
      value: dynastyScore.score ?? '—',
      delta: dynastyScore.label && dynastyScore.label !== 'N/A' ? dynastyScore.label : null,
      deltaClass: 'text-dp-text-3',
      // riskLabel (Low/Med/High) intentionally dropped from this note — thresholds are Slice
      // iv's open question (master-plan §5.4). Only real seasons-of-data ships.
      labelMarker: <AgeCautionMarker kind={twoYear.kind} ageSource={twoYear.ageSource} textClass="text-xs" />,
      note: (
        <>
          {seasonsOfData != null ? `${seasonsOfData} season${seasonsOfData === 1 ? '' : 's'}` : null}
          <div><TwoYearRankCell entry={twoYear.entry} position={player.position} textClass={RANK_TEXT} /></div>
        </>
      ),
    },
    {
      key: 'market',
      glossaryId: TILE_GLOSSARY_IDS.market,
      label: 'MARKET VALUE',
      value: ktcValue != null ? ktcValue.toLocaleString() : '—',
      // PROVISIONAL(no-data): the 30-day KTC Δ (mk30/mk30dir in the mock) is omitted — the
      // ktcHist snapshot series is sparse pending a Tier-0 roadmap fix (master-plan §2.2/§2.4).
      // Slice iii's Portfolio 30D column shows the same gap; this is the first ship site.
      delta: null,
      deltaClass: '',
      note: divergenceSignal === 'undervalued' ? 'Model ranks above market'
          : divergenceSignal === 'overvalued'  ? 'Model ranks below market'
          : null,
    },
    {
      key: 'next',
      glossaryId: projection?.inSeason ? TILE_GLOSSARY_IDS.nextRos : TILE_GLOSSARY_IDS.next,
      // 2b-2 §8: a scored projection carries `inSeason`; its projectedPPG is then the rest-of-season posterior.
      label: projection?.inSeason ? 'REST OF SEASON' : inSeasonLayout ? `PROJECTED${projNextSeason != null ? ` · ${projNextSeason}` : ''}` : 'NEXT SEASON',
      value: projection?.projectedPPG != null ? projection.projectedPPG.toFixed(1) : '—',
      delta: nextDelta,
      deltaClass: nextDelta == null ? '' : nextDelta >= 0 ? 'text-dp-up-text' : 'text-dp-down-text',
      note: projection?.inSeason?.start
        ? `PPG · starter ${projection.inSeason.start.starterValue.toFixed(1)} × ${Math.round(projection.inSeason.start.fraction * 100)}% of ${projection.inSeason.start.remaining} games left · ${projection.inSeason.start.starts} starts`
        : projection?.inSeason
        ? `PPG · preseason ${projection.inSeason.ros.prior.toFixed(1)} → after ${projection.inSeason.n} G`
        : projection ? `PPG · ${projection.projectedGames} games projected` : null,
    },
    {
      key: 'floor',
      glossaryId: TILE_GLOSSARY_IDS.floor,
      label: 'FLOOR RISK',
      value: floorRiskSd != null ? `±${floorRiskSd.toFixed(1)}` : '—',
      delta: null,
      deltaClass: '',
      // riskLabel (Low/Med/High) intentionally dropped — see master-plan §5.4.
      note: (
        <>
          SD of per-game points
          {ceilingFloor && (
            <div data-testid="ceiling-floor" className="mt-1 flex flex-col gap-0.5" title={`Best and worst single-season finish by total points among all ${player.position}s who played that season, with the per-game rank beside it (min ${PPG_RANK_MIN_GAMES} games)`}>
              <div data-testid="ceiling-floor-best" className="flex flex-col">
                <span className="text-dp-muted-2">Best · {ceilingFloor.ceiling.season}</span>
                <RankPair prefix={player.position} rank={ceilingFloor.ceiling.rank} rankPpg={ceilingFloor.ceiling.rankPpg} />
              </div>
              <div data-testid="ceiling-floor-worst" className="flex flex-col">
                <span className="text-dp-muted-2">Worst · {ceilingFloor.floor.season}</span>
                <RankPair prefix={player.position} rank={ceilingFloor.floor.rank} rankPpg={ceilingFloor.floor.rankPpg} />
              </div>
            </div>
          )}
        </>
      ),
    },
  ]

  const driverRows = dynastyScore.components ? [
    { key: 'age',   label: 'Age-adjusted',  value: dynastyScore.components.ageAdjusted.value,       weight: dynastyScore.components.ageAdjusted.weight,       note: DRIVER_NOTES.ageAdjusted },
    { key: 'traj',  label: 'Trajectory',    value: dynastyScore.components.trajectory.value,         weight: dynastyScore.components.trajectory.weight,         note: DRIVER_NOTES.trajectory },
    { key: 'level', label: 'Current level', value: dynastyScore.components.currentLevel.value,       weight: dynastyScore.components.currentLevel.weight,       note: DRIVER_NOTES.currentLevel },
    { key: 'opp',   label: 'Opportunity',   value: dynastyScore.components.opportunityQuality.value, weight: dynastyScore.components.opportunityQuality.weight, note: DRIVER_NOTES.opportunityQuality },
    { key: 'rel',   label: 'Reliability',   value: dynastyScore.components.reliability.value,        weight: dynastyScore.components.reliability.weight,        note: DRIVER_NOTES.reliability },
  ] : []

  const hasAdjustmentChips = projection?.adjustmentSummary?.length > 0
  // comps is null (not just []) when careerStats/positionPeakPPG aren't ready or the player is
  // a prospect (usePlayerProfile.js) — guard both shapes, not just the empty-array case.
  const hasComps = (comps?.length ?? 0) > 0

  return (
    // Below md the whole body (header included) scrolls as one; from md the header and tab row stay
    // put and the selected panel scrolls.
    <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto md:overflow-hidden">
      {header(ownerLabel)}

      <div role="tablist" aria-label="Player detail" className="flex gap-6 px-7 border-b border-dp-border overflow-x-auto shrink-0">
        {BODY_TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            data-testid={`body-tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`text-[13px] py-2.5 whitespace-nowrap ${
              tab === t.id ? 'text-dp-text font-semibold border-b-2 border-dp-text' : 'text-dp-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div role="tabpanel" data-testid="body-panel-overview" className="md:flex-1 md:min-h-0 md:overflow-y-auto dpwide:overflow-hidden flex flex-col dpwide:flex-row">
          <div data-testid="overview-main" className="flex-1 min-w-0 dpwide:overflow-y-auto pt-5">
            <div className="px-7 pb-6">
              <div data-testid="overview-performance" className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
                <OverviewPerformance
                  position={player.position}
                  series={perfSeries}
                  strip={perfStrip.strip}
                  stripSeason={perfStrip.season}
                  stripLabel={perfStrip.season == null ? null : String(perfStrip.season)}
                />
              </div>
            </div>
            <div className="2xl:grid 2xl:grid-cols-2 2xl:gap-x-6 2xl:px-7">
              {USAGE_GRID_ROWS[player.position] && (
                <div className="px-7 pb-6 2xl:px-0 min-w-0">
                  <div data-testid="overview-usage" className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
                    <OverviewUsage
                      careerStats={careerStats}
                      playersMap={playersMap}
                      playerId={playerId}
                      position={player.position}
                      axisSeasons={axisSeasons}
                      gameLogsByYear={gameLogsByYear}
                      currentSeasonTotals={currentSeasonTotals}
                      liveUsable={liveUsable}
                    />
                  </div>
                </div>
              )}
              <div className={`px-7 pb-6 2xl:px-0 min-w-0 ${USAGE_GRID_ROWS[player.position] ? '' : '2xl:col-span-2'}`}>
                <div data-testid="overview-environment" className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
                  <OverviewEnvironment
                    careerStats={careerStats}
                    teamContextByYear={teamContextByYear}
                    playerId={playerId}
                    envAxisSeasons={envAxisSeasons}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* A sibling of the main column, never inside it: from dpwide it has its own scroll and does
              not move with the main column; below, it stacks underneath. */}
          <div data-testid="overview-rail" className="w-full dpwide:w-[300px] 2xl:w-[360px] shrink-0 dpwide:border-l border-dp-border bg-dp-chrome px-5 py-[22px] flex flex-col gap-[18px] dpwide:overflow-y-auto">
            {inSeasonLayout && (
              <div data-testid="rail-sofar">
                <div className="text-xs">
                  {/* The label classes sit on the trigger, not the row, so the popover panel does not inherit uppercase mono. */}
                  <DefinitionPopover term={GLOSSARY[TILE_GLOSSARY_IDS.sofar].label} gloss={GLOSSARY[TILE_GLOSSARY_IDS.sofar].definition}>
                    <span className="font-dp-mono tracking-[0.08em] text-dp-muted uppercase">{`${phase.liveSeason} SO FAR`}</span>
                  </DefinitionPopover>
                </div>
                <div className="flex items-baseline gap-1.5 mt-1.5">
                  <span className="font-dp-mono text-[21px] font-semibold text-dp-text">{soFar ? soFar.ppg.toFixed(1) : '—'}</span>
                </div>
                <div className={`${RANK_TEXT} text-dp-muted mt-1`}>
                  {soFar
                    ? <>{soFar.posRank != null && <><RankPair prefix={player.position} rank={soFar.posRank} rankPpg={soFar.posRankPpg} />{' · '}</>}{soFar.games} G</>
                    : liveReady ? 'No games yet' : 'Weekly stats not loaded'}
                </div>
              </div>
            )}

            <div data-testid="rank-rail">
              <div className={`${MICRO_LABEL} text-dp-muted-2 mb-2.5`}>
                {inSeasonLayout ? `RANK · ${phase.liveSeason} SO FAR` : mostRecentSeason != null ? `RANK · ${mostRecentSeason}` : 'RANK'}
              </div>
              {inSeasonLayout && railPeers.length === 0 ? (
                <p className="text-xs text-dp-muted">No {phase.liveSeason} games loaded.</p>
              ) : (
              <div className="flex flex-col gap-1.5">
                {railPeers.length > 0 && (
                  <div data-testid="rank-rail-head" className={`${MICRO_LABEL} flex items-center gap-2.5 px-2 text-dp-muted-2`}>
                    <span className="w-[28px]" title="Rank by total points">TOT</span>
                    <span className="w-[28px]" title={RANK_PAIR_TITLE}>/G</span>
                    <span className="flex-1" />
                    <span title="Points per game">PPG</span>
                  </div>
                )}
                {railPeers.map((p, i) => (
                  p === null ? (
                    <div key={`ellipsis-${i}`} className="text-center text-dp-muted text-xs">···</div>
                  ) : (
                    <div
                      key={p.player_id}
                      className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md ${p.player_id === playerId ? 'bg-dp-up-bg' : ''}`}
                    >
                      <span data-testid="rail-rank-tot" className={`font-dp-mono ${RANK_TEXT} text-dp-muted w-[28px]`}>{p.positionRank}</span>
                      <span data-testid="rail-rank-ppg" className={`font-dp-mono ${RANK_TEXT} text-dp-muted w-[28px]`}>{p.positionRankPpg ?? '—'}</span>
                      <span className={`flex-1 ${RANK_TEXT} truncate ${p.player_id === playerId ? 'text-dp-up-text' : 'text-dp-text-2'}`}>
                        {p.full_name}
                      </span>
                      <span data-testid="rail-ppg" className={`font-dp-mono ${RANK_TEXT} ${p.player_id === playerId ? 'text-dp-up-text' : 'text-dp-text-2'}`}>
                        {p.ppg != null ? p.ppg.toFixed(1) : '—'}
                      </span>
                    </div>
                  )
                ))}
              </div>
              )}
            </div>

            <div className="h-px bg-dp-border" />
            <AvailabilityRoleSection careerStats={careerStats} playerId={playerId} axisSeasons={axisSeasons} />

            <div className="h-px bg-dp-border" />
            <button
              type="button"
              data-testid="overview-model-link"
              onClick={() => setTab('model')}
              className="text-left text-xs text-dp-muted hover:text-dp-text-2"
            >
              Model view → dynasty score, projection, drivers and signals
            </button>
          </div>
        </div>
      )}

      {tab === 'game-log' && (
        <div role="tabpanel" data-testid="body-panel-game-log" className="md:flex-1 md:min-h-0 md:overflow-y-auto pt-5">
          <div className="px-7 pb-6">
            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div className="flex items-baseline justify-between gap-3 mb-3.5">
                <div className="text-[13px] font-semibold text-dp-text">Game log</div>
                {gameLogSeasons.length > 1 && (
                  <select
                    data-testid="game-log-season"
                    aria-label="Game log season"
                    value={gameLogSeason}
                    onChange={e => setPickedGameLogSeason(Number(e.target.value))}
                    className="font-dp-mono text-xs bg-dp-chip text-dp-text-2 border border-dp-border rounded-md px-2 py-1"
                  >
                    {gameLogSeasons.map(s => (
                      <option key={s} value={s}>
                        {s === liveSeason && !phase?.liveSeasonComplete ? `${s} · so far` : String(s)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {isLiveLog ? (
                <LiveGameLogSection
                  weeklyResult={liveWeeklyRows}
                  scheduleResult={nflScheduleByYear?.[liveSeason]}
                  playerId={playerId}
                  position={player.position}
                  season={gameLogSeason}
                  playerTeam={player.team}
                  scoringSettings={scoringSettings}
                  playerName={player.full_name}
                />
              ) : (
                <GameLogSection
                  careerStats={careerStats}
                  gameLogsResult={gameLogsResult}
                  scheduleResult={nflScheduleResult}
                  playerId={playerId}
                  position={player.position}
                  season={gameLogSeason}
                  playerName={player.full_name}
                  isRookie={dynastyScore.isRookie ?? false}
                  loading={onDemandLog && typeof onNeedGameLogSeason === 'function'
                    && (gameLogsByYear?.[gameLogSeason] === undefined || nflScheduleByYear?.[gameLogSeason] === undefined)}
                />
              )}
            </div>
          </div>
          <div className="px-7 pb-6">
            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div className="text-[13px] font-semibold text-dp-text mb-3.5">Distribution</div>
              <DistributionSection careerStats={careerStats} playerId={playerId} consistency={consistency} />
            </div>
          </div>
        </div>
      )}

      {tab === 'usage' && (
        <div role="tabpanel" data-testid="body-panel-usage" className="md:flex-1 md:min-h-0 md:overflow-y-auto pt-5">
          <div className="px-7 pb-6">
            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div className="text-[13px] font-semibold text-dp-text mb-3.5">Usage &amp; efficiency</div>
              <UsageEfficiencySection
                careerStats={careerStats}
                playersMap={playersMap}
                playerId={playerId}
                position={player.position}
                axisSeasons={axisSeasons}
                playerRows={playerRows}
                gameLogsByYear={gameLogsByYear}
                currentSeasonTotals={currentSeasonTotals}
                liveUsable={liveUsable}
                liveLabel={liveLabel}
                liveSeasonComplete={!!phase?.liveSeasonComplete}
              />
              {IN_SEASON_POSITIONS.includes(player.position) && (
                <div data-testid="usage-opp-live" className="mt-4 pt-3 border-t border-dp-border flex items-baseline gap-3">
                  <DefinitionPopover term="In-season Opp/G" gloss="Opportunities per game — QB: pass attempts + carries; RB/WR/TE: carries + targets. Before: the most recent of the last three seasons with 4+ games. Now: this season so far. The same numbers as Market's Model view.">
                    <span className="text-xs text-dp-text-2 w-[112px] inline-block truncate text-left">In-season Opp/G</span>
                  </DefinitionPopover>
                  {inSeasonOpp === undefined ? (
                    <span className="font-dp-mono text-xs text-dp-muted">— <span className="font-sans text-xs">No in-progress season loaded</span></span>
                  ) : oppBeforeAfter(inSeasonOpp) != null ? (
                    <span className="font-dp-mono text-xs text-dp-text">{oppBeforeAfter(inSeasonOpp)}</span>
                  ) : inSeasonOpp?.newRole ? (
                    <span className="font-dp-mono text-xs text-dp-text">
                      {inSeasonOpp.oppNow.toFixed(1)} this season
                      <span title={NEW_ROLE_TITLE} className="ml-1 font-dp-mono text-xs px-1.5 py-0.5 rounded bg-dp-chip text-dp-text-2 whitespace-nowrap">new role</span>
                    </span>
                  ) : (
                    <span className="font-dp-mono text-xs text-dp-muted">—</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'team' && (
        <div role="tabpanel" data-testid="body-panel-team" className="md:flex-1 md:min-h-0 md:overflow-y-auto pt-5">
          <div className="px-7 pb-6">
            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <DepthSection
                playerId={playerId}
                team={player.team}
                playersMap={playersMap}
                rosterTeams={rosterTeams}
                myTeamName={myTeamName}
                playerRows={playerRows}
                careerStats={careerStats}
                currentSeasonTotals={currentSeasonTotals}
                liveUsable={liveUsable}
                liveWeeklyRows={liveWeeklyRows}
                scoringSettings={scoringSettings}
                gameLogsByYear={gameLogsByYear}
                oline={oline}
                onNeedOline={onNeedOline}
                onOpenPlayerDetail={onOpenPlayerDetail}
                liveSeason={nflState?.season ? parseInt(nflState.season, 10) : null}
              />
            </div>
          </div>
          <div className="px-7 pb-6">
            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div className="text-[13px] font-semibold text-dp-text mb-3.5">Environment</div>
              <EnvironmentSection
                careerStats={careerStats}
                teamContextByYear={teamContextByYear}
                playerId={playerId}
                envAxisSeasons={envAxisSeasons}
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'model' && (
        <div role="tabpanel" data-testid="body-panel-model" className="md:flex-1 md:min-h-0 md:overflow-y-auto pt-5">
          <div className="px-7 pb-6 flex flex-col gap-5">
            <div data-testid="model-figures" className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div className="text-[13px] font-semibold text-dp-text mb-3.5">Model</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
                {tiles.map(t => (
                  <div key={t.key} data-testid={`tile-${t.key}`}>
                    <div className="text-xs">
                      {/* The label classes sit on the trigger, not the row, so the popover panel does not inherit uppercase mono. */}
                      <DefinitionPopover term={GLOSSARY[t.glossaryId].label} gloss={GLOSSARY[t.glossaryId].definition}>
                        <span className="font-dp-mono tracking-[0.08em] text-dp-muted uppercase">{t.label}</span>
                      </DefinitionPopover>
                      <span className="font-dp-mono tracking-[0.08em] text-dp-muted uppercase">{t.labelMarker}</span>
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-1.5">
                      <span className="font-dp-mono text-[21px] font-semibold text-dp-text">{t.value}</span>
                      {t.delta != null && (
                        <span className={`text-xs font-semibold ${t.deltaClass}`}>
                          {typeof t.delta === 'number' ? `${t.delta >= 0 ? '+' : ''}${t.delta.toFixed(1)}` : t.delta}
                        </span>
                      )}
                    </div>
                    {t.note && <div className="text-xs text-dp-muted mt-1">{t.note}</div>}
                  </div>
                ))}
              </div>
            </div>
            {seasonLag && (
              <p data-testid="season-lag-note" className="text-xs text-dp-muted">
                The {phase.lastCompleteSeason} season is over. These tiles compare {mostRecentSeason} with {mostRecentSeason + 1} until Sleeper rolls over to {phase.lastCompleteSeason + 1}.
              </p>
            )}

            <CareerPpgChart
              testId="career-chart-model"
              title="Career PPG · projection band"
              // PROVISIONAL(mock-copy): reworded from the mock's "next season 22.1 ±3.4" —
              // that phrasing reads as a projection interval, which this app doesn't
              // compute. ±sd here is the historical per-game SD (Floor-risk tile).
              caption={`career avg ${careerAvgPPG.toFixed(1)} · ${projection?.inSeason ? 'rest of season' : inSeasonLayout ? `${projNextSeason} projection` : 'next season'} ${projection?.projectedPPG != null ? projection.projectedPPG.toFixed(1) : '—'} · ±${floorRiskSd != null ? floorRiskSd.toFixed(1) : '—'} per-game SD`}
              bars={chartBars}
            />

            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div className="text-[13px] font-semibold text-dp-text mb-1">What drives the score</div>
              <p className="text-xs text-dp-muted mb-3.5">Relative contribution — bars don't sum to the score.</p>
              {driverRows.length === 0 ? (
                dynastyScore.signals?.isProspect ? (
                  // Prospect path: components are deliberately null, not missing — the score
                  // comes from draft capital x age x market value (computeProspectScore), not
                  // the five weighted veteran components. Every other components:null path below
                  // keeps the generic "not available" copy, which is honest for those — they are
                  // genuine data gaps (unproven vet / stale data / non-finite / non-skill
                  // position), not a modelling choice.
                  //
                  // draftCapital is THIS LEAGUE'S rookie-draft pick (App.jsx builds it from
                  // getDraftPicks(rookieDraft.draft_id)), NOT the NFL draft slot — see CLAUDE.md's
                  // "Intentional divergence" invariant. It must stay labelled as such: a bare
                  // "Drafted Round 1, Pick 3" reads as an NFL draft position and can contradict it.
                  <p className="text-xs text-dp-muted italic">
                    Scored on the prospect path — draft capital and market value, not the weighted components below.
                    {dynastyScore.signals?.draftCapital != null && (
                      <> League rookie draft: Round {dynastyScore.signals.draftCapital.round}, Pick {dynastyScore.signals.draftCapital.pick}.</>
                    )}
                  </p>
                ) : (
                  <p className="text-xs text-dp-muted italic">Component breakdown not available for this player.</p>
                )
              ) : (
                <div className="flex flex-col gap-2.5">
                  {driverRows.map(d => (
                    <div key={d.key}>
                      <div className="flex items-center gap-2.5 text-xs">
                        <span className="w-[104px] text-dp-muted shrink-0">{d.label}</span>
                        <div className="flex-1 bg-dp-border-row rounded-[3px] h-1.5 overflow-hidden">
                          <div className="h-1.5 rounded-[3px] bg-dp-up" style={{ width: `${Math.max(0, Math.min(100, d.value))}%` }} />
                        </div>
                        <span className="font-dp-mono w-[26px] text-right text-dp-text">{d.value}</span>
                        <span className="font-dp-mono w-[30px] text-right text-dp-muted-2 text-xs">{Math.round(d.weight * 100)}%</span>
                      </div>
                      <div className="text-xs text-dp-muted ml-[114px] mt-0.5">{d.note}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {badges.length > 0 && (
              <div data-testid="model-signals" className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
                <div>
                  <div className={`${MICRO_LABEL} text-dp-muted-2 mb-2.5`}>SIGNALS</div>
                  <div className="flex flex-col gap-2">
                    {badges.map(b => (
                      <div key={b.key} className="flex gap-2.5 items-start">
                        <span className={`w-[5px] h-[5px] rounded-full mt-1.5 shrink-0 ${TONE_DOT[b.tone]}`} />
                        <div>
                          <div className="text-xs font-semibold text-dp-text-strong">{b.label}</div>
                          <div className="text-xs text-dp-muted leading-relaxed">{b.body}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div className="text-[13px] font-semibold text-dp-text mb-3.5">Why next season</div>
              {!hasAdjustmentChips && !hasComps ? (
                <p className="text-xs text-dp-muted italic">No projection detail available yet.</p>
              ) : (
                <>
                  {hasAdjustmentChips && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {projection.adjustmentSummary.map((text, i) => (
                        <span key={i} className="text-xs px-2.5 py-1 rounded-[7px] bg-dp-chip text-dp-text-2 border border-dp-border">
                          {text}
                        </span>
                      ))}
                    </div>
                  )}
                  {hasComps && (
                    <>
                      <div className="text-[13px] font-semibold text-dp-text mt-5 mb-3">Closest career comps</div>
                      <div className="flex flex-col gap-2.5">
                        {comps.map(c => {
                          const n = Math.min(c.theirSubsequentSeasons.length, 2)
                          const avgPPG = n > 0
                            ? (c.theirSubsequentSeasons.slice(0, 2).reduce((a, b) => a + b, 0) / n) * (positionPeakPPG?.[player.position] ?? 20)
                            : null
                          return (
                            <div key={c.player_id} className="flex items-center gap-3">
                              <span className="text-xs w-[130px] text-dp-text-2 truncate">{c.full_name}</span>
                              <div className="flex-1 h-[5px] rounded-[3px] bg-dp-border-row overflow-hidden">
                                <div className="h-[5px] rounded-[3px] bg-dp-up" style={{ width: `${c.similarity}%` }} />
                              </div>
                              <span className="font-dp-mono text-xs text-dp-muted w-[34px] text-right">{c.similarity}%</span>
                              <span className="text-xs text-dp-muted w-[96px] text-right">
                                {avgPPG != null ? `${avgPPG.toFixed(1)} PPG next ${n}` : '—'}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]">
              <div>
                <div className={`${MICRO_LABEL} text-dp-muted-2`}>POSITION IN PORTFOLIO</div>
                <div className="flex items-baseline gap-2 mt-2.5">
                  <span className="font-dp-mono text-[26px] font-semibold text-dp-text">
                    {portfolioShare != null ? `${portfolioShare.toFixed(1)}%` : '—'}
                  </span>
                </div>
                <div className="text-xs text-dp-muted leading-relaxed mt-1.5">
                  {portfolioShare != null
                    ? "Share of your roster's total market value."
                    : isMine ? 'Market value unavailable.' : 'Not on your roster.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
