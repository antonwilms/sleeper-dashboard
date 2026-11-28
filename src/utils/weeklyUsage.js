// weekly-decision-1-lineup.md §3 — the four usage shares, all derived from one Sleeper weekly
// payload (`getWeeklyStatRows`). Pure, no React, no I/O. This module is why the lineup panel has
// NO data-store dependency and cannot be blocked by an ingest job: every input is the live Sleeper
// stats endpoint, read via `sleeperStats.js`'s meta-preserving fetch, not the data repo.
//
// The null-vs-zero rule for SNAP (parent §1.1, and the single most important rule in this module):
//   off_snp present,  tm_off_snp present               -> the ratio
//   off_snp ABSENT,   tm_off_snp present, gp === 1      -> 0   (active, zero offensive snaps — a
//                                                               measured zero, not a missing one)
//   gp absent / no tm_off_snp                           -> null (no observation at all)
// Rendering the middle case as `—` says "we don't know" about a player we KNOW took no offensive
// snaps — the opposite reading for a start/sit call. `accumulateUsage` encodes this by only ever
// summing a week into the snap totals when `tm_off_snp` is present for that week (regardless of
// whether `off_snp` itself is present — an absent `off_snp` contributes a real 0), and only
// considering a week at all when `gp === 1`; `computeUsageShares` then returns `null` exactly when
// no week contributed to those tallies at all.

// One pass over one week's row map -> { [abbr]: { passAtt, rushAtt, offSnp, rushTd, recTd } }, the 32
// `TEAM_*` whole-team aggregate rows, keyed WITHOUT the `TEAM_` prefix, Sleeper domain. A team absent
// from the returned map did not play that week (bye) — W2 §5 reuses that same signal; this function
// does not itself render anything for it. TD keys are omitted by Sleeper when zero, like every other
// key — the accumulator below reads an absent one as 0.
export function buildTeamAggregates(weekRows) {
  const result = {}
  if (!weekRows) return result
  for (const [key, row] of Object.entries(weekRows)) {
    if (!key.startsWith('TEAM_')) continue
    const abbr = key.slice(5)
    const stats = row?.stats ?? {}
    result[abbr] = {
      passAtt: stats.pass_att ?? null,
      rushAtt: stats.rush_att ?? null,
      offSnp: stats.off_snp ?? null,
      rushTd: stats.rush_td ?? null,
      recTd: stats.rec_td ?? null,
    }
  }
  return result
}

// weeklyMaps: [{ week, rows, teamAggregates }] for PLAYED weeks only (1..currentWeek-1 — the
// caller, useWeeklyDecision.js, is responsible for excluding the in-progress current week). `rows`
// is a getWeeklyStatRows map, `teamAggregates` that same week's buildTeamAggregates output.
//
// Sums the player's carries/targets/receptions and the TEAM's attempts/snaps ACROSS the window,
// then divides once in computeUsageShares — never averages per-week shares, which is the same
// "never sum or average a stored rate" trap in its counting-component form (a 2-carry/40-att week
// and a 20-carry/20-att week average to 27.5%, not the true 22/60 = 36.7%).
//
// NO `team` PARAMETER. The player's team for week w is `rows[playerId].team` — that week's OWN
// row — which is why sleeperStats.js's getWeeklyStatRows exists at all (getWeeklyStats strips
// `team`). A mid-season trade then divides each week's carries by the team he actually played for
// that week; fixing one team across the window, or falling back to a static playerMap lookup,
// would silently divide a traded player's whole season by the wrong denominator.
export function accumulateUsage(weeklyMaps, playerId) {
  const totals = {
    played: false,
    rushAtt: 0, rec: 0, recTgt: 0,
    teamRushAtt: 0, teamPassAtt: 0,
    offSnp: 0, tmOffSnp: 0,
    snapObservations: 0,
    passTd: 0, rushTd: 0, recTd: 0,
    teamRushTd: 0, teamRecTd: 0,
    playedWeeks: 0,
  }

  for (const wk of weeklyMaps ?? []) {
    const row = wk?.rows?.[playerId]
    const stats = row?.stats
    if (!stats || stats.gp !== 1) continue // did not play this week — no observation to add

    totals.played = true
    totals.playedWeeks += 1
    const teamAgg = wk.teamAggregates?.[row.team]

    totals.rushAtt += stats.rush_att ?? 0
    totals.rec += stats.rec ?? 0
    totals.recTgt += stats.rec_tgt ?? 0
    totals.teamRushAtt += teamAgg?.rushAtt ?? 0
    totals.teamPassAtt += teamAgg?.passAtt ?? 0
    totals.passTd += stats.pass_td ?? 0
    totals.rushTd += stats.rush_td ?? 0
    totals.recTd += stats.rec_td ?? 0
    totals.teamRushTd += teamAgg?.rushTd ?? 0
    totals.teamRecTd += teamAgg?.recTd ?? 0

    // The snap null-vs-zero rule lives here: a week only contributes to the snap tally when
    // tm_off_snp is present (a real observation, whether or not off_snp itself is present); an
    // absent off_snp beside a present tm_off_snp adds a real 0, not a skip.
    if (stats.tm_off_snp != null) {
      totals.offSnp += stats.off_snp ?? 0
      totals.tmOffSnp += stats.tm_off_snp
      totals.snapObservations += 1
    }
  }

  return totals
}

