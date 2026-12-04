import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ProfileDataContext } from './context/ProfileDataContext'
import {
  getNFLState,
  getUserByUsername,
  getLeaguesForUser,
  getLeague,
  getLeagueUsers,
  getLeagueRosters,
  getLeagueDrafts,
  getDraftPicks,
  getTradedPicks,
  getMatchups,
  getAllPlayers,
} from './api/sleeper'
import { loadCareerHistory, loadCurrentSeasonTotals } from './api/sleeperStats'
import { loadCollegeStats, countCollegeCoverage, collegeFetchYears } from './api/cfbd'
import { loadNflDraftPicks } from './api/nflDraft'
import { loadCurrentRoster } from './api/nflRoster'
import { loadAdvStats, loadAdvStatsForSeason } from './api/advStats'
import { loadTeamContext } from './api/teamContext'
import { loadNflGameLogs } from './api/nflGameLogs'
import { loadNflSchedule } from './api/nflSchedule'
import { loadNflOline, OLINE_EMPTY } from './api/nflOline'
import { loadDefenceWeeklyRows } from './api/defenceWeekly'
import { qbWeeklyLoadPlan, loadQbWeeklyRows } from './api/qbWeekly'
import { defenceLoadPlan, buildDefenceSeasonAllowed } from './utils/opponentStrength'
import { deriveDataSeason } from './utils/environment'
import {
  startersFromMatchups, buildStarterPool, resolvePercentileBasis, isLivePoolResolved, isPriorRowsPending,
} from './utils/starterPercentiles'
import { isRelevantPlayer, rosterStatusOf } from './utils/relevance'
import { weekScoresFromMatchups } from './utils/weeklyMatchup'
import { matchCollegeToSleeper } from './utils/collegeMatch'
import { matchNflDraftToSleeper } from './utils/nflDraftMatch'
import { computeCollegeMetrics } from './utils/collegeMetrics'
import { computeNextSeasonProjection } from './utils/seasonProjection'
import { buildPreseasonQbShares } from './utils/qbTakeover'
import { buildRookieDynastyPriors } from './utils/prospectPrior'
import { computeEmpiricalAgeCurves, computeDynastyScore, computeMarketDivergence, computePositionalRanks, computeRoleRanks } from './utils/dynastyScore'
import { getKTCValues } from './api/ktc'
import { matchKTCToSleeper } from './utils/ktcMatch'
import { loadKtcHistory } from './utils/ktcHistory'
import { loadEnrichment } from './api/enrichment'
import { loadPlayerIds } from './api/playerIds'
import { writeProjectionSnapshot, loadPriorSnapshotTeams, shouldWriteProjectionSnapshot, deriveProjectionBasis } from './utils/projectionSnapshot'
import { buildScoringPosteriors, buildQbLiveStates, buildInSeasonLevel, buildProspectLevel, applyInSeasonProjection, usableLiveSeason, withBaseDynastyScores } from './utils/inSeasonScoring'
import { loadFrozenPrior } from './api/frozenPrior'
import { computeTeamContext, computeQBQualityByTeam, computeHistoricalTeamTotals, computeHistoricalShares, applyQBQualityModifier } from './utils/teamContext'
import { alignStarterSlots, splitRosterIds, rosteredPlayers } from './utils/rosterSlots'
import { WeekView } from './components/week/WeekView'
import { Portfolio } from './components/portfolio/Portfolio'
import { Market } from './components/market/Market'
import { Teams } from './components/teams/Teams'
import { TeamDetail } from './components/teams/TeamDetail'
import { PlayerDetailTabs } from './components/dp/PlayerDetailTabs'
import { LeagueView } from './components/league/LeagueView'
import { Board } from './components/board/Board'
import { Trade } from './components/trade/Trade'
import { AppShell } from './components/shell/AppShell'
import { CareerLoadProgressBar } from './components/shell/CareerLoadProgressBar'
import { ClearCacheButton } from './components/shell/ClearCacheButton'
import { ExportDataButton } from './components/shell/ExportDataButton'
import { isRookieSeason, DEFAULT_ROUTE } from './components/shell/navItems'
import { addTab, removeTab } from './utils/tabState'
import { selectRookieDraft } from './utils/rookieDraft'
import { useTeamHistoryLoader } from './hooks/useTeamHistoryLoader'
import { useGameLogSeasonLoader } from './hooks/useGameLogSeasonLoader'
import { selectLiveWeekly } from './utils/liveSeasonLog'
import { deriveFirstLiveSeason } from './utils/tradedPicks'
import { parseKtcPickRows } from './utils/ktcPicks'

// ---------------------------------------------------------------------------
// localStorage persistence helpers
// ---------------------------------------------------------------------------
const LS_USER       = 'sleeper-user'
const LS_LEAGUE     = 'sleeper-league'

// Player detail pop-up (1b Slice v) — max simultaneously open tabs. The compare matrix puts one
// column per tab in a fixed-width panel.
const TAB_CAP = 4

// Player detail pop-up's Environment section (dp-v2 Slice 4c) — the multi-season teamContext
// window width. Eager, permanently cached, same pattern as every other side-load in this file.
const ENV_SEASONS = 5
function loadStoredUser()    { try { return JSON.parse(localStorage.getItem(LS_USER))   ?? null } catch { return null } }
function loadStoredLeague()  { try { return JSON.parse(localStorage.getItem(LS_LEAGUE)) ?? null } catch { return null } }
function saveStoredUser(u)   { localStorage.setItem(LS_USER,   JSON.stringify(u)) }
function saveStoredLeague(l) { localStorage.setItem(LS_LEAGUE, JSON.stringify(l)) }
function clearStoredUser()   { localStorage.removeItem(LS_USER) }
function clearStoredLeague() { localStorage.removeItem(LS_LEAGUE) }

