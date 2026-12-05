import { DegradedBlock } from './DegradedBlock'
import { DepthChart } from '../teams/DepthChart'
import { teamPageCode } from '../../utils/teamLink'

// The depth chart on the pop-up's Team tab: team resolution around the team page's DepthChart, which
// emits the Usage and Depth chart cards (this passes the card class). Only the no-team card is
// titled here.
// Props-only; reads no context — currentSeasonTotalsIsolation.test.js requires it, and the section
// can then move to another place in the pop-up unchanged. View-only.
const CARD = 'bg-dp-card border border-dp-border rounded-[12px] px-5 py-[18px]'

export function DepthSection({
  playerId, team, playersMap, rosterTeams, myTeamName, playerRows, careerStats, currentSeasonTotals,
  liveUsable, liveWeeklyRows, scoringSettings, gameLogsByYear, oline, onNeedOline, onOpenPlayerDetail, liveSeason,
}) {
  const abbr = teamPageCode(team)
  if (abbr == null) {
    return (
      <section data-testid="dc-depth-block" className={CARD}>
        <div className="text-[13px] font-semibold text-dp-text mb-3.5">Depth chart</div>
        <DegradedBlock kind="no-baseline">No depth chart — not on an NFL team.</DegradedBlock>
      </section>
    )
  }
  return (
    <DepthChart
      blockClassName={CARD}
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
  )
}