function ratio(num, denom, played) {
  if (!played || !(denom > 0)) return null
  return num / denom
}

// → { rush, target, touch, snap, td }, each a number in [0,1] or null.
//
// Definitions (Sleeper keys, all carried by the Sleeper weekly stats payload):
//   rush   = player rush_att   / team rush_att
//   target = player rec_tgt    / team pass_att
//   touch  = (player rush_att + player rec) / (team rush_att + team pass_att)
//   snap   = accumulated off_snp / accumulated tm_off_snp (the per-player tm_off_snp denominator,
//            NOT the team aggregate row — verified identical across every player on a team)
//   td     = player (rush_td + rec_td) / team (rush_td + rec_td); null for QB (count only).
//
// Position gating matches the design: `rush` is null for WR/TE, `target` is null for QB — a share
// the design deliberately leaves blank, not a zero-denominator accident.
//
// pass_att/rush_att are ATTEMPTS, not plays — they exclude sacks and include kneels. Target share
// over team pass attempts is the conventional definition anyway.
export function computeUsageShares(totals, position) {
  const played = !!totals?.played
  const rush = position === 'WR' || position === 'TE' ? null : ratio(totals?.rushAtt, totals?.teamRushAtt, played)
  const target = position === 'QB' ? null : ratio(totals?.recTgt, totals?.teamPassAtt, played)
  const touch = ratio((totals?.rushAtt ?? 0) + (totals?.rec ?? 0), (totals?.teamRushAtt ?? 0) + (totals?.teamPassAtt ?? 0), played)

  const snapObservations = totals?.snapObservations ?? 0
  const snap = snapObservations > 0
    ? (totals.tmOffSnp > 0 ? totals.offSnp / totals.tmOffSnp : 0)
    : null

  const td = position === 'QB' ? null : ratio((totals?.rushTd ?? 0) + (totals?.recTd ?? 0),
    (totals?.teamRushTd ?? 0) + (totals?.teamRecTd ?? 0), played)

  return { rush, target, touch, snap, td }
}

