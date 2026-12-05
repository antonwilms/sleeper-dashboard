// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { DepthChart } from './DepthChart'
import { buildOffChartSkill } from '../../utils/depthChart'
import { buildStarterFacts, depthChartWindow, depthChartWindowStats } from '../../utils/depthChartStats'
import { seasonLinesFromCareer } from '../../utils/weeklyRanks'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const pm = {
  // Keys are inserted in REVERSE depth order, so only the sort can produce the depth order.
  de2: { team: 'KC', position: 'DE', full_name: 'Backup Lde', depth_chart_position: 'LDE', depth_chart_order: 2 },
  de1: { team: 'KC', position: 'DE', full_name: 'Starter Lde', depth_chart_position: 'LDE', depth_chart_order: 1, injury_status: 'Out' },
  dl1: { team: 'KC', position: 'DT', full_name: 'Generic Dl', depth_chart_position: 'DL', depth_chart_order: 1 },
  ol1: { team: 'KC', position: 'OT', full_name: 'Sleeper Olman', depth_chart_position: 'OL', depth_chart_order: 1, gsis_id: '00-9', espn_id: 9 },
  mapped: { team: 'KC', position: 'OT', full_name: 'Mapped Tackle', depth_chart_position: 'OL', gsis_id: '00-7', espn_id: 7 },
  qbN: { team: 'KC', position: 'QB', full_name: 'Nolan Null', depth_chart_position: 'QB' },
  qb2: { team: 'KC', position: 'QB', full_name: 'Second Back', depth_chart_position: 'QB', depth_chart_order: 2 },
  qb: { team: 'KC', position: 'QB', full_name: 'Quincy Back', depth_chart_position: 'QB', depth_chart_order: 1 },
  wr: { team: 'KC', position: 'WR', full_name: 'Wide Rec', depth_chart_position: 'LWR', depth_chart_order: 1 },
  te: { team: 'KC', position: 'TE', full_name: 'Tight End', depth_chart_position: 'TE', depth_chart_order: 1, injury_status: 'Questionable', injury_body_part: 'Knee' },
  fb: { team: 'KC', position: 'FB', full_name: 'Full Back', depth_chart_position: 'RB', depth_chart_order: 1 },
  kr: { team: 'KC', position: 'WR', full_name: 'Kick Returner', depth_chart_position: 'KR', depth_chart_order: 1 },
  dt: { team: 'KC', position: 'DT', full_name: 'Tackle Dt', depth_chart_position: 'RDE', depth_chart_order: 1, injury_status: 'Out' },
}
const rosterTeams = [
  { teamName: 'My Squad', starters: [{ id: 'qb' }], bench: [{ id: 'fb' }, { id: 'qb2' }], reserve: [], taxi: [] },
  { teamName: 'Other Squad', starters: [{ id: 'wr' }], bench: [], reserve: [], taxi: [] },
]
const oline = {
  complete: true, year: 2026,
  latestByTeam: { KC: { date: '2026-11-07', ol: [
    { slot: 'LT', rank: 1, name: 'Oline Leftie', gsisId: null, espnId: null },
    { slot: 'LG', rank: 1, name: 'Mapped Tackle', gsisId: '00-7', espnId: '7' },
  ] } },
}

const snapRow = (off) => ({ gamesPlayed: 1, fantasyPoints: 10, team: 'KC', stats: { off_snp: off, tm_off_snp: 100 } })
const careerStats = { 2025: { qb: snapRow(98), wr: snapRow(88) } }

function setup(props = {}) {
  const onOpenPlayerDetail = vi.fn(), onNeedOline = vi.fn()
  render(
    <MemoryRouter>
      <DepthChart abbr="KC" playersMap={pm} rosterTeams={rosterTeams} myTeamName="My Squad"
        oline={oline} onNeedOline={onNeedOline} onOpenPlayerDetail={onOpenPlayerDetail} liveSeason={2026} {...props} />
    </MemoryRouter>
  )
  return { onOpenPlayerDetail, onNeedOline }
}

