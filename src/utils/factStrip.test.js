import { describe, it, expect } from 'vitest'
import { trackFill, buildFactStrip, FACT_STRIP_IDS } from './factStrip'
import { METRIC_BY_ID } from './marketMetrics'

const ws = {
  position: 'WR', gp: 12, fp: 216, fpPerG: 18, leagueScored: true,
  usage: { snapPct: 0.8, tgtShare: 0.25, looksPerG: 8 },
}
const byId = items => Object.fromEntries(items.map(i => [i.id, i]))
const build = (over = {}) => byId(buildFactStrip({ position: 'WR', ws, rank: null, ...over }))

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

  it('11: with no window stats every value is —, with no rank, fill or band', () => {
    const items = buildFactStrip({ position: 'WR', ws: null, rank: { fpPerG: { rank: 1, of: 5 } } })
    expect(items).toHaveLength(5)
    for (const i of items) {
      expect([i.value, i.rank, i.fill, i.band]).toEqual(['—', null, null, null])
      expect('note' in i).toBe(false)
    }
  })

  it('RB strip ends in target share', () => {
    expect(FACT_STRIP_IDS.RB).toEqual(['fpPerG', 'fp', 'snapPct', 'carryShare', 'tgtShare'])
    const rb = {
      position: 'RB', gp: 10, fp: 150, fpPerG: 15, leagueScored: true,
      usage: { snapPct: 0.6, carryShare: 0.5, tgtShare: 0.12, looksPerG: 18 },
    }
    const fifth = buildFactStrip({ position: 'RB', ws: rb, rank: null })[4]
    expect(fifth.id).toBe('tgtShare')
    expect(fifth.value).toBe(METRIC_BY_ID.tgtShare.format(0.12))
    expect(fifth.value).not.toBe('—')
  })

  it('band follows the rank', () => {
    const bandAt = r => build({ rank: { fpPerG: { rank: r, of: 60 } } }).fpPerG.band
    expect([5, 12, 13, 24, 25, 30].map(bandAt)).toEqual(['top12', 'top12', 'top24', 'top24', 'rest', 'rest'])
    expect(build().fpPerG.band).toBeNull()
  })

  it('a position with no strip yields null', () => {
    expect(buildFactStrip({ position: 'K', ws: null, rank: null })).toBeNull()
  })
})