// weekly-decision-2-panels.md §1a — the prior-season grey sub-line, SNAP only. `buildPerSeasonTeamShares`
// / `buildUsageHistory` (outlookPositionStats.js) are a DIFFERENT basis — target/carry shares divided by
// summed player totals rather than team pass_att/rush_att, a gp >= 8 floor, RB-only carry share — and
// their stored `TEAM_*` season denominator is the team's WHOLE season, not the played-weeks basis
// `computeUsageShares` above uses, so it cannot be scaled into agreement ("omit rather than
// approximate", CLAUDE.md). Only SNAP survives on W1's exact basis: a player's own `tm_off_snp` already
// counts only the games he played, so no team-denominator mismatch exists for this one field.
// RUSH/TARGET/TOUCH deliberately render no sub-line — a decision, not a gap; revisitable if a stated
// approximation is wanted later.
//
// seasonRows = careerStats[deriveDataSeason(careerStats)] (NOT season - 1 — must agree with the
// season W1 §5.3 blends against, or the grey line describes a different year than its ALLOWS column).
// Same null-vs-zero rule as `accumulateUsage`/`computeUsageShares`: an absent `off_snp` beside a
// present `tm_off_snp` (and a real season, gamesPlayed > 0) is a measured 0, not a missing value.
export function priorSeasonSnapShare(seasonRows, playerId) {
  const row = seasonRows?.[playerId]
  if (!row) return null
  if (!(row.gamesPlayed > 0)) return null
  const tmOffSnp = row.stats?.tm_off_snp
  if (!(tmOffSnp > 0)) return null
  const offSnp = row.stats?.off_snp ?? 0
  return offSnp / tmOffSnp
}

// ---------------------------------------------------------------------------------------------
// week-lineup-cleanup.md §2 — red-zone usage and the raw counts behind each share. Red-zone usage
// reads the team row directly rather than through `buildTeamAggregates` (a history choice; no
// cross-repo contract cites this module).
//
// Red-zone basis. A player's `rush_rz_att` / `rec_rz_tgt` and the team's `rush_rz_att` /
// `pass_rz_att` are Sleeper weekly-stat keys. Sleeper OMITS a key when its value is zero — on
// player rows and on `TEAM_*` rows alike — so an absent key is 0 (the same zero-omission rule as
// `off_snp` above). The team row is read directly: `TEAM_` + that week's own `row.team`, so a
// traded player divides each week by the team he played for. The RZ TGT denominator is team
// `pass_rz_att` (not `rec_rz_tgt`) so it matches TARGET's "targets ÷ team pass attempts".
export function accumulateRedZone(weeklyMaps, playerId) {
  const totals = { played: false, rzRush: 0, rzTgt: 0, teamRzRush: 0, teamRzPass: 0 }

  for (const wk of weeklyMaps ?? []) {
    const row = wk?.rows?.[playerId]
    const stats = row?.stats
    if (!stats || stats.gp !== 1) continue

    totals.played = true
    const teamStats = wk.rows?.['TEAM_' + row.team]?.stats

    totals.rzRush += stats.rush_rz_att ?? 0
    totals.rzTgt += stats.rec_rz_tgt ?? 0
    totals.teamRzRush += teamStats?.rush_rz_att ?? 0
    totals.teamRzPass += teamStats?.pass_rz_att ?? 0
  }

  return totals
}

// → { rzRush, rzTarget }, each a share in [0,1] or null. Position gating copies RUSH/TARGET:
// rzRush null for WR/TE, rzTarget null for QB. A team with zero red-zone attempts has a null share
// beside a real count of 0.
export function computeRedZoneShares(totals, position) {
  const played = !!totals?.played
  const rzRush = position === 'WR' || position === 'TE' ? null : ratio(totals?.rzRush, totals?.teamRzRush, played)
  const rzTarget = position === 'QB' ? null : ratio(totals?.rzTgt, totals?.teamRzPass, played)
  return { rzRush, rzTarget }
}