const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
// Opens the depth title's popover and returns its text.
const openDepthTitle = () => {
  fireEvent.click(within(screen.getByTestId('dc-depth-title')).getByRole('button'))
  return screen.getByRole('dialog').textContent
}

describe('DepthChart', () => {
  it('14: order-1 LDE is the starter line, order-2 the backup', () => {
    setup()
    fireEvent.click(screen.getByTestId('dc-unit-defense'))
    const card = screen.getByTestId('dc-slot-LDE')
    expect(card.textContent).toMatch(/Starter Lde.*2\. Backup Lde/)
    expect(card.textContent.indexOf('Starter Lde')).toBeLessThan(card.textContent.indexOf('Backup Lde'))
  })
  it('15: generic DL card renders the DL-coded player', () => {
    setup()
    fireEvent.click(screen.getByTestId('dc-unit-defense'))
    expect(within(screen.getByTestId('dc-generic-DL')).getByText('Generic Dl')).toBeInTheDocument()
  })
  it('16: OL cards come from oline; Sleeper OL names appear nowhere', () => {
    setup()
    expect(within(screen.getByTestId('dc-slot-LT')).getByText('Leftie')).toBeInTheDocument()
    expect(screen.queryByText('Sleeper Olman')).toBeNull()
  })
  it('17: unmapped OL is text, mapped OL is a button that opens the pop-up', () => {
    const { onOpenPlayerDetail } = setup()
    expect(screen.getByTestId('dc-ol-unmapped').textContent).toBe('Leftie')
    expect(screen.queryByRole('button', { name: 'Leftie' })).toBeNull()
    fireEvent.click(screen.getByTestId('dc-ol-mapped'))
    expect(onOpenPlayerDetail).toHaveBeenCalledWith('mapped')
  })
  it('18: fantasy layer is keyed on slot code', () => {
    const { onOpenPlayerDetail } = setup()
    expect(within(screen.getByTestId('dc-owner-qb')).getByText('Your team')).toBeInTheDocument()
    expect(within(screen.getByTestId('dc-slot-LWR')).getByText('Other Squad')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('dc-player-qb'))
    expect(onOpenPlayerDetail).toHaveBeenCalledWith('qb')
    expect(screen.getByTestId('dc-injury-te').textContent).toBe('Q')
    expect(screen.getByTestId('dc-injury-te')).toHaveAttribute('title', 'Questionable · Knee')
    // slot/position disagreement
    expect(screen.getByTestId('dc-player-fb')).toBeInTheDocument()
    expect(screen.getByTestId('dc-other-WR').textContent).toContain('Kick Returner')
    expect(screen.queryByTestId('dc-player-kr')).toBeNull()
  })
  it('19: title popover and oline states, each OL status inside the formation', () => {
    const status = (text) => within(screen.getByTestId('dc-formation')).getByText(text)
    const noCaption = () => {
      expect(screen.queryByTestId('depth-caption')).toBeNull()
      expect(screen.queryByText(/^Sleeper depth order/)).toBeNull()
    }
    const { onNeedOline } = setup()
    expect(onNeedOline).toHaveBeenCalled()
    noCaption()
    let dialog = openDepthTitle()
    expect(dialog).toContain('Sleeper depth order · OL via nflverse, as of 2026-11-07')
    expect(dialog).not.toContain(' · 2025')
    cleanup()
    setup({ careerStats })
    noCaption()
    dialog = openDepthTitle()
    expect(dialog).toContain('Depth chart · 2025')
    expect(dialog).toContain('Sleeper depth order · OL via nflverse, as of 2026-11-07')
    cleanup()
    setup({ oline: null })
    expect(status('Loading offensive line…')).toBeInTheDocument()
    dialog = openDepthTitle()
    expect(dialog).toContain('Sleeper depth order')
    expect(dialog).not.toContain('OL via')
    for (const slot of ['LWR', 'QB', 'RB', 'TE']) expect(screen.getByTestId(`dc-slot-${slot}`)).toBeInTheDocument()
    expect(screen.getByTestId('dc-player-wr')).toBeInTheDocument()
    cleanup()
    setup({ oline: { complete: false } })
    expect(status('NOT YET — ACCRUING')).toBeInTheDocument()
    expect(status(/No offensive-line depth chart loaded for 2026/)).toBeInTheDocument()
    cleanup()
    setup({ oline: { complete: true, year: 2026, generatedAt: '2026-11-07T00:00:00Z', latestByTeam: { BUF: oline.latestByTeam.KC } } })
    expect(status('NO BASELINE')).toBeInTheDocument()
    expect(status('No offensive-line depth chart for KC.')).toBeInTheDocument()
    expect(screen.queryByTestId('dc-slot-LT')).toBeNull()
    dialog = openDepthTitle()
    expect(dialog).toContain('Sleeper depth order')
    expect(dialog).not.toContain('OL via')
  })

  it('line rank sits on the OL area in every oline state; an under-floor team gets no rank', () => {
    const team = (code, stats) => ({ team: code, gamesPlayed: 12, stats })
    const withTeams = { 2025: {
      ...careerStats[2025],
      TEAM_KC: team('KC', { pass_att: 380, pass_sack: 20, rush_att: 74, rush_yd: 400, rush_yac: 150 }),
      TEAM_BUF: team('BUF', { pass_att: 392, pass_sack: 8, rush_att: 300, rush_yd: 1200, rush_yac: 500 }),
      TEAM_DAL: team('DAL', { pass_att: 360, pass_sack: 40, rush_att: 300, rush_yd: 1100, rush_yac: 500 }),
    } }
    const line = () => within(screen.getByTestId('dc-formation')).getByTestId('dc-ol-rank')

    setup({ careerStats: withTeams })
    expect(screen.getByTestId('dc-ol-rank-pass').textContent).toBe('2nd')
    expect(screen.getByTestId('dc-ol-rank-pass').textContent).not.toContain('of')
    expect(screen.getByTestId('dc-ol-rank-pass')).toHaveAttribute('title', '2nd of 3')
    expect(line().textContent).toContain('5.0% sacked')
    expect(screen.getByTestId('dc-ol-rank-run').textContent).toBe('—')
    expect(line().textContent).toContain('under 75 carries')
    expect(screen.getByTestId('dc-ol-rank-run').parentElement.textContent).not.toMatch(/\d(st|nd|rd|th)\b/)
    cleanup()
    setup({ careerStats: withTeams, oline: null })
    expect(line()).toBeInTheDocument()
    cleanup()
    setup({ careerStats: null })
    expect(screen.queryByTestId('dc-ol-rank')).toBeNull()
  })

  it('without team totals both items read — (no team totals)', () => {
    setup({ careerStats })
    expect(screen.getByTestId('dc-ol-rank-pass').textContent).toBe('—')
    expect(screen.getByTestId('dc-ol-rank-run').textContent).toBe('—')
    const text = screen.getByTestId('dc-ol-rank').textContent
    expect(text.split('(no team totals)')).toHaveLength(3)
    expect(text).not.toContain('under 100 dropbacks')
    expect(text).not.toContain('under 75 carries')
    expect(text).not.toContain(' of ')
  })

  it('T6: the formation lists a slot in depth order, a null order last', () => {
    setup()
    const slot = screen.getByTestId('dc-slot-QB')
    const [starter, second, third] = ['dc-card-qb', 'dc-backup-qb2', 'dc-backup-qbN'].map(id => screen.getByTestId(id))
    for (const el of [starter, second, third]) expect(slot.contains(el)).toBe(true)
    expect(follows(second, third)).toBe(true)
    expect(follows(starter, second)).toBe(true)
    expect(follows(starter, third)).toBe(true)
    expect(screen.getByTestId('dc-depth-qb2').textContent).toBe('#2')
    expect(screen.getByTestId('dc-depth-qbN').textContent).toBe('#3')
  })

  it('T7: only the user\'s own players read "Your team"; others read their owner or Free agent', () => {
    setup()
    expect(screen.getByTestId('dc-owner-qb').textContent).toBe('Your team')
    expect(screen.getByTestId('dc-owner-qb')).toHaveClass('text-dp-accent')
    expect(screen.getByTestId('dc-owner-wr').textContent).toBe('Other Squad')
    expect(screen.getByTestId('dc-owner-wr')).toHaveClass('text-dp-text-4')
    expect(screen.getByTestId('dc-owner-te').textContent).toBe('Free agent')
    expect(screen.getByTestId('dc-owner-qb2').textContent).toBe('Your team')
    expect(screen.getByTestId('dc-owner-qb2')).toHaveClass('text-dp-accent')
    expect(screen.getByTestId('dc-owner-qbN').textContent).toBe('Free agent')
    // exactly the My Squad players: qb (starter), qb2 (backup), fb (starter)
    const marked = screen.getAllByText('Your team')
    expect(marked).toHaveLength(3)
    expect(marked.every(el => el.classList.contains('text-dp-accent'))).toBe(true)
  })

  it('T8: unloaded rosters render no owner line, never Free agent', () => {
    setup({ rosterTeams: null })
    expect(document.querySelectorAll('[data-testid^="dc-owner-"]')).toHaveLength(0)
    expect(screen.queryByText('Free agent')).toBeNull()
    expect(screen.queryByText('Your team')).toBeNull()
  })

  it('T9: starter, backup and resolvable OL open the pop-up by id; unresolved OL is not a button', () => {
    const { onOpenPlayerDetail } = setup()
    for (const [testId, id] of [['dc-player-qb', 'qb'], ['dc-player-qb2', 'qb2'], ['dc-ol-mapped', 'mapped']]) {
      onOpenPlayerDetail.mockClear()
      fireEvent.click(screen.getByTestId(testId))
      expect(onOpenPlayerDetail).toHaveBeenCalledWith(id)
    }
    expect(screen.getByTestId('dc-ol-unmapped').closest('button')).toBeNull()
  })

  it('T10: a QB has no snap figure; a receiver does', () => {
    setup({ careerStats })
    expect(screen.queryByTestId('dc-snaps-qb')).toBeNull()
    expect(screen.getByTestId('dc-meta-qb').children).toHaveLength(2)
    expect(screen.getByTestId('dc-snaps-wr').textContent).toContain('88%')
    expect(screen.getByTestId('dc-dyn-wr').textContent).toContain('—')
    expect(screen.getByTestId('dc-age-wr')).toBeInTheDocument()
  })

  it('T11: no subject ring on the team page', () => {
    setup()
    expect(document.querySelector('[data-subject]')).toBeNull()
  })

  it('T12: the unit switch shows one view at a time; defenders stay plain text', () => {
    setup({ careerStats })
    expect(screen.getByTestId('dc-formation')).toBeInTheDocument()
    expect(screen.getByTestId('dc-usage-block')).toBeInTheDocument()
    expect(screen.queryByTestId('dc-slot-LDE')).toBeNull()
    expect(screen.queryByTestId('dc-slot-K')).toBeNull()
    fireEvent.click(screen.getByTestId('dc-unit-defense'))
    expect(screen.getByTestId('dc-slot-LDE')).toBeInTheDocument()
    expect(screen.getByTestId('dc-generic-DL')).toBeInTheDocument()
    expect(screen.queryByTestId('dc-formation')).toBeNull()
    expect(screen.getByTestId('dc-usage-block')).toBeInTheDocument()
    // defender: no button, no chip
    expect(screen.queryByTestId('dc-player-de1')).toBeNull()
    expect(screen.queryByTestId('dc-injury-de1')).toBeNull()
    expect(screen.queryByTestId('dc-injury-dt')).toBeNull()
    fireEvent.click(screen.getByTestId('dc-unit-special'))
    expect(screen.getByTestId('dc-slot-K')).toBeInTheDocument()
    expect(screen.queryByTestId('dc-slot-LDE')).toBeNull()
    expect(screen.getByTestId('dc-usage-block')).toBeInTheDocument()
  })

  it('T14: a team with no depth data renders one degraded block and no switch', () => {
    setup({ abbr: 'BUF' })
    expect(screen.getByText('NO BASELINE')).toBeInTheDocument()
    expect(screen.getByText('No depth chart for BUF.')).toBeInTheDocument()
    expect(document.querySelector('[data-testid^="dc-unit-"]')).toBeNull()
    expect(screen.queryByTestId('dc-usage-block')).toBeNull()
    expect(screen.getByTestId('dc-depth-title').textContent).toBe('Depth chart')
  })

  it('N4: the usage block sits above the formation, outside the depth block', () => {
    setup({ careerStats })
    const usage = screen.getByTestId('dc-usage-block')
    expect(follows(usage, screen.getByTestId('dc-unit-offense'))).toBe(true)
    expect(follows(usage, screen.getByTestId('dc-formation'))).toBe(true)
    expect(screen.getByTestId('dc-depth-block').contains(usage)).toBe(false)
  })

  it('N6: no caption text is left visible beside the title popovers', () => {
    setup({ careerStats })
    expect(screen.queryByRole('dialog')).toBeNull()
    const depth = screen.getByTestId('dc-depth-block').textContent
    expect(depth).not.toContain('Sleeper depth order')
    expect(depth).not.toContain('· 2025')
    expect(screen.getByTestId('dc-usage-block').textContent).not.toContain('· 2025')
  })
})

