import { describe, it, expect } from 'vitest'
import { trackFill, buildFactStrip } from './factStrip'

const ws = {
  position: 'WR', gp: 12, fp: 216, fpPerG: 18, leagueScored: true,
  usage: { snapPct: 0.8, tgtShare: 0.25, looksPerG: 8 },
}
const byId = items => Object.fromEntries(items.map(i => [i.id, i]))
const build = (over = {}) => byId(buildFactStrip({ position: 'WR', ws, rank: null, fpPerGMedian: 18, ...over }))

describe('factStrip', () => {
  it('11: track fill runs from 1 at the best rank to 0 at the last', () => {
    expect(trackFill(1, 50)).toBe(1)
    expect(trackFill(50, 50)).toBe(0)
    expect(trackFill(1, 1)).toBe(1)
    expect(trackFill(13, 25)).toBe(0.5)
  })

  it('11: ticks stay inside the ranked pool', () => {
    const at = of => build({ rank: { fpPerG: { rank: 3, of } } }).fpPerG.ticks.map(t => t.k)
    expect(at(20)).toEqual([12])
    expect(at(12)).toEqual([])
    expect(at(30)).toEqual([12, 24])
  })

  it('11: with no window stats every value is —, with no rank, fill or note', () => {
    const items = buildFactStrip({ position: 'WR', ws: null, rank: { fpPerG: { rank: 1, of: 5 } }, fpPerGMedian: null })
    expect(items).toHaveLength(5)
    for (const i of items) {
      expect([i.value, i.rank, i.fill, i.note]).toEqual(['—', null, null, null])
    }
  })

  it('11: the FP/G note carries the median when there is one', () => {
    expect(build().fpPerG.note).toBe('median 18.0 · 12 games')
    expect(build({ fpPerGMedian: null }).fpPerG.note).toBe('12 games')
    expect(build({ ws: { ...ws, gp: 1 }, fpPerGMedian: null }).fpPerG.note).toBe('1 game')
  })

  it('a position with no strip yields null', () => {
    expect(buildFactStrip({ position: 'K', ws: null, rank: null, fpPerGMedian: null })).toBeNull()
  })
})