function scoringLabel(rec) {
  if (rec === 1) return 'PPR'
  if (rec === 0.5) return 'Half PPR'
  return 'Standard'
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------
function App() {
  const [nflState, setNflState] = useState(null)
  const [nflError, setNflError] = useState(null)

  const [username, setUsername] = useState('')
  const [user, setUser] = useState(null)
  const [userError, setUserError] = useState(null)
  const [userLoading, setUserLoading] = useState(false)

  const [leagues, setLeagues] = useState(null)
  const [leaguesLoading, setLeaguesLoading] = useState(false)

  const [selectedLeague, setSelectedLeague] = useState(null)
  const [leagueData, setLeagueData] = useState(null)
  const [leagueLoading, setLeagueLoading] = useState(false)
  const [leagueError, setLeagueError] = useState(null)

  const [careerStats, setCareerStats] = useState(null)
  const [careerLoadProgress, setCareerLoadProgress] = useState(null)
  // D1a — { [season]: 'cache-hit'|'data-store'|'live-api' }, collected via loadCareerHistory's
  // onSeasonPath callback. Lives in its own state, never as a key on careerStats (23 call sites
  // derive the season list from Object.keys(careerStats)).
  const [careerProvenance, setCareerProvenance] = useState(null)
  const [collegeMatches, setCollegeMatches] = useState(null)
  // loadCollegeStats() has resolved or rejected (CFBD attempt settled) — snapshot-write gate
  const [collegeSettled, setCollegeSettled] = useState(false)
  // D1a — per-year × category player counts (countCollegeCoverage), for the snapshot's
  // inputStatus.college. null means the loader rejected, distinct from resolving empty.
  const [collegeCoverage, setCollegeCoverage] = useState(null)

  const [autoLoading, setAutoLoading] = useState(false)
  const [autoLoadError, setAutoLoadError] = useState(null)
  const [initialStoredLeague] = useState(() => loadStoredLeague())

  // ── Player detail pop-up (1b Slice ii, widened to multi-tab in Slice v) ──────────────────
  // Cross-surface state: the pop-up outlives any one table and must be openable from
  // Portfolio, Market and (later) the Explorer, so it lives here rather than in a view-local
  // hook. tabs[] holds open player_ids in open order (max TAB_CAP); activeTab is which one's
  // body is showing.
  const [tabs, setTabs] = useState([])
  const [activeTab, setActiveTab] = useState(null)

  // openPlayerDetail(id)'s signature is unchanged from Slice ii — Market.jsx and Portfolio.jsx
  // call it exactly as before and need no edits. FIFO-eviction (addTab) and neighbour-activation
  // (removeTab) are pure functions in utils/tabState.js — extracted for unit-testing, not for
  // reuse elsewhere.
  const openPlayerDetail = useCallback(id => {
    setTabs(prev => addTab(prev, id, TAB_CAP))
    setActiveTab(id)
  }, [])

  // Closes the whole pop-up.
  const closePlayerDetail = useCallback(() => {
    setTabs([])
    setActiveTab(null)
  }, [])

  // Removes one tab. When it was the active one, activates its left neighbour; closing the last
  // tab closes the pop-up (removeTab returns activeTab: null).
  const closeTab = useCallback(id => {
    const result = removeTab(tabs, activeTab, id)
    setTabs(result.tabs)
    setActiveTab(result.activeTab)
  }, [tabs, activeTab])

  // KTC dynasty values — optional market signal, null when unavailable
  const [ktcMap, setKtcMap] = useState(null)
  // D1a — raw scraped row count (players + the ~36 pick rows matchKTCToSleeper drops), for the
  // snapshot's inputStatus.ktc.detail.rows. Set in the same cancelled-guarded callback below.
  const [ktcRowCount, setKtcRowCount] = useState(null)
  // Historical KTC snapshot series (Projection C2) — null until loader resolves
  const [ktcHistory, setKtcHistory] = useState(null)
  // dp-v2 Slice 7 — the 36 pick-priced rows (name shape `<YYYY> <Early|Mid|Late> <1st..4th>`),
  // parsed from the SAME raw ktcPlayers the KTC effect below already fetches — one request, two
  // parses (matchKTCToSleeper for players, parseKtcPickRows for picks). null until that resolves.
  const [ktcPickTable, setKtcPickTable] = useState(null)
  // Sleeper's traded_picks for the current league — null until loaded. Rows key on roster_id
  // (an int), never a user id; resolved to a display name via leagueData.rosterTeams downstream.
  const [tradedPicks, setTradedPicks] = useState(null)

  // Enrichment overlay — null until fetched; consumers treat null as "no enrichment"
  const [enrichmentMap, setEnrichmentMap] = useState(null)

  // Matched draft entries keyed by Sleeper player_id (D1) — null until both picks + playersMap are ready
  const [nflDraftMatches, setNflDraftMatches] = useState(null)
  // loadNflDraftPicks() has resolved or rejected (draft attempt settled) — snapshot-write gate
  const [nflDraftSettled, setNflDraftSettled] = useState(false)
  // D1a — { [year]: pickCount }, derived in the loader's own .then from its returned object
  // (src/api/nflDraft.js stays untouched — a bare file-level CR-06 trigger). null = rejected.
  const [nflDraftCoverage, setNflDraftCoverage] = useState(null)
  // nflverse current-season roster — { activeIds, year, complete, byId }; null until loader resolves
  const [nflRoster, setNflRoster] = useState(null)
  // nflverse advanced stats (view-only) — { byId, year, complete, rowCount }; null until loader resolves
  const [advStats, setAdvStats] = useState(null)
  // nflverse advanced stats for the live season (view-only) — { byId, year, complete, rowCount };
  // null until the loader resolves (pending), never null on failure (see the effect below).
  const [advStatsLive, setAdvStatsLive] = useState(null)
  // nflverse oline depth (src/api/nflOline.js) — view-only; loaded on demand once the team depth
  // chart first mounts. null = not requested / pending; the loader result otherwise.
  const [olineLive, setOlineLive] = useState(null)
  const [olineRequested, setOlineRequested] = useState(false)
  const onNeedOline = useCallback(() => setOlineRequested(true), [])
  // nflverse team-context pack (src/api/teamContext.js) — view-only, per-season, team-keyed.
  // NOT src/utils/teamContext.js, whose `teamContext` memo above feeds projection/scoring.
  // Year-keyed, initial {}: an absent key means "not yet loaded", a resolved-but-empty entry
  // (complete: false) means "no file for that season" — consumers must branch on `complete`,
  // not on key presence, or the two cases read identically (see each loader's own header).
  const [teamContextByYear, setTeamContextByYear] = useState({})   // { [year]: loaderResult }
  const [gameLogsByYear,    setGameLogsByYear]    = useState({})   // { [year]: loaderResult }
  const [nflScheduleByYear, setNflScheduleByYear] = useState({})   // { [year]: loaderResult }
  const [defenceWeeklyByYear, setDefenceWeeklyByYear] = useState({})   // { [year]: loaderResult }
  // W2b-1 — the prior league's regular-season starters (view-only). Carries its own leagueId and every
  // reader gates on it, so it is deliberately NOT in the league-switch reset cascade.
  const [priorStarterWeeks, setPriorStarterWeeks] = useState({ status: 'idle', leagueId: null, season: null, starterWeeks: [] })
  const priorStartersRequestedFor = useRef(null)
  // P6b — the live season's weekly QB stat rows (src/api/qbWeekly.js) and whether that load has settled
  // (a failed load still settles) — the snapshot gate waits on it so a captured record never depends on a load race.
  const [qbWeekly, setQbWeekly] = useState(null)
  const [qbWeeklySettled, setQbWeeklySettled] = useState(false)
  // in-season-app-read.md §3 — the live (in-progress) season's partial season-totals. A SEPARATE
  // slice from careerStats: nothing here writes careerStats or dataSeason, and no scoring module
  // reads this state (the isolation guarantee the task file's §5 test asserts).
  const [currentSeasonTotals, setCurrentSeasonTotals] = useState(null)
  // The live-season load has resolved or rejected — snapshot-write gate (2b-1). The daily snapshot is
  // first-write-wins, so only a non-superseded run may open it.
  const [liveSeasonSettled, setLiveSeasonSettled] = useState(false)
  // Frozen in-season prior (src/api/frozenPrior.js); null = not yet settled.
  const [frozenPrior, setFrozenPrior] = useState(null)
  // Prior-snapshot team map for team-change detection (best-effort, forward-only)
  const [priorTeamByPlayer, setPriorTeamByPlayer] = useState(null)
  // loadPriorSnapshotTeams() has resolved or rejected (prior-team attempt settled) — snapshot-write gate
  const [priorTeamSettled, setPriorTeamSettled] = useState(false)
  // nflverse player-id crosswalk index (CR-31) — the KTC / draft / college joins' primary key. null =
  // not loaded or unavailable (name-only joins); playerIdsSettled gates the four effects that join on it.
  const [playerIds, setPlayerIds] = useState(null)
  const [playerIdsSettled, setPlayerIdsSettled] = useState(false)

  // Empirical age curves — recomputed whenever career data loads
  const { curves: empiricalCurves, positionPeakPPG, positionPeakAge, positionBasisScale } = useMemo(() => {
    if (!careerStats || !leagueData) return { curves: {}, positionPeakPPG: {}, positionPeakAge: {}, positionBasisScale: {} }
    // eslint-disable-next-line react-hooks/purity -- deliberate perf instrumentation
    const t0 = performance.now()
    const result = computeEmpiricalAgeCurves(careerStats, leagueData.playerMap)
    // eslint-disable-next-line react-hooks/purity -- deliberate perf instrumentation
    console.info('[perf][memo] empiricalCurves', Math.round(performance.now() - t0) + 'ms')
    return result
  }, [careerStats, leagueData])

  // in-season-evidence-2b-1 §5.4 — declared here, above playerRows/seasonProjections: the
  // in-season posterior memo and the snapshot effect's deps read these during render.
  const projectionBasis = useMemo(() => deriveProjectionBasis(careerStats), [careerStats])
  const liveSeasonUsable = useMemo(
    () => !!careerStats && usableLiveSeason(currentSeasonTotals, deriveDataSeason(careerStats)),
    [careerStats, currentSeasonTotals])

  const teamContext = useMemo(() => {
    if (!careerStats || !leagueData) return null
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const currentSeason = allSeasons[allSeasons.length - 1]
    // HELD at current-team: feeds the dynasty OQ share score + carryShare
    // gate (ungraded) and projection Step 7 (not gate-covered). Pinned until
    // the dynasty attribution migration clears its own gate.
    return computeTeamContext(careerStats, leagueData.playerMap, currentSeason, { attribution: 'current-team' })
  }, [careerStats, leagueData])

  const depthMap = useMemo(() => {
    if (!leagueData?.playerMap) return null
    const map = {}
    for (const [id, player] of Object.entries(leagueData.playerMap)) {
      const d = player.depth_chart_order
      if (d != null) map[id] = { depthOrder: d }
    }
    return Object.keys(map).length > 0 ? map : null
  }, [leagueData])

  // P6b — pre-kickoff QB start shares (the g = 1 chain over Sleeper's current depth chart and the last
  // COMPLETED season's priors; never the live season). Feeds seasonProjections ONLY — not the rookie
  // dynasty priors, which are the starter outlook by design.
  const qbPreseasonShares = useMemo(
    () => (leagueData?.playerMap && careerStats
      ? buildPreseasonQbShares({ playerMap: leagueData.playerMap, careerStats, dataSeason: deriveDataSeason(careerStats) })
      : null),
    [careerStats, leagueData])

  // P6b — the live checkpoint of the QB start chain. Declared HERE, immediately after qbPreseasonShares and
  // above prospectLevel (which reads it): a later declaration is a TDZ error at render. Feeds
  // buildScoringPosteriors and buildProspectLevel only.
  const qbLiveStates = useMemo(
    () => (liveSeasonUsable && qbWeekly && careerStats && leagueData?.playerMap && qbPreseasonShares
      ? buildQbLiveStates({
        qbWeekly, playerMap: leagueData.playerMap, careerStats, dataSeason: deriveDataSeason(careerStats),
        scoringSettings: leagueData.scoringSettings, preseason: qbPreseasonShares,
      })
      : null),
    [liveSeasonUsable, qbWeekly, careerStats, leagueData, qbPreseasonShares])

  const historicalTeamTotals = useMemo(() => {
    if (!careerStats || !leagueData?.playerMap) return null
    return computeHistoricalTeamTotals(careerStats, leagueData.playerMap)
  }, [careerStats, leagueData])

  const historicalShares = useMemo(() => {
    if (!careerStats || !leagueData?.playerMap || !historicalTeamTotals) return null
    return computeHistoricalShares(careerStats, leagueData.playerMap, historicalTeamTotals)
  }, [careerStats, leagueData, historicalTeamTotals])

  // Current-team-pinned pair for the dynasty share-trend boost — the boost is
  // an ungraded score channel and does not ride the R2 per-season flip.
  // Pairwise coherence: shares MUST be built from totals of the same mode.
  const historicalTeamTotalsCurrentTeam = useMemo(() => {
    if (!careerStats || !leagueData?.playerMap) return null
    return computeHistoricalTeamTotals(careerStats, leagueData.playerMap, { attribution: 'current-team' })
  }, [careerStats, leagueData])

  const historicalSharesCurrentTeam = useMemo(() => {
    if (!careerStats || !leagueData?.playerMap || !historicalTeamTotalsCurrentTeam) return null
    return computeHistoricalShares(careerStats, leagueData.playerMap, historicalTeamTotalsCurrentTeam, { attribution: 'current-team' })
  }, [careerStats, leagueData, historicalTeamTotalsCurrentTeam])

  // Derive per-player college metrics once collegeMatches is available
  const collegeStats = useMemo(() => {
    if (!collegeMatches || !leagueData?.playerMap || !careerStats) return null
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const currentSeason = allSeasons[allSeasons.length - 1]
    const result = {}
    for (const [pid, seasons] of Object.entries(collegeMatches)) {
      const p = leagueData.playerMap[pid]
      if (!p) continue
      const metrics = computeCollegeMetrics(seasons, p.position, p.age, currentSeason)
      if (metrics) result[pid] = metrics
    }
    return result
  }, [collegeMatches, leagueData, careerStats])

  // Load KTC dynasty values once per league load (independent of careerStats). `ktcPlayers` is a
  // local, not state — dp-v2 Slice 7 parses it a second way (parseKtcPickRows, for the 36
  // pick-priced rows matchKTCToSleeper drops) in the SAME callback rather than a second fetch.
  // The second setState sits behind the same `cancelled` guard as the first — Strict Mode
  // double-fires effects, so both writes must be suppressed together on the stale run.
  useEffect(() => {
    if (!leagueData?.playerMap || !playerIdsSettled) return
    let cancelled = false
    getKTCValues().then(ktcPlayers => {
      if (cancelled || !ktcPlayers) return
      setKtcMap(matchKTCToSleeper(ktcPlayers, leagueData.playerMap, playerIds))
      setKtcPickTable(parseKtcPickRows(ktcPlayers))
      setKtcRowCount(ktcPlayers.length)
    })
    return () => { cancelled = true }
  }, [leagueData, playerIds, playerIdsSettled])

  // Load Sleeper's traded_picks for the current league (dp-v2 Slice 7) — independent of
  // careerStats, same shape as the KTC/enrichment effects above. Picks as holdings needs this to
  // reassign a pick away from its original roster; the picks Portfolio renders are read-only.
  useEffect(() => {
    if (!selectedLeague) return
    let cancelled = false
    getTradedPicks(selectedLeague.league_id)
      .then(picks => { if (!cancelled) setTradedPicks(picks) })
      .catch(err => console.warn('[tradedPicks] Load error:', err.message))
    return () => { cancelled = true }
  }, [selectedLeague])

  // Load historical KTC snapshot series once per league load (Projection C2).
  // Capture-only: feeds factors diagnostics, never moves projectedPPG.
  useEffect(() => {
    if (!leagueData?.playerMap || !playerIdsSettled) return
    let cancelled = false
    loadKtcHistory({ playersMap: leagueData.playerMap, playerIds }).then(h => {
      if (!cancelled) setKtcHistory(h)
    })
    return () => { cancelled = true }
  }, [leagueData, playerIds, playerIdsSettled])

  // Load the nflverse player-id crosswalk once on mount (CR-31) — league-independent, so no reset on a
  // league change (a league-keyed effect would hand back a fresh index and re-run the four joins).
  useEffect(() => {
    let cancelled = false
    loadPlayerIds()
      .then(index => { if (!cancelled) setPlayerIds(index) })
      .catch(err => console.warn('[playerIds] Load error:', err.message))
      .finally(() => { if (!cancelled) setPlayerIdsSettled(true) })
    return () => { cancelled = true }
  }, [])

  // Load enrichment overlay once on mount — independent of league/career data
  useEffect(() => {
    let cancelled = false
    loadEnrichment().then(result => {
      if (cancelled) return
      setEnrichmentMap(result)
    })
    return () => { cancelled = true }
  }, [])

  // Load prior-snapshot team map on mount for team-change detection.
  // Returns null when no prior snapshot exists; isTeamChange stays null for all players.
  useEffect(() => {
    let cancelled = false
    loadPriorSnapshotTeams()
      .then(m => { if (!cancelled) setPriorTeamByPlayer(m) })
      .catch(err => console.warn('[priorTeam] Load error:', err.message))
      .finally(() => { if (!cancelled) setPriorTeamSettled(true) })
    return () => { cancelled = true }
  }, [])

  // in-season-evidence-2b-2 §4.1 — the dynasty level for the standard and SHORT-recent populations (the history posterior).
  // Pipeline-independent, so it sits before playerRows. Read only by computeDynastyScore.
  const inSeasonLevel = useMemo(() => {
    if (!careerStats || !leagueData?.playerMap) return null
    return buildInSeasonLevel({ careerStats, dataSeason: deriveDataSeason(careerStats),
      playerMap: leagueData.playerMap, currentSeasonTotals, projectionBasis })
  }, [careerStats, leagueData, currentSeasonTotals, projectionBasis])

  // Pre-build player rows once when careerStats populates
  const playerRows = useMemo(() => {
    if (!careerStats || !leagueData) return []
    // eslint-disable-next-line react-hooks/purity -- deliberate perf instrumentation
    const t0 = performance.now()

    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const mostRecentSeason = allSeasons[allSeasons.length - 1]

    // Sparkline: last 5 seasons, padded with null at front if fewer
    const last5 = allSeasons.slice(-5)
    const paddedLast5 = [...Array(5 - last5.length).fill(null), ...last5]

    // Owner map
    const ownerMap = {}
    for (const team of leagueData.rosterTeams) {
      for (const p of rosteredPlayers(team)) ownerMap[p.id] = team.teamName
    }

    const rookieDraftPicks = leagueData.rookieDraftPicks ?? {}

    // Roster signal — derived once for the whole memo
    const rosterIds      = nflRoster?.activeIds ?? null
    const rosterComplete = nflRoster?.complete === true && rosterIds != null
    const rosterYear     = nflRoster?.year ?? null

    // Collect all player IDs across all seasons + anyone currently rostered
    const playerIdSet = new Set()
    for (const seasonData of Object.values(careerStats)) {
      for (const id of Object.keys(seasonData)) playerIdSet.add(id)
    }
    for (const id of Object.keys(ownerMap)) playerIdSet.add(id)

    // Add active skill-position rookies who have no career stats yet
    for (const [id, player] of Object.entries(leagueData.playerMap)) {
      if (
        player.years_exp === 0 &&
        ['QB', 'RB', 'WR', 'TE'].includes(player.position) &&
        (player.status === 'Active' || player.status === 'Injured_Reserve' || player.status === 'Free Agent')
      ) {
        playerIdSet.add(id)
      }
    }

    const rows = []
    for (const playerId of playerIdSet) {
      const info = leagueData.playerMap[playerId] ?? {}
      // Only show skill positions
      if (!['QB', 'RB', 'WR', 'TE'].includes(info.position)) continue

      const recent = careerStats[mostRecentSeason]?.[playerId]
      const currentSeasonPPG = recent?.gamesPlayed > 0
        ? Math.round((recent.fantasyPoints / recent.gamesPlayed) * 100) / 100
        : 0
      const currentSeasonTotalPts = recent?.gamesPlayed > 0
        ? Math.round(recent.fantasyPoints * 10) / 10
        : 0

      let careerTotalPts = 0
      for (const seasonData of Object.values(careerStats)) {
        const d = seasonData[playerId]
        if (d?.gamesPlayed > 0) careerTotalPts += d.fantasyPoints
      }
      careerTotalPts = Math.round(careerTotalPts * 10) / 10

      const careerSparkline = paddedLast5.map(season => {
        if (season == null) return null                       // slot outside the loaded window
        const d = careerStats[season]?.[playerId]
        if (!d || !(d.gamesPlayed > 0)) return null           // no row, or 0 games → PPG has no denominator
        return Math.round((d.fantasyPoints / d.gamesPlayed) * 100) / 100   // may legitimately be 0
      })

      // Trend (Explorer visual signal — separate from dynasty score)
      const playerSeasonPPGs = allSeasons
        .map(s => { const d = careerStats[s]?.[playerId]; return d?.gamesPlayed > 0 ? d.fantasyPoints / d.gamesPlayed : null })
        .filter(v => v != null)

      let trend = 'insufficient'
      if (playerSeasonPPGs.length >= 3) {
        const careerAvg = playerSeasonPPGs.reduce((a, b) => a + b, 0) / playerSeasonPPGs.length
        const last3Avg = playerSeasonPPGs.slice(-3).reduce((a, b) => a + b, 0) / 3
        trend = last3Avg > careerAvg * 1.15 ? 'up' : last3Avg < careerAvg * 0.85 ? 'down' : 'flat'
      }

      const dynastyScore = computeDynastyScore(
        playerId,
        leagueData.playerMap,
        careerStats,
        empiricalCurves,
        positionPeakPPG,
        rookieDraftPicks[playerId] ?? null,
        leagueData.scoringSettings,
        ktcMap,
        teamContext,
        depthMap,
        historicalSharesCurrentTeam,
        positionPeakAge,
        positionBasisScale,
        inSeasonLevel,
      )

      // QB-quality firewall (2b-2 §4.2a, fix pass 1 item 1): every QB gets the score computed WITHOUT the
      // level whenever ANY level exists, not just when this QB itself is in the level Map — the
      // components-path percentile ranks a QB against peers' levels (recencyWeightedPPG's pool), so a
      // level-free QB1's percentile still moves when a peer's level updates. qbQualityRows (below) feeds
      // both computeQBQualityByTeam memos from it, so the live season never reaches projection Step 7b or
      // the dynasty QB modifier. Read nowhere else.
      const dynastyScoreBase = info.position === 'QB' && inSeasonLevel != null && inSeasonLevel.size > 0
        ? computeDynastyScore(
            playerId, leagueData.playerMap, careerStats, empiricalCurves, positionPeakPPG,
            rookieDraftPicks[playerId] ?? null, leagueData.scoringSettings, ktcMap, teamContext, depthMap,
            historicalSharesCurrentTeam, positionPeakAge, positionBasisScale, null,
          )
        : null

      rows.push({
        player_id: playerId,
        full_name: info.full_name ?? playerId,
        position: info.position ?? '?',
        nfl_team: info.team ?? 'FA',
        age: info.age ?? null,
        years_exp: info.years_exp ?? null,
        ownerTeamName: ownerMap[playerId] ?? null,
        currentSeasonPPG,
        currentSeasonTotalPts,
        careerTotalPts,
        careerSparkline,
        trend,
        dynastyScore,
        ...(dynastyScoreBase ? { dynastyScoreBase } : {}),
        rosterStatus: rosterStatusOf(playerId, rosterIds, rosterComplete),
        rosterYear,
      })
    }

    // ── Relevance filter ─────────────────────────────────────────────────────
    // Removes retired players and Sleeper ghost entries.
    // Brady / Ryan both show active:true in Sleeper — status is unreliable.
    // Pure helpers live in src/utils/relevance.js (extracted for testability).
    const filteredRows = rows.filter(row => isRelevantPlayer({
      row,
      playerMap: leagueData.playerMap,
      rosteredIds: leagueData.rosteredIds,
      ktcMap,
      careerStats,
      mostRecentSeason,
      rosterIds,
      rosterComplete,
    }))

    // Diagnostic: count players newly excluded because of roster-absence signal
    const filteredIds = new Set(filteredRows.map(r => r.player_id))
    const newlyExcluded = rosterComplete ? rows.filter(r => {
      if (filteredIds.has(r.player_id)) return false
      if (r.rosterStatus !== 'absent') return false
      const onNflTeam = r.nfl_team && r.nfl_team !== 'FA'
      return onNflTeam && (ktcMap?.has(r.player_id) ?? false)
    }).length : 0
    console.info('[relevance] rosterYear=%s complete=%s newlyExcluded≈%d', rosterYear, rosterComplete, newlyExcluded)

    // eslint-disable-next-line react-hooks/purity -- deliberate perf instrumentation
    console.info('[perf][memo] playerRows', Math.round(performance.now() - t0) + 'ms', 'rows=', filteredRows.length)
    return filteredRows
  }, [careerStats, leagueData, empiricalCurves, positionPeakPPG, positionPeakAge, positionBasisScale, ktcMap, teamContext, depthMap, historicalSharesCurrentTeam, nflRoster, inSeasonLevel])

  // Merge KTC values into player rows — cheap pass, runs only when ktcMap or
  // playerRows changes.  Produces a ktcValue field on each row for sorting.
  const playerRowsWithKTC = useMemo(() => {
    if (!playerRows.length || !ktcMap?.size) return playerRows
    return playerRows.map(row => ({
      ...row,
      ktcValue: ktcMap.get(row.player_id)?.value ?? null,
    }))
  }, [playerRows, ktcMap])

  // in-season-evidence-2c-wiring §3.4 — the market-neutral rookie prior for the dynasty score (never the
  // season projection). Held until the NFL-draft match settles (the rookie route's draft-slot input).
  const rookieDynastyPriors = useMemo(() => {
    if (!playerRows.length || !careerStats || !leagueData?.playerMap || !empiricalCurves || !positionPeakPPG || !nflDraftSettled) return null
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const nflDraftYears = nflDraftCoverage
      ? Object.keys(nflDraftCoverage).filter(y => (nflDraftCoverage[y] ?? 0) > 0).map(Number)
      : null
    return buildRookieDynastyPriors({
      playerIds: playerRows.map(r => r.player_id),
      projectionArgs: {
        positionBasisScale, playersMap: leagueData.playerMap, careerStats, empiricalCurves, positionPeakPPG,
        scoringSettings: leagueData.scoringSettings, currentSeason: allSeasons[allSeasons.length - 1],
        nflDraftYears, nflDraftMatches,
      },
    })
  }, [playerRows, careerStats, leagueData, empiricalCurves, positionPeakPPG, positionBasisScale, nflDraftMatches,
      nflDraftCoverage, nflDraftSettled])

  const prospectLevel = useMemo(() => {
    if (!rookieDynastyPriors || !careerStats || !leagueData?.playerMap) return null
    return buildProspectLevel({ rookieDynastyPriors, careerStats, dataSeason: deriveDataSeason(careerStats),
      playerMap: leagueData.playerMap, currentSeasonTotals, projectionBasis, qbLiveStates })
  }, [rookieDynastyPriors, careerStats, leagueData, currentSeasonTotals, projectionBasis, qbLiveStates])

  // Rows of years_exp 0/1 prospects re-scored with prospectLevel (prior swap and live update). QB quality
  // below keeps reading playerRowsWithKTC, i.e. the pre-2c prospect score.
  const playerRowsWithProspect = useMemo(() => {
    if (!prospectLevel || prospectLevel.size === 0 || !playerRowsWithKTC.length) return playerRowsWithKTC
    const rookieDraftPicks = leagueData.rookieDraftPicks ?? {}
    return playerRowsWithKTC.map(row => {
      if (!prospectLevel.has(row.player_id)) return row
      const dynastyScore = computeDynastyScore(
        row.player_id, leagueData.playerMap, careerStats, empiricalCurves, positionPeakPPG,
        rookieDraftPicks[row.player_id] ?? null, leagueData.scoringSettings, ktcMap, teamContext, depthMap,
        historicalSharesCurrentTeam, positionPeakAge, positionBasisScale, null, prospectLevel,
      )
      return { ...row, dynastyScore }
    })
  }, [playerRowsWithKTC, prospectLevel, leagueData, careerStats, empiricalCurves, positionPeakPPG, ktcMap,
      teamContext, depthMap, historicalSharesCurrentTeam, positionPeakAge, positionBasisScale])

  // QB-quality firewall (in-season-evidence-2b-2 §0/§4.2a): both computeQBQualityByTeam memos read these
  // rows, in which a QB's dynastyScore is the one computed WITHOUT the live level (dynastyScoreBase), so the
  // live season reaches neither projection Step 7b nor the dynasty QB modifier.
  const qbQualityRows = useMemo(
    () => withBaseDynastyScores(playerRowsWithKTC),
    [playerRowsWithKTC]
  )

  // QB quality map: requires KTC values to be merged so the ktcValue fallback works.
  // Uses depthMap to prefer the depth-chart QB1. League-wide (includes un-rostered
  // QBs) for the dynasty OQ modifier — F1-A.
  const qbQualityByTeam = useMemo(
    () => computeQBQualityByTeam(qbQualityRows, depthMap, true),
    [qbQualityRows, depthMap]
  )

  // Projection Step 7b input — INTENTIONALLY kept on the legacy rostered-only
  // behavior so projectedPPG and snapshots are byte-identical. Swapping the
  // projection to the league-wide map is a projection-input change and is
  // backtest-gated (see .claude/tasks/qb-quality-coverage.md → Follow-up).
  const qbQualityByTeamRostered = useMemo(
    () => computeQBQualityByTeam(qbQualityRows, depthMap),
    [qbQualityRows, depthMap]
  )

  // Apply QB modifier to WR/TE opportunity scores (and mild inverse for workhorse RBs).
  // Modifier math lives in applyQBQualityModifier (teamContext.js) for unit-test coverage.
  const playerRowsWithQBMod = useMemo(() => {
    if (!playerRowsWithProspect.length || !Object.keys(qbQualityByTeam).length) {
      return playerRowsWithProspect
    }
    return playerRowsWithProspect.map(row => applyQBQualityModifier(row, qbQualityByTeam))
  }, [playerRowsWithProspect, qbQualityByTeam])

  // Compute market divergence — requires the full position group, so runs after
  // all per-player adjustments are complete.
  const playerRowsFinal = useMemo(
    () => computeMarketDivergence(playerRowsWithQBMod),
    [playerRowsWithQBMod]
  )

  // Compute positional ranks + role ranks once the final rows are ready.
  const playerRanks = useMemo(() => {
    if (!playerRowsFinal.length || !careerStats) return new Map()
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const currentSeason = allSeasons[allSeasons.length - 1]
    const ranks = computePositionalRanks(playerRowsFinal, careerStats, currentSeason)
    const roleRankMap = computeRoleRanks(playerRowsFinal, historicalShares)
    for (const [id, roleRank] of roleRankMap) {
      const existing = ranks.get(id) ?? {}
      ranks.set(id, { ...existing, roleRank })
    }
    return ranks
  }, [playerRowsFinal, careerStats, historicalShares])

  // Merge rank fields into every row — cheap pass, no recompute of scores.
  const playerRowsWithRanks = useMemo(() => {
    if (!playerRowsFinal.length || !playerRanks.size) return playerRowsFinal
    return playerRowsFinal.map(row => {
      const r = playerRanks.get(row.player_id)
      return r ? { ...row, ...r } : row
    })
  }, [playerRowsFinal, playerRanks])

  // Next-season projections: compute once for every player.
  const seasonProjections = useMemo(() => {
    if (!careerStats || !leagueData?.playerMap || !empiricalCurves || !positionPeakPPG) return null
    // eslint-disable-next-line react-hooks/purity -- deliberate perf instrumentation
    const t0 = performance.now()
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const currentSeason = allSeasons[allSeasons.length - 1]
    // The `> 0` filter is the same one buildNflDraftStatus applies at
    // projectionSnapshot.js:187 — a year present with zero picks is not a loaded year.
    const nflDraftYears = nflDraftCoverage
      ? Object.keys(nflDraftCoverage).filter(y => (nflDraftCoverage[y] ?? 0) > 0).map(Number)
      : null
    const result = {}
    for (const row of playerRowsWithRanks) {
      const proj = computeNextSeasonProjection({
        positionBasisScale,
        playerId:        row.player_id,
        playersMap:      leagueData.playerMap,
        careerStats,
        empiricalCurves,
        positionPeakPPG,
        historicalShares,
        depthMap,
        teamContext,
        scoringSettings: leagueData.scoringSettings,
        ktcMap,
        collegeStats,
        currentSeason,                    // already in scope and already passed to buildProjectionSnapshot
        nflDraftYears,
        qbQualityByTeam: qbQualityByTeamRostered,
        ktcHistory,
        nflDraftMatches,
        historicalTeamTotals,
        priorTeamByPlayer,
        qbTakeover: qbPreseasonShares,
      })
      if (proj) result[row.player_id] = proj
    }

    // eslint-disable-next-line react-hooks/purity -- deliberate perf instrumentation
    console.info('[perf][memo] seasonProjections', Math.round(performance.now() - t0) + 'ms', 'rows=', Object.keys(result).length)
    return result
  }, [playerRowsWithRanks, careerStats, leagueData, empiricalCurves, positionPeakPPG, positionBasisScale, historicalShares, depthMap, teamContext, ktcMap, collegeStats, qbQualityByTeamRostered, ktcHistory, nflDraftMatches, nflDraftCoverage, historicalTeamTotals, priorTeamByPlayer, qbPreseasonShares])

  // In-season posterior records (2b-1). Consumers: the snapshot effect, applyInSeasonProjection below and
  // <Market>'s props — no other component, context or memo (guarded by the seam block of the view-only
  // guard test).
  const scoringPosteriors = useMemo(() => {
    if (!liveSeasonUsable || !seasonProjections || !careerStats || !leagueData?.playerMap || frozenPrior == null) return null
    return buildScoringPosteriors({ seasonProjections, careerStats, dataSeason: deriveDataSeason(careerStats),
      playerMap: leagueData.playerMap, currentSeasonTotals, projectionBasis, frozenPrior, qbLiveStates })
  }, [liveSeasonUsable, seasonProjections, careerStats, leagueData, currentSeasonTotals, projectionBasis, frozenPrior, qbLiveStates])

  // The DISPLAYED season projection (2b-2 §2.3): projectedPPG is the rest-of-season posterior for scored
  // ids. Display consumers read this; the snapshot effect and buildScoringPosteriors keep the raw
  // `seasonProjections` (the posterior is a function of the raw prior, never of itself).
  const scoredSeasonProjections = useMemo(
    () => applyInSeasonProjection(seasonProjections, scoringPosteriors, currentSeasonTotals),
    [seasonProjections, scoringPosteriors, currentSeasonTotals])

  // Merge projections into rows so Market/Portfolio can sort/display by them.
  // Also compute nextSeasonRank: positional rank by projectedPPG.
  const playerRowsWithProj = useMemo(() => {
    if (!scoredSeasonProjections) return playerRowsWithRanks
    const enriched = playerRowsWithRanks.map(row => {
      const p = scoredSeasonProjections[row.player_id]
      return p
        ? {
            ...row,
            projectedPPG:      p.projectedPPG,
            projectedTotalPts: p.projectedTotalPts,
            projectionConfidence: p.confidence,
          }
        : row
    })
    // Rank within each position by projectedPPG (descending). Skip rows with null projection.
    const byPos = {}
    for (const r of enriched) {
      if (r.projectedPPG == null) continue
      ;(byPos[r.position] ??= []).push(r)
    }
    const rankById = {}
    for (const rows of Object.values(byPos)) {
      rows.sort((a, b) => b.projectedPPG - a.projectedPPG)
      rows.forEach((r, i) => { rankById[r.player_id] = i + 1 })
    }
    return enriched.map(r => ({ ...r, nextSeasonRank: rankById[r.player_id] ?? null }))
  }, [playerRowsWithRanks, scoredSeasonProjections])

  // defence-numbers-rebuild.md §5 — view-only: league-scored points / yards allowed per defence,
  // for /week, /teams and Portfolio. Not part of the playerRows chain.
  const defenceAllowed = useMemo(() => {
    if (!careerStats || !leagueData) return null
    const priorSeason = deriveDataSeason(careerStats)
    const live = nflState?.season != null ? parseInt(nflState.season, 10) : null
    const opts = { playerMap: leagueData.playerMap, scoringSettings: leagueData.scoringSettings ?? {} }
    return {
      prior: buildDefenceSeasonAllowed(defenceWeeklyByYear[priorSeason], opts),
      current: live != null && live > priorSeason
        ? buildDefenceSeasonAllowed(defenceWeeklyByYear[live], opts) : null,
    }
  }, [careerStats, leagueData, nflState, defenceWeeklyByYear])

  // W2b-1 — view-only. League starters' weekly points by position (starterPercentiles.js), the basis
  // SeasonGrid colours against. Not part of the playerRows chain.
  const liveStarterPool = useMemo(() => {
    const live = nflState?.season != null ? parseInt(nflState.season, 10) : null
    if (!leagueData || live == null) return {}
    return buildStarterPool({
      starterWeeks: leagueData.starterWeeks ?? [], weeklyResult: defenceWeeklyByYear[live],
      playerMap: leagueData.playerMap, scoringSettings: leagueData.scoringSettings ?? {},
      throughWeek: Math.max(0, (nflState.week ?? 0) - 1),
    })
  }, [leagueData, nflState, defenceWeeklyByYear])

  const priorStarterPool = useMemo(() => {
    if (priorStarterWeeks.status !== 'loaded' || !leagueData) return null
    if (priorStarterWeeks.leagueId !== (selectedLeague?.league_id ?? null)) return null
    const r = defenceWeeklyByYear[priorStarterWeeks.season]
    if (!r?.complete || r.year !== priorStarterWeeks.season) return null
    return buildStarterPool({
      starterWeeks: priorStarterWeeks.starterWeeks, weeklyResult: r,
      playerMap: leagueData.playerMap, scoringSettings: leagueData.scoringSettings ?? {},
      throughWeek: 18,
    })
  }, [priorStarterWeeks, selectedLeague, leagueData, defenceWeeklyByYear])

  const starterPercentiles = useMemo(() => {
    const leagueId = selectedLeague?.league_id ?? null
    const priorStatus = !selectedLeague?.previous_league_id ? 'unavailable'
      : priorStarterWeeks.leagueId === leagueId ? priorStarterWeeks.status : 'idle'
    return resolvePercentileBasis({
      live: liveStarterPool, prior: priorStarterPool,
      liveSeason: nflState?.season != null ? parseInt(nflState.season, 10) : null,
      priorSeason: priorStarterWeeks.season,
      liveResolved: isLivePoolResolved({ leagueData, careerStats, nflState, defenceWeeklyByYear }),
      priorStatus,
      priorRowsPending: priorStatus === 'loaded'
        && isPriorRowsPending({ priorStarterWeeks, careerStats, nflState, defenceWeeklyByYear }),
    })
  }, [selectedLeague, liveStarterPool, priorStarterPool, nflState, priorStarterWeeks, leagueData, careerStats, defenceWeeklyByYear])
  const starterNeedsPrior = starterPercentiles.needsPrior

  // ── Player detail pop-up context (1b Slice ii) ──────────────────────────────
  // Wraps the router so the pop-up is mountable from any surface. playerRows here is
  // playerRowsWithProj (end of the pipeline) — not the base playerRows, which would silently
  // empty every rank in the modal.
  // P5c — the pop-up's game-log season switcher loads older seasons' gamelogs + schedule on demand,
  // into the same two maps (src/hooks/useGameLogSeasonLoader.js).
  const onNeedGameLogSeason = useGameLogSeasonLoader(setGameLogsByYear, setNflScheduleByYear)

  const profileContextValue = useMemo(() => ({
    careerStats,
    playersMap: leagueData?.playerMap ?? {},
    playerRows: playerRowsWithProj,
    positionPeakPPG,
    ktcMap,
    historicalShares,
    collegeStats,
    seasonProjections: scoredSeasonProjections,
    enrichmentMap,
    advStats,
    teamContextByYear,
    gameLogsByYear,
    nflScheduleByYear,
    // P5c (player-popup-season-phase.md) — view-only: the season-phase input, the live season's
    // Sleeper weekly rows (the defence load's live entry, reused — no second fetch) and the league
    // scoring they are scored in, and the game log's on-demand season loader.
    nflState,
    liveWeeklyRows: selectLiveWeekly(defenceWeeklyByYear, nflState),
    scoringSettings: leagueData?.scoringSettings ?? null,
    onNeedGameLogSeason,
    // popup-opp-before-after — view-only: the live season's season-totals, the same object Market's Model view
    // receives, for the pop-up's Opp/G before → now line. Read raw; the reader applies the usable-season gate.
    currentSeasonTotals,
    // view-only, for the pop-up's Team-tab depth chart: rosters for the owner lines, and the team page's own oline load.
    rosterTeams: leagueData?.rosterTeams ?? null,
    oline: olineLive,
    onNeedOline,
  }), [careerStats, leagueData, playerRowsWithProj, positionPeakPPG, ktcMap, historicalShares, collegeStats, scoredSeasonProjections, enrichmentMap, advStats, teamContextByYear, gameLogsByYear, nflScheduleByYear, nflState, defenceWeeklyByYear, onNeedGameLogSeason, currentSeasonTotals, olineLive, onNeedOline])

  // ── TopBar's global search (1b Slice vii §4.2) ───────────────────────────────
  // A narrow projection, NOT the full playerRows — the shell has no business holding pipeline
  // rows. `score` is dynastyScore.score (same field the pop-up's own suggestions dropdown ranks
  // by), read once here rather than in TopBar so the shell never touches `dynastyScore` itself.
  const searchablePlayers = useMemo(
    () => playerRowsWithProj.map(r => ({
      player_id: r.player_id,
      full_name: r.full_name,
      position: r.position,
      age: r.age,
      nfl_team: r.nfl_team,
      score: r.dynastyScore?.score ?? null,
    })),
    [playerRowsWithProj]
  )

  // Shared by Market/Portfolio and the player detail pop-up.
  const myTeamName = useMemo(
    () => leagueData?.rosterTeams.find(t => t.ownerId === user?.user_id)?.teamName ?? null,
    [leagueData, user]
  )

  // Write a daily projection snapshot once all pipeline inputs are stable.
  // Fire-and-forget: never blocks render; errors are console.warn only.
  // Idempotency: skips silently if a snapshot for today's UTC date already exists.
  // First-league-of-the-day-wins: if the user switches leagues on the same UTC day,
  // the first league's snapshot is preserved and subsequent writes are no-ops.
  useEffect(() => {
    if (!shouldWriteProjectionSnapshot({
      seasonProjections,
      playerMap:       leagueData?.playerMap,
      ktcMap,
      scoringSettings: leagueData?.scoringSettings,
      leagueId:        selectedLeague?.league_id,
      careerStats,
      collegeSettled,
      nflDraftSettled,
      priorTeamSettled,
      inSeasonSettled: liveSeasonSettled && (!liveSeasonUsable || (frozenPrior != null && qbWeeklySettled)),
    })) return
    let cancelled = false
    ;(async () => {
      try {
        const allSeasons    = Object.keys(careerStats).map(Number).sort()
        const currentSeason = allSeasons[allSeasons.length - 1]
        const result = await writeProjectionSnapshot({
          seasonProjections,
          playerMap:       leagueData.playerMap,
          ktcMap,
          playerRows:      playerRowsWithProj,
          scoringSettings: leagueData.scoringSettings,
          leagueId:        selectedLeague.league_id,
          currentSeason,
          careerStats,
          careerProvenance,
          nflDraftMatches,
          nflDraftCoverage,
          collegeCoverage,
          priorTeamByPlayer,
          ktcRowCount,
          scoringPosteriors,
          playerIds,
        })
        if (cancelled) return
        if (result.written) console.log(`[snapshot] wrote ${result.key} (${result.bytes} bytes)`)
        else                console.log(`[snapshot] skipped: ${result.reason}`)
      } catch (err) {
        if (!cancelled) console.warn('[snapshot] failed:', err)
      }
    })()
    return () => { cancelled = true }
  }, [seasonProjections, leagueData?.playerMap, ktcMap, leagueData?.scoringSettings,
      selectedLeague?.league_id, playerRowsWithProj, careerStats,
      collegeSettled, nflDraftSettled, priorTeamSettled,
      liveSeasonSettled, liveSeasonUsable, frozenPrior, qbWeeklySettled, scoringPosteriors,
      careerProvenance, nflDraftMatches, nflDraftCoverage, collegeCoverage,
      priorTeamByPlayer, ktcRowCount, playerIds])

  useEffect(() => {
    getNFLState().then(setNflState).catch(setNflError)
  }, [])

  // Auto-load from localStorage on boot
  useEffect(() => {
    const storedUser   = loadStoredUser()
    const storedLeague = loadStoredLeague()
    if (!storedUser || !storedLeague) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional boot-time auto-load state init
    setUser(storedUser)
    setUsername(storedUser.username ?? '')
    setAutoLoading(true)
    getLeague(storedLeague.league_id)
      .then(fullLeague => {
        if (!fullLeague) throw new Error('League not found')
        setSelectedLeague(fullLeague)
        setAutoLoading(false)
      })
      .catch(err => {
        console.warn('[auto-load] league fetch failed:', err)
        clearStoredLeague()
        setAutoLoading(false)
        setAutoLoadError("Your previous league couldn't be loaded — please select again.")
      })
  }, [])

  // League data load
  useEffect(() => {
    if (!selectedLeague || !nflState) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional league-switch reset cascade
    setLeagueData(null); setLeagueLoading(true); setLeagueError(null)
    setCareerStats(null); setCareerLoadProgress(null); setCurrentSeasonTotals(null); setLiveSeasonSettled(false); setFrozenPrior(null)

    async function load() {
      const tLeague = performance.now()
      const tP = performance.now()
      const playerMapPromise = getAllPlayers().then(r => { console.info('[perf] getAllPlayers', Math.round(performance.now() - tP) + 'ms'); return r })
      const [users, rosters, playerMap, drafts] = await Promise.all([
        getLeagueUsers(selectedLeague.league_id),
        getLeagueRosters(selectedLeague.league_id),
        playerMapPromise,
        getLeagueDrafts(selectedLeague.league_id),
      ])
      console.info('[perf] leagueData assembly', Math.round(performance.now() - tLeague) + 'ms')
      const userMap = {}
      for (const u of users) userMap[u.user_id] = u

      const standings = rosters
        .map(roster => {
          const u = userMap[roster.owner_id] ?? {}
          const pf = (roster.settings?.fpts ?? 0) + (roster.settings?.fpts_decimal ?? 0) / 100
          const pa = (roster.settings?.fpts_against ?? 0) + (roster.settings?.fpts_against_decimal ?? 0) / 100
          return {
            rosterId: roster.roster_id, ownerId: roster.owner_id,
            teamName: u.metadata?.team_name || u.display_name || u.username || `Team ${roster.roster_id}`,
            managerName: u.display_name || u.username || '',
            wins: roster.settings?.wins ?? 0, losses: roster.settings?.losses ?? 0, ties: roster.settings?.ties ?? 0,
            pointsFor: pf, pointsAgainst: pa,
          }
        })
        .sort((a, b) => b.wins - a.wins || b.pointsFor - a.pointsFor)
      standings.forEach((s, i) => { s.rank = i + 1 })

      const currentWeek = nflState.week ?? 0
      const lastWeek = Math.min(Math.max(currentWeek - 1, 0), 18)
      const weeks = []
      const weeklyScores = {}
      const starterWeeks = []   // W2b-1 — filled starter ids of every roster per completed week

      if (lastWeek >= 1) {
        const weekNums = Array.from({ length: lastWeek }, (_, i) => i + 1)
        const allMatchups = await Promise.all(weekNums.map(w => getMatchups(selectedLeague.league_id, w, currentWeek)))
        for (let i = 0; i < weekNums.length; i++) {
          const week = weekNums[i]
          weeks.push(week)
          starterWeeks.push({ week, ids: startersFromMatchups(allMatchups[i]) })
          for (const [rid, entry] of Object.entries(weekScoresFromMatchups(week, allMatchups[i]))) {
            ;(weeklyScores[rid] ??= []).push(entry)
          }
        }
      }

      const rosterById = {}
      for (const r of rosters) rosterById[r.roster_id] = r

      function enrichPlayer(id, slot) {
        const p = playerMap[id]
        if (!p) return { id, slot, full_name: id, position: '?', team: null, age: null }
        return { id, slot, full_name: p.full_name, position: p.position, team: p.team, age: p.age }
      }

      const rosterTeams = standings.map(s => {
        const roster = rosterById[s.rosterId]
        // Four disjoint id lists — bench = players − starters − reserve − taxi, because Sleeper's
        // roster.players includes reserve and taxi (lineup-pool-startable.md, rosterSlots.js).
        const ids = splitRosterIds(roster)
        return {
          rosterId: s.rosterId, ownerId: s.ownerId, rank: s.rank,
          teamName: s.teamName, managerName: s.managerName,
          starters: ids.starters.map(id => enrichPlayer(id, 'Starter')),
          // weekly-decision-2a-lineup-truth.md §2 — the field /week renders from, aligned by index
          // to startingSlots(rosterPositions).
          starterSlots: alignStarterSlots(roster.starters ?? []),
          bench: ids.bench.map(id => enrichPlayer(id, 'Bench')),
          reserve: ids.reserve.map(id => enrichPlayer(id, 'IR')),
          // In neither `bench` nor any lineup pool; still rostered — the union sites read
          // rosteredPlayers(team) (ownership, career-fetch ids, the Rosters tab).
          taxi: ids.taxi.map(id => enrichPlayer(id, 'Taxi')),
        }
      })

      const rosteredIds = new Set(rosters.flatMap(r => r.players ?? []))

      // Rookie draft pick map: { [player_id]: { round, pick } }
      // Identified via utils/rookieDraft.js — NOT by `d.type`, which is the draft FORMAT
      // ('snake'|'linear'|'auction') and never 'rookie'; that earlier test matched nothing,
      // leaving this map permanently empty. See that file's header for the verification.
      const rookieDraftPicks = {}
      const rookieDraft = selectRookieDraft(drafts, selectedLeague)
      if (rookieDraft) {
        try {
          const picks = await getDraftPicks(rookieDraft.draft_id)
          for (const pick of picks ?? []) {
            const pid = pick.player_id ?? pick.metadata?.player_id
            if (pid) rookieDraftPicks[pid] = { round: pick.round, pick: pick.pick_no }
          }
        } catch (err) {
          console.warn('[drafts] Failed to fetch rookie draft picks:', err.message)
        }
      }

      // dp-v2 Slice 7 §2 — the first pick season that has not yet been drafted. Reuses this same
      // `drafts` fetch (no second request); reads the CURRENT season's own draft directly, NOT
      // via selectRookieDraft above, which answers "which draft is the rookie draft" and would
      // leave this blind to whether THIS season's draft has actually happened.
      const firstLiveDraftSeason = deriveFirstLiveSeason(drafts, selectedLeague)

      setLeagueData({
        standings, weeklyScores, weeks, starterWeeks, rosterTeams, playerMap, rosteredIds, rookieDraftPicks,
        scoringSettings: selectedLeague.scoring_settings ?? {},
        rosterPositions: selectedLeague.roster_positions ?? [],
        firstLiveDraftSeason, draftRounds: selectedLeague.settings?.draft_rounds ?? null,
      })

    }

    load().catch(err => setLeagueError(err.message)).finally(() => setLeagueLoading(false))
  }, [selectedLeague, nflState])

  // Career history background load
  useEffect(() => {
    if (!leagueData || !nflState || !selectedLeague) return
    const cancel = { current: false }

    const currentSeason = parseInt(nflState.season)
    if (currentSeason < 2013) return

    const scoringSettings = selectedLeague.scoring_settings ?? {}
    const rosterIds = new Set()
    for (const team of leagueData.rosterTeams) {
      for (const p of rosteredPlayers(team)) rosterIds.add(p.id)
    }
    const activeStatuses = new Set(['Active', 'Injured_Reserve', 'Free Agent'])
    const activePlayerIds = new Set()
    for (const [id, p] of Object.entries(leagueData.playerMap)) {
      if (activeStatuses.has(p.status) || rosterIds.has(id)) activePlayerIds.add(id)
    }

    const provenance = {}
    loadCareerHistory(currentSeason, scoringSettings, activePlayerIds, leagueData.playerMap,
      (progress) => { if (!cancel.current) setCareerLoadProgress(progress) },
      (season, path) => { provenance[season] = path })
      .then(data => {
        if (cancel.current) return
        setCareerStats(data)
        setCareerProvenance(provenance)
        setCareerLoadProgress(p => ({ ...p, done: true }))
        setTimeout(() => { if (!cancel.current) setCareerLoadProgress(p => ({ ...p, active: false })) }, 2000)
      })
      .catch(err => console.warn('Career history load error:', err))

    return () => { cancel.current = true }
  }, [leagueData, nflState, selectedLeague])

  // Load college stats in background once career history is ready, then match to Sleeper
  useEffect(() => {
    if (!careerStats || !leagueData?.playerMap || !playerIdsSettled) return
    let cancelled = false
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const currentSeason = allSeasons[allSeasons.length - 1]
    loadCollegeStats(currentSeason)
      .then(data => {
        if (cancelled) return
        setCollegeMatches(matchCollegeToSleeper(data, leagueData.playerMap, playerIds))
        setCollegeCoverage(countCollegeCoverage(data, collegeFetchYears(currentSeason)))
      })
      .catch(err => {
        console.warn('[cfbd] Load error:', err.message)
        if (!cancelled) setCollegeCoverage(null)
      })
      .finally(() => { if (!cancelled) setCollegeSettled(true) })
    return () => { cancelled = true }
  }, [careerStats, leagueData, playerIds, playerIdsSettled])

  // Load NFL draft picks (D1) in background once playersMap is available, then match to Sleeper
  useEffect(() => {
    if (!leagueData?.playerMap || !playerIdsSettled) return
    let cancelled = false
    loadNflDraftPicks()
      .then(picks => {
        if (cancelled) return
        setNflDraftMatches(matchNflDraftToSleeper(picks, leagueData.playerMap, playerIds))
        // Derived here, not inside loadNflDraftPicks (src/api/nflDraft.js is a bare CR-06
        // trigger this slice deliberately stays out of) — the returned object already carries
        // everything needed: pick count per year.
        const coverage = {}
        for (const [year, yearPicks] of Object.entries(picks)) {
          coverage[year] = Array.isArray(yearPicks) ? yearPicks.length : 0
        }
        setNflDraftCoverage(coverage)
      })
      .catch(err => {
        console.warn('[nflDraft] Load error:', err.message)
        if (!cancelled) setNflDraftCoverage(null)
      })
      .finally(() => { if (!cancelled) setNflDraftSettled(true) })
    return () => { cancelled = true }
  }, [leagueData, playerIds, playerIdsSettled])

  // Load nflverse current-season roster for the relevance filter.
  // Keyed on nflState.season (the actual current/upcoming NFL season, e.g. 2026) so the
  // probe starts from the right year. Uses nflState rather than the projection's
  // careerStats-derived currentSeason (last completed season) to avoid a one-year lag.
  useEffect(() => {
    if (!leagueData?.playerMap || !nflState?.season) return
    let cancelled = false
    const currentSeason = parseInt(nflState.season, 10)
    loadCurrentRoster(currentSeason)
      .then(r => { if (!cancelled) setNflRoster(r) })
      .catch(err => console.warn('[nflRoster] Load error:', err.message))
    return () => { cancelled = true }
  }, [leagueData, nflState])

  // Load the live (in-progress) season's partial season-totals (in-season-app-read.md §3) — its own
  // effect, keyed on nflState.season (the live NFL season), NOT careerStats/dataSeason. The live
  // season is by construction absent from careerStats (built `s < currentSeason`), so this cannot
  // be folded into the career loader; it is additive and isolated on purpose (§5's regression test
  // asserts careerStats and dataSeason are untouched by it). Rows are league-specific: the loader
  // rescores them with the league's scoringSettings (season-rescore.md), so it waits for leagueData
  // and every league switch resets them beside careerStats.
  useEffect(() => {
    if (!nflState?.season || !leagueData) return
    let cancelled = false
    // nflState.season is a string ("2026"); the loader/manifest path key is a Number. Coerce
    // deliberately at this boundary — the exact mismatch the FPA review flagged (task file §3).
    const season = parseInt(nflState.season, 10)
    loadCurrentSeasonTotals(season, leagueData.scoringSettings, leagueData.playerMap)
      .then(r => { if (!cancelled) { setCurrentSeasonTotals(r); setLiveSeasonSettled(true) } })
      .catch(err => {
        console.warn('[currentSeasonTotals] Load error:', err.message)
        if (!cancelled) setLiveSeasonSettled(true)
      })
    return () => { cancelled = true }
  }, [nflState, leagueData])

  // defence-numbers-rebuild.md §5 — view-only. Last season (dataSeason) in full, plus the live
  // season's completed weeks, from Sleeper's weekly stat rows. Feeds the defenceAllowed memo and, live season only, the pop-up (selectLiveWeekly) and My Team's weekly strip.
  useEffect(() => {
    if (!careerStats || !nflState || !leagueData?.playerMap) return
    let cancelled = false
    const plan = defenceLoadPlan({ dataSeason: deriveDataSeason(careerStats), nflState })
    for (const p of plan) {
      loadDefenceWeeklyRows({ ...p, playerMap: leagueData.playerMap })
        .then(r => { if (!cancelled) setDefenceWeeklyByYear(prev => ({ ...prev, [p.season]: r })) })
        .catch(err => console.warn('[defenceWeekly] Load error:', err.message))
    }
    return () => { cancelled = true }
  }, [careerStats, nflState, leagueData])

  // W2b-1 — view-only. The prior league's regular-season starters, read only when some position's live
  // starter pool is below MIN_POOL_SAMPLES (starterPercentiles.js). The ref de-dupes per league; the
  // cleanup releases it if the read was abandoned, so Strict Mode's second run (or a later need) refetches.
  useEffect(() => {
    const leagueId = selectedLeague?.league_id ?? null
    const prevId = selectedLeague?.previous_league_id ?? null
    if (!starterNeedsPrior || !leagueId || !prevId) return
    if (priorStartersRequestedFor.current === leagueId) return
    priorStartersRequestedFor.current = leagueId
    let cancelled = false
    let settled = false
    async function load() {
      setPriorStarterWeeks({ status: 'loading', leagueId, season: null, starterWeeks: [] })
      try {
        const prev = await getLeague(prevId)
        const season = parseInt(prev?.season, 10)
        const pws = prev?.settings?.playoff_week_start
        const last = Number.isInteger(pws) && pws > 1 ? pws - 1 : 14
        const weeks = Array.from({ length: last }, (_, i) => i + 1)
        const results = await Promise.allSettled(weeks.map(w => getMatchups(prevId, w, 0)))
        const starterWeeks = []
        results.forEach((r, i) => { if (r.status === 'fulfilled') starterWeeks.push({ week: weeks[i], ids: startersFromMatchups(r.value) }) })
        if (starterWeeks.length === 0) throw new Error('no prior-season matchup week loaded')  // a total miss is a failure, so re-select retries
        settled = true
        if (!cancelled) setPriorStarterWeeks({ status: 'loaded', leagueId, season: Number.isFinite(season) ? season : null, starterWeeks })
      } catch (err) {
        // A failed read is released like an abandoned one, so re-selecting the league retries it.
        if (priorStartersRequestedFor.current === leagueId) priorStartersRequestedFor.current = null
        settled = true
        console.warn('[priorStarters] Load error:', err.message)
        if (!cancelled) setPriorStarterWeeks({ status: 'failed', leagueId, season: null, starterWeeks: [] })
      }
    }
    load()
    return () => {
      cancelled = true
      if (!settled && priorStartersRequestedFor.current === leagueId) priorStartersRequestedFor.current = null
    }
  }, [selectedLeague, starterNeedsPrior])

  // P6b — the live season's weekly stat rows for the QB start chain (src/api/qbWeekly.js). A null plan (no live
  // season in play, or no completed week yet) settles at once with nothing loaded; a failed load also settles.
  useEffect(() => {
    if (!careerStats || !nflState || !leagueData?.playerMap) return
    let cancelled = false
    const plan = qbWeeklyLoadPlan({ dataSeason: deriveDataSeason(careerStats), nflState })
    // A null plan resolves through the same promise path (the lint rule forbids a synchronous setState here).
    const work = plan ? loadQbWeeklyRows({ ...plan, playerMap: leagueData.playerMap }) : Promise.resolve(null)
    work
      .then(r => { if (!cancelled) { if (r) setQbWeekly(r); setQbWeeklySettled(true) } })
      .catch(err => {
        console.warn('[qbWeekly] Load error:', err.message)
        if (!cancelled) setQbWeeklySettled(true)
      })
    return () => { cancelled = true }
  }, [careerStats, nflState, leagueData])

  // Frozen in-season prior (2b-1 §5.5): read back the latest pre-kickoff snapshot once a usable live
  // season exists. "Not needed" is derived in render (liveSeasonUsable), never set here.
  useEffect(() => {
    if (!liveSeasonUsable) return
    let cancelled = false
    loadFrozenPrior({
      liveSeason: currentSeasonTotals.season,
      kickoffDate: nflState?.season_start_date ?? null,
      leagueId: selectedLeague?.league_id ?? null,
      projectionBasis,
    }).then(r => { if (!cancelled) setFrozenPrior(r) })
    return () => { cancelled = true }
  }, [liveSeasonUsable, currentSeasonTotals, nflState, selectedLeague, projectionBasis])

  // Load nflverse advanced stats (view-only), consumed by Market's Efficiency fact view (RACR).
  // Keyed on the most-recent completed season (careerStats-derived). NOT consumed by
  // projection/scoring. The live season is loaded by the next effect via
  // loadAdvStatsForSeason, keyed on nflState.season instead.
  useEffect(() => {
    if (!careerStats) return
    let cancelled = false
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const currentSeason = allSeasons[allSeasons.length - 1]
    loadAdvStats(currentSeason)
      .then(r => { if (!cancelled) setAdvStats(r) })
      .catch(err => console.warn('[advStats] Load error:', err.message))
    return () => { cancelled = true }
  }, [careerStats])

  // Load nflverse advanced stats for the live season (view-only), consumed only by
  // Market's live RACR column. Keyed on nflState.season (the live season), NOT
  // dataSeason, using the exact-year loader so a missing live file can never render
  // last season's numbers under the live season's label. On reject, set the graceful-
  // absence literal (not null) so advStatsLive === null always means pending, never
  // failed — the stale-sort rule in Market depends on that distinction.
  useEffect(() => {
    if (!nflState?.season) return
    let cancelled = false
    const season = parseInt(nflState.season, 10)
    loadAdvStatsForSeason(season)
      .then(r => { if (!cancelled) setAdvStatsLive(r) })
      .catch(err => {
        console.warn('[advStatsLive] Load error:', err.message)
        if (!cancelled) setAdvStatsLive({ byId: null, year: null, complete: false, rowCount: 0 })
      })
    return () => { cancelled = true }
  }, [nflState])

  useEffect(() => {
    if (!olineRequested || !nflState?.season) return
    let cancelled = false
    loadNflOline(parseInt(nflState.season, 10))
      .then(r => { if (!cancelled) setOlineLive(r) })
      .catch(err => {
        console.warn('[nflOline] Load error:', err.message)
        if (!cancelled) setOlineLive({ ...OLINE_EMPTY })
      })
    return () => { cancelled = true }
  }, [olineRequested, nflState])

  // Load nflverse team-context pack (view-only, team-keyed) across a five-season window (dp-v2
  // Slice 4c — the Environment section's own axis, task file §4.3) — careerStats-derived, NOT
  // nflState.season, same reasoning as advStats above. Additive side-load; does not block render.
  // NOT wired into computeDynastyScore/computeNextSeasonProjection — those still take the
  // `teamContext` memo above, untouched.
  //
  // Promise.allSettled, not Promise.all: loadTeamContext returns its graceful EMPTY for
  // manifest/fetch/shape/floor failures but does not wrap its IndexedDB calls — a rejection there
  // would propagate, and under Promise.all one rejected season would lose the whole batch. One
  // merged setter write, not five, so the tree re-renders once.
  useEffect(() => {
    if (!careerStats) return
    let cancelled = false
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const envSeasons = allSeasons.slice(-ENV_SEASONS)
    Promise.allSettled(envSeasons.map(y => loadTeamContext(y).then(r => [y, r])))
      .then(results => {
        if (cancelled) return
        const pairs = results.filter(r => r.status === 'fulfilled').map(r => r.value)
        if (pairs.length) setTeamContextByYear(prev => ({ ...prev, ...Object.fromEntries(pairs) }))
      })
    return () => { cancelled = true }
  }, [careerStats])

  // On-demand 14-season teamContext window for `/teams/:abbr` team detail (dp-v2 Slice 6b) —
  // widens teamContextByYear past the eager ENV_SEASONS window above only once a team-detail page
  // mounts and calls onNeedTeamHistory. Extracted to a hook (src/hooks/useTeamHistoryLoader.js)
  // so its dedupe/merge logic is unit-testable without mounting the whole app; the eager effect
  // above is left untouched, per that hook's own header comment.
  const onNeedTeamHistory = useTeamHistoryLoader(careerStats, ENV_SEASONS, setTeamContextByYear)

  // Load nflverse per-game player stats (view-only). Same dataSeason choice as above.
  // Additive side-load; does not block render.
  useEffect(() => {
    if (!careerStats) return
    let cancelled = false
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const dataSeason = allSeasons[allSeasons.length - 1]
    loadNflGameLogs(dataSeason)
      .then(r => { if (!cancelled) setGameLogsByYear(prev => ({ ...prev, [dataSeason]: r })) })
      .catch(err => console.warn('[nflGameLogs] Load error:', err.message))
    return () => { cancelled = true }
  }, [careerStats])

  // Load nflverse schedule / results / Vegas lines (read-only). Same dataSeason choice as
  // above — loaded for the season whose game logs it annotates, not the live nflState.season
  // (schedule does have a current-season file, but its first consumer is Slice 4's game log
  // for dataSeason; a "next opponent" feature wanting the live season is additive later).
  useEffect(() => {
    if (!careerStats) return
    let cancelled = false
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const dataSeason = allSeasons[allSeasons.length - 1]
    loadNflSchedule(dataSeason)
      .then(r => { if (!cancelled) setNflScheduleByYear(prev => ({ ...prev, [dataSeason]: r })) })
      .catch(err => console.warn('[nflSchedule] Load error:', err.message))
    return () => { cancelled = true }
  }, [careerStats])

  // Slice D — the LIVE season's schedule, for the Portfolio SOS column. The effect above loads
  // dataSeason (the season whose game logs it annotates); this one loads dataSeason + 1, which is
  // always the live NFL season, because careerStats is built `s < currentSeason` (see the
  // currentSeasonTotals effect below) — so dataSeason is always the last COMPLETED season and
  // dataSeason + 1 is nflState.season. Portfolio labels the same quantity `projSeason`, which is
  // why the column header and the file fetched cannot drift apart. Same `{[year]: loaderResult}`
  // map, merged per year, so no new state. The one degraded window is the early offseason before
  // nflverse publishes the new season's file: loadNflSchedule returns its graceful
  // `complete: false` and SOS renders `—`, which is correct.
  useEffect(() => {
    if (!careerStats) return
    let cancelled = false
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const sosSeason = allSeasons[allSeasons.length - 1] + 1
    loadNflSchedule(sosSeason)
      .then(r => { if (!cancelled) setNflScheduleByYear(prev => ({ ...prev, [sosSeason]: r })) })
      .catch(err => console.warn('[nflSchedule] SOS load error:', err.message))
    return () => { cancelled = true }
  }, [careerStats])

  // The live season's team context (myteam-m1-live-season.md D3): dataSeason + 1, the live NFL season (see
  // the SOS effect above), merged into the same view-only teamContextByYear map. Read by My Team's offences
  // table and /week's lineup PACE/PROE (WeekView indexes it by nflState.season, myteam-m2a-offences.md D7) —
  // the only live team-context load in the app. A complete: false result is the loader's graceful absence.
  useEffect(() => {
    if (!careerStats) return
    let cancelled = false
    const allSeasons = Object.keys(careerStats).map(Number).sort()
    const liveTcSeason = allSeasons[allSeasons.length - 1] + 1
    loadTeamContext(liveTcSeason)
      .then(r => { if (!cancelled) setTeamContextByYear(prev => ({ ...prev, [liveTcSeason]: r })) })
      .catch(err => console.warn('[teamContext] live load error:', err.message))
    return () => { cancelled = true }
  }, [careerStats])

  async function handleUsernameSubmit(e) {
    e.preventDefault()
    setUserError(null); setUser(null); setLeagues(null); setSelectedLeague(null)
    setLeagueData(null); setCareerStats(null); setCareerLoadProgress(null); setCurrentSeasonTotals(null); setLiveSeasonSettled(false); setFrozenPrior(null)
    setUserLoading(true)
    try {
      const result = await getUserByUsername(username.trim())
      if (!result) { setUserError('User not found.'); return }
      setUser(result)
      saveStoredUser({ user_id: result.user_id, username: result.username, display_name: result.display_name, avatar: result.avatar })
      setLeaguesLoading(true)
      const season = nflState?.season ?? new Date().getFullYear().toString()
      setLeagues((await getLeaguesForUser(result.user_id, season)) ?? [])
    } catch {
      setUserError('Could not find that username. Check the spelling and try again.')
    } finally {
      setUserLoading(false); setLeaguesLoading(false)
    }
  }

  function handleSwitch() {
    clearStoredUser(); clearStoredLeague()
    setUser(null); setUsername(''); setLeagues(null); setSelectedLeague(null)
    setLeagueData(null); setCareerStats(null); setCareerLoadProgress(null); setCurrentSeasonTotals(null); setLiveSeasonSettled(false); setFrozenPrior(null)
    setAutoLoadError(null)
    closePlayerDetail()
  }

  return (
    <>
      <HashRouter>
        <AppShell
          user={user}
          selectedLeague={selectedLeague}
          onSwitch={handleSwitch}
          showNav={!!leagueData}
          showRookies={isRookieSeason()}
          currentWeek={nflState?.week ?? null}
          searchablePlayers={searchablePlayers}
          popupOpen={tabs.length > 0}
          onOpenPlayerDetail={openPlayerDetail}
        >
          {autoLoadError && (
            <div className="mb-6">
              <div className="bg-[var(--c-amber-50)] border border-[var(--c-amber-200)] text-[var(--c-amber-800)] text-sm px-4 py-3 rounded">
                {autoLoadError}
              </div>
            </div>
          )}

          {(autoLoading || !nflState)
            ? (
              <div>
                {nflError
                  ? <p className="text-[var(--color-negative-text)]">Failed to load NFL state: {nflError.message}</p>
                  : <p className="text-[var(--color-text-muted)] text-sm mt-2">
                      {autoLoading
                        ? <>Loading <span className="font-medium text-[var(--color-text-secondary)]">{initialStoredLeague?.name}</span> for <span className="font-medium text-[var(--color-text-secondary)]">{user?.display_name || user?.username}</span>…</>
                        : 'Loading…'}
                    </p>
                }
              </div>
            )
            : !selectedLeague
              ? (
                <>
                  <form onSubmit={handleUsernameSubmit} className="flex gap-2 mb-4">
                    <input type="text" value={username} onChange={e => setUsername(e.target.value)}
                      placeholder="Sleeper username" required
                      className="border border-[var(--color-border)] rounded px-3 py-2 flex-1 max-w-xs" />
                    <button type="submit" disabled={userLoading}
                      className="bg-[var(--color-accent)] text-[var(--color-on-accent)] px-4 py-2 rounded disabled:opacity-50">
                      {userLoading ? 'Loading...' : 'Find User'}
                    </button>
                  </form>

                  {userError && <p className="text-[var(--color-negative-text)] mb-4">{userError}</p>}

                  {user && (
                    <div className="mb-8">
                      <p className="mb-3 text-[var(--color-text-secondary)]">
                        Leagues for <span className="font-semibold">{user.display_name || user.username}</span> — {nflState.season}
                      </p>
                      {leaguesLoading && <p className="text-[var(--color-text-muted)]">Loading leagues...</p>}
                      {leagues?.length === 0 && <p className="text-[var(--color-text-muted)]">No leagues found for this season.</p>}
                      {leagues && leagues.length > 0 && (
                        <div className="space-y-2">
                          {leagues.map(league => (
                            <button key={league.league_id}
                              onClick={() => {
                                setSelectedLeague(league)
                                saveStoredLeague({ league_id: league.league_id, name: league.name, season: league.season, scoring_type: league.scoring_type, total_rosters: league.total_rosters })
                              }}
                              className={`w-full max-w-lg text-left border rounded p-4 transition-colors ${
                                selectedLeague?.league_id === league.league_id ? 'border-[var(--color-accent)] bg-[var(--color-accent-subtle-bg)]' : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                              }`}>
                              <div className="font-semibold">{league.name}</div>
                              <div className="text-sm text-[var(--color-text-muted)] mt-1 flex gap-4">
                                <span>{scoringLabel(league.scoring_settings?.rec)}</span>
                                <span>{league.total_rosters} teams</span>
                                <span>{league.status}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )
              : !leagueData
                ? (
                  <div>
                    {leagueLoading && <p className="text-[var(--color-text-muted)]">Loading league data...</p>}
                    {leagueError && <p className="text-[var(--color-negative-text)]">Error: {leagueError}</p>}
                  </div>
                )
                : (
                  // Provider wraps the router unconditionally (not gated on careerStats — that
                  // would blank every route for the whole career load). The pop-up, mounted just
                  // inside it, carries its own tabs.length > 0 && careerStats guard.
                  <ProfileDataContext.Provider value={profileContextValue}>
                    <Routes>
                      <Route path="/" element={<Navigate to={DEFAULT_ROUTE} replace />} />
                      {/* weekly-decision-1-lineup.md §7 — props-only, exactly as /teams is.
                          Its own useWeeklyDecision hook orchestrates the live-Sleeper weekly
                          fetches; nothing here feeds the playerRows pipeline. */}
                      <Route path="/week" element={
                        <WeekView
                          careerStats={careerStats}
                          defenceAllowed={defenceAllowed}
                          percentileBasis={starterPercentiles}
                          rosterTeams={leagueData.rosterTeams}
                          rosterPositions={leagueData.rosterPositions}
                          scoringSettings={leagueData.scoringSettings}
                          playerMap={leagueData.playerMap}
                          nflState={nflState}
                          myTeamName={myTeamName}
                          nflScheduleByYear={nflScheduleByYear} teamContextByYear={teamContextByYear} onOpenPlayerDetail={openPlayerDetail} seasonProjections={scoredSeasonProjections}
                          leagueId={selectedLeague?.league_id ?? null} standings={leagueData.standings}
                          starterWeeks={leagueData.starterWeeks ?? []}
                        />
                      } />
                      {/* Portfolio reads careerStats/playerMap for the lineup, rank, games, share,
                          snap and role columns, and is props-only like Market. */}
                      <Route path="/portfolio" element={
                        <Portfolio
                          playerRows={playerRowsWithProj}
                          loaded={!!careerStats}
                          rosterTeams={leagueData.rosterTeams}
                          seasonProjections={scoredSeasonProjections}
                          myTeamName={myTeamName}
                          onOpenPlayerDetail={openPlayerDetail}
                          tradedPicks={tradedPicks}
                          ktcPickTable={ktcPickTable}
                          firstLiveDraftSeason={leagueData.firstLiveDraftSeason}
                          draftRounds={leagueData.draftRounds}
                          careerStats={careerStats}
                          playerMap={leagueData.playerMap}
                          rosterPositions={leagueData.rosterPositions}
                          scoringSettings={leagueData.scoringSettings}
                          leagueName={selectedLeague?.name ?? null}
                          teamContextByYear={teamContextByYear}
                          gameLogsByYear={gameLogsByYear}
                          onNeedGameLogSeason={onNeedGameLogSeason}
                          nflScheduleByYear={nflScheduleByYear}
                          defenceAllowed={defenceAllowed}
                          nflState={nflState}
                          liveSeasonTotals={liveSeasonUsable ? currentSeasonTotals : null}
                          percentileBasis={starterPercentiles}
                          liveWeeklyRows={selectLiveWeekly(defenceWeeklyByYear, nflState)}
                          starterWeeks={leagueData.starterWeeks ?? []}
                        />
                      } />
                      <Route path="/market" element={
                        <Market
                          playerRows={playerRowsWithProj}
                          loaded={!!careerStats}
                          careerStats={careerStats}
                          playerMap={leagueData.playerMap}
                          seasonProjections={scoredSeasonProjections}
                          scoringPosteriors={scoringPosteriors}
                          frozenPriorStatus={frozenPrior && { status: frozenPrior.status, reason: frozenPrior.reason ?? null, dateKey: frozenPrior.dateKey ?? null }}
                          ktcHistory={ktcHistory}
                          gameLogsByYear={gameLogsByYear}
                          teamContextByYear={teamContextByYear}
                          advStats={advStats}
                          advStatsLive={advStatsLive}
                          liveSeason={nflState?.season ? parseInt(nflState.season, 10) : null}
                          currentSeasonTotals={currentSeasonTotals}
                          liveSeasonUsable={liveSeasonUsable}
                          myTeamName={myTeamName}
                          onOpenPlayerDetail={openPlayerDetail}
                          onNeedGameLogSeason={onNeedGameLogSeason}
                        />
                      } />
                      <Route path="/teams" element={
                        <Teams
                          playerRows={playerRowsWithProj}
                          loaded={!!careerStats}
                          careerStats={careerStats}
                          teamContextByYear={teamContextByYear}
                          myTeamName={myTeamName}
                          defenceAllowed={defenceAllowed}
                        />
                      } />
                      <Route path="/teams/:abbr" element={
                        <TeamDetail
                          playerRows={playerRowsWithProj}
                          loaded={!!careerStats}
                          careerStats={careerStats}
                          teamContextByYear={teamContextByYear}
                          myTeamName={myTeamName}
                          coaching={enrichmentMap?.coaching ?? null}
                          onNeedTeamHistory={onNeedTeamHistory}
                          playersMap={leagueData?.playerMap ?? null}
                          rosterTeams={leagueData?.rosterTeams ?? null}
                          oline={olineLive}
                          onNeedOline={onNeedOline}
                          onOpenPlayerDetail={openPlayerDetail}
                          liveSeason={nflState?.season ? parseInt(nflState.season, 10) : null}
                          currentSeasonTotals={currentSeasonTotals}
                          liveUsable={liveSeasonUsable}
                          liveWeeklyRows={selectLiveWeekly(defenceWeeklyByYear, nflState)}
                          scoringSettings={leagueData?.scoringSettings ?? null}
                          gameLogsByYear={gameLogsByYear}
                        />
                      } />
                      <Route path="/board" element={<Board />} />
                      <Route path="/roster" element={<Navigate to="/portfolio" replace />} />
                      {/* 1b Slice viii retired the Explorer surface; redirect rather than 404 —
                          /players was reachable by URL for six slices and old bookmarks/back-history
                          must not break, same treatment as /roster above. */}
                      <Route path="/players" element={<Navigate to="/market" replace />} />
                      <Route path="/trade" element={<Trade />} />
                      <Route path="/league" element={<Navigate to="/league/standings" replace />} />
                      <Route path="/league/:view" element={<LeagueView leagueData={leagueData} />} />
                      <Route path="*" element={<Navigate to={DEFAULT_ROUTE} replace />} />
                    </Routes>

                    {tabs.length > 0 && careerStats && (
                      <PlayerDetailTabs
                        tabs={tabs}
                        activeTab={activeTab}
                        onSelectTab={setActiveTab}
                        onCloseTab={closeTab}
                        onCloseAll={closePlayerDetail}
                        onOpenPlayerDetail={openPlayerDetail}
                        myTeamName={myTeamName}
                      />
                    )}

                    <div className="mt-8 pt-4 border-t">
                      <ClearCacheButton />
                      <div className="mt-2">
                        <ExportDataButton />
                      </div>
                    </div>
                  </ProfileDataContext.Provider>
                )}
        </AppShell>
      </HashRouter>

      <CareerLoadProgressBar progress={careerLoadProgress} />
    </>
  )
}

export default App