// → { rush, target, touch, snap, rzRush, rzTarget, td }, integer counts or null — the numerator of
// each share over the same played-weeks window. Position gating first, then played, so a count and
// its share are null together (except a zero denominator). `snap` follows the same null-vs-zero
// rule as `computeUsageShares`: an active player with zero snaps is 0, not null. `td` for a QB counts
// passing + rushing TDs (he has no TD share); for everyone else rushing + receiving.
export function computeUsageCounts(usageTotals, rzTotals, position) {
  const played = !!usageTotals?.played
  const rzPlayed = !!rzTotals?.played
  const noRush = position === 'WR' || position === 'TE'
  const noTarget = position === 'QB'
  return {
    rush: played && !noRush ? usageTotals.rushAtt : null,
    target: played && !noTarget ? usageTotals.recTgt : null,
    touch: played ? (usageTotals.rushAtt ?? 0) + (usageTotals.rec ?? 0) : null,
    snap: (usageTotals?.snapObservations ?? 0) > 0 ? usageTotals.offSnp : null,
    rzRush: rzPlayed && !noRush ? rzTotals.rzRush : null,
    rzTarget: rzPlayed && !noTarget ? rzTotals.rzTgt : null,
    td: played
      ? (position === 'QB'
        ? (usageTotals.passTd ?? 0) + (usageTotals.rushTd ?? 0)
        : (usageTotals.rushTd ?? 0) + (usageTotals.recTd ?? 0))
      : null,
  }
}

// The row's season usage — the ONE path both the lineup row and the league-starter usage pool
// (usagePercentiles.js) use, so a pool value is computed exactly like the share it is compared against.
// → { usage: { rush, target, touch, snap, td, rzRush, rzTarget }, counts: {…computeUsageCounts}, playedWeeks }
export function buildSeasonUsage(playedWeeklyMaps, playerId, position) {
  const totals = accumulateUsage(playedWeeklyMaps, playerId)
  const rz = accumulateRedZone(playedWeeklyMaps, playerId)
  return {
    usage: { ...computeUsageShares(totals, position), ...computeRedZoneShares(rz, position) },
    counts: computeUsageCounts(totals, rz, position),
    playedWeeks: totals.playedWeeks,
  }
}

// W2b-3 — the Usage & form trend: one share per completed week, null where that week has no
// observation. Each week is accumulateUsage over that one week, then computeUsageShares — the
// season cell's own functions, so the null-vs-zero rule cannot drift.
// -> { snap: (number|null)[], share: (number|null)[] | null, shareKind: 'target'|'rush'|null }
export function buildWeeklyUsageTrend(playedWeeklyMaps, playerId, position, throughWeek) {
  const length = Math.max(0, Math.min(throughWeek, 18))
  const byWeek = new Map((playedWeeklyMaps ?? []).map(wk => [wk.week, wk]))
  const shareKind = position === 'WR' || position === 'TE' ? 'target' : position === 'RB' ? 'rush' : null
  const snap = []
  const share = []
  for (let week = 1; week <= length; week += 1) {
    const wk = byWeek.get(week)
    if (!wk) {
      snap.push(null)
      share.push(null)
      continue
    }
    const shares = computeUsageShares(accumulateUsage([wk], playerId), position)
    snap.push(shares.snap ?? null)
    share.push(shareKind ? (shares[shareKind] ?? null) : null)
  }
  return { snap, share: shareKind ? share : null, shareKind }
}

// myteam-single-table.md §2.1 — a weekly-rows loader result (`loadDefenceWeeklyRows`: { year, weeks:
// [{ week, rows }], complete }) → the played-weeks maps buildSeasonUsage reads: [{ week, rows,
// teamAggregates }] for weeks < currentWeek, by week. null unless `complete` and `year === season`.
// Restates useWeeklyDecision.js's map shape (:169) and played-week cut (:215–218) — equality test U4.
export function playedWeeklyMapsFromResult(weeklyResult, season, currentWeek) {
  if (weeklyResult?.complete !== true || weeklyResult.year !== season || !Number.isFinite(currentWeek)) return null
  return (weeklyResult.weeks ?? [])
    .filter(wk => wk.week < currentWeek)
    .map(wk => ({ week: wk.week, rows: wk.rows, teamAggregates: buildTeamAggregates(wk.rows) }))
    .sort((a, b) => a.week - b.week)
}
