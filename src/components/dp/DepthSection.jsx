import { DegradedBlock } from './DegradedBlock'
import { DepthChart } from '../teams/DepthChart'
import { teamPageCode } from '../../utils/teamLink'

// The depth chart card on the pop-up's Team tab: card title and team resolution around the team
// page's DepthChart.
// Props-only; reads no context — currentSeasonTotalsIsolation.test.js requires it, and the section
// can then move to another place in the pop-up unchanged. View-only.
export function DepthSection({
  playerId, team, playersMap, rosterTeams, myTeamName, playerRows, careerStats, currentSeasonTotals,
  liveUsable, liveWeeklyRows, scoringSettings, gameLogsByYear, oline, onNeedOline, onOpenPlayerDetail, liveSeason,
}) {
  const abbr = teamPageCode(team)
  return (
    <>
      <div className="text-[13px] font-semibold text-dp-text mb-3.5">Depth chart</div>
      {abbr == null ? (
        <DegradedBlock kind="no-baseline">No depth chart — not on an NFL team.</DegradedBlock>
      ) : (
        <DepthChart
          abbr={abbr}
          subjectId={playerId}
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
          oline={oline ?? null}
          onNeedOline={onNeedOline}
          onOpenPlayerDetail={onOpenPlayerDetail}
          liveSeason={liveSeason}
        />
      )}
    </>
  )
}
