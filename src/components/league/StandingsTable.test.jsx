// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import { StandingsTable } from './StandingsTable'

afterEach(cleanup)

const standing = (rank, teamName, managerName) => ({
  rosterId: rank, rank, teamName, managerName, wins: 5, losses: 3, ties: 0, pointsFor: 800 + rank, pointsAgainst: 700,
})
// Passed out of rank order so the default `#` ordering is observable; Beta has no manager name.
const standings = [standing(2, 'Beta', ''), standing(1, 'Alpha', 'Zed'), standing(3, 'Gamma', 'Amy')]

function setup() {
  const { container } = render(<StandingsTable standings={standings} />)
  const teams = () => [...container.querySelectorAll('tbody tr')].map(tr => tr.querySelectorAll('td')[1].textContent)
  const click = label => fireEvent.click([...container.querySelectorAll('thead th')].find(th => th.textContent.replace(/ [↕↑↓]$/, '') === label))
  return { teams, click }
}

describe('StandingsTable sorting', () => {
  it('opens ordered by rank ascending', () => {
    expect(setup().teams()).toEqual(['Alpha', 'Beta', 'Gamma'])
  })

  it('T10-b Manager ascending (its default) puts the blank manager last', () => {
    const { teams, click } = setup()
    click('Manager')
    expect(teams()).toEqual(['Gamma', 'Alpha', 'Beta'])
  })

  it('T10-a Manager descending keeps the blank manager last', () => {
    const { teams, click } = setup()
    click('Manager')
    click('Manager')
    expect(teams()).toEqual(['Alpha', 'Gamma', 'Beta'])
  })

  it('T10-c clicking # restores rank order', () => {
    const { teams, click } = setup()
    click('Manager')
    click('#')
    expect(teams()).toEqual(['Alpha', 'Beta', 'Gamma'])
  })
})