describe('DepthChart — off the depth chart, and the K card', () => {
  const withHurt = {
    ...pm,
    hurt: { team: 'KC', position: 'WR', full_name: 'Hurt Receiver', depth_chart_position: null, status: 'Inactive', injury_status: 'IR' },
    healthy: { team: 'KC', position: 'WR', full_name: 'Healthy Receiver', depth_chart_position: null, status: 'Active', injury_status: null },
  }

  it('13: the slot-less skill player is a dimmed tile in an Injured row inside the formation card', () => {
    const { onOpenPlayerDetail } = setup({ playersMap: withHurt })
    const row = screen.getByTestId('dc-offchart')
    expect(within(row).getByText('Injured')).toBeInTheDocument()
    const listed = [...row.querySelectorAll('[data-testid^="dc-injured-"]')]
      .map(el => el.dataset.testid).filter(id => !id.startsWith('dc-injured-body-')).map(id => id.replace('dc-injured-', ''))
    expect(listed).toEqual(buildOffChartSkill({ playersMap: withHurt, abbr: 'KC' }).map(e => e.id))
    expect(screen.getByTestId('dc-injured-hurt').textContent).toContain('WR')
    const code = screen.getByTestId('dc-offchart-injury-hurt')
    const body = screen.getByTestId('dc-injured-body-hurt')
    expect(code.textContent).toBe('IR')
    expect(body.contains(code)).toBe(false)
    expect(body).toHaveClass('opacity-60')
    expect(row.textContent).not.toContain('Mapped Tackle')
    expect(row.textContent).not.toContain('Healthy Receiver')
    fireEvent.click(screen.getByTestId('dc-offchart-hurt'))
    expect(onOpenPlayerDetail).toHaveBeenCalledWith('hurt')
    const card = screen.getByTestId('dc-formation').parentElement
    expect(card).toHaveClass('rounded-[12px]')
    expect(row.closest('.rounded-\\[12px\\]')).toBe(card)
  })

  it('13: no line when every skill player has a slot', () => {
    setup()
    expect(screen.queryByTestId('dc-offchart')).toBeNull()
    expect(screen.queryByText('Injured')).toBeNull()
  })

  it('14: the user\'s own kicker reads Your team', () => {
    setup({
      playersMap: { ...pm, k1: { team: 'KC', position: 'K', full_name: 'Kick Er', depth_chart_position: 'K', depth_chart_order: 1 } },
      rosterTeams: [{ teamName: 'My Squad', starters: [{ id: 'k1' }], bench: [], reserve: [], taxi: [] }],
    })
    fireEvent.click(screen.getByTestId('dc-unit-special'))
    const card = screen.getByTestId('dc-slot-K')
    expect(within(card).getByText('Your team')).toBeInTheDocument()
    expect(within(card).queryByText('yours')).toBeNull()
  })
})

describe('DepthChart — backup tiles', () => {
  const withWr2 = { ...pm, wr2: { team: 'KC', position: 'WR', full_name: 'Second Rec', depth_chart_position: 'LWR', depth_chart_order: 2 } }

  it('N1: a backup is a tile read from buildStarterFacts', () => {
    const stats = { 2025: { ...careerStats[2025], wr2: snapRow(40) } }
    setup({ playersMap: withWr2, careerStats: stats })
    const window = depthChartWindow({ careerStats: stats, currentSeasonTotals: null, liveUsable: false })
    const windowStats = depthChartWindowStats({ window, careerStats: stats, currentSeasonTotals: null, playersMap: withWr2, gameLogsByYear: null })
    const f = buildStarterFacts({ ids: ['wr2'], lines: seasonLinesFromCareer(stats[2025]), windowStats, playersMap: withWr2, playerRows: null }).get('wr2')
    const tile = screen.getByTestId('dc-backup-wr2')
    expect(tile.querySelector('img[data-testid="headshot"], [data-testid="headshot-fallback"]')).not.toBeNull()
    expect(within(tile).getByTestId('dc-rank-wr2').textContent).toBe(`${f.position}${f.posRank}`)
    expect(within(tile).getByTestId('dc-points-wr2').textContent).toBe(`${f.points.toFixed(1)} pts`)
    expect(within(tile).queryByTestId('dc-meta-wr2')).toBeNull()
  })

  it('N2: every backup reads its owner, and none before rosters load', () => {
    setup()
    expect(within(screen.getByTestId('dc-backup-qbN')).getByTestId('dc-owner-qbN').textContent).toBe('Free agent')
    expect(within(screen.getByTestId('dc-backup-qb2')).getByTestId('dc-owner-qb2').textContent).toBe('Your team')
    cleanup()
    setup({ rosterTeams: null })
    expect(screen.getByTestId('dc-backup-qb2')).toBeInTheDocument()
    expect(screen.queryByTestId('dc-owner-qb2')).toBeNull()
    expect(screen.queryByTestId('dc-owner-qbN')).toBeNull()
    expect(screen.queryByText('Free agent')).toBeNull()
  })

  it('N3: three deep with a +n more expander that resets on remount', () => {
    const deep = { team: 'KC', position: 'QB', depth_chart_position: 'QB' }
    const playersMap = { ...pm,
      qbN: { ...deep, full_name: 'Nolan Null', depth_chart_order: 3 },
      q4: { ...deep, full_name: 'Fourth Qb', depth_chart_order: 4 },
      q5: { ...deep, full_name: 'Fifth Qb', depth_chart_order: 5 },
      wrb: { team: 'KC', position: 'WR', full_name: 'Two Rec', depth_chart_position: 'LWR', depth_chart_order: 2 },
      wrc: { team: 'KC', position: 'WR', full_name: 'Three Rec', depth_chart_position: 'LWR', depth_chart_order: 3 },
    }
    setup({ playersMap })
    const backups = () => screen.getByTestId('dc-slot-QB').querySelectorAll('[data-testid^="dc-backup-"]')
    const more = () => screen.getByTestId('dc-more-QB')
    expect(backups()).toHaveLength(2)
    expect(more().textContent).toBe('+2 more')
    expect(more()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('dc-more-LWR')).toBeNull()
    fireEvent.click(more())
    expect(backups()).toHaveLength(4)
    expect(more().textContent).toBe('Show fewer')
    expect(more()).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByTestId('dc-unit-defense'))
    fireEvent.click(screen.getByTestId('dc-unit-offense'))
    expect(backups()).toHaveLength(2)
    expect(more().textContent).toBe('+2 more')
  })
})
