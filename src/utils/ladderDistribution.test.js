import { describe, it, expect } from 'vitest'
import { ladderDomain, dotX, layoutDots, densityPath } from './ladderDistribution'

// F12 — one ladder row, twelve teams, mine = rosterId 3 (also used by LeagueLadders.test.jsx).
const F12 = [
  [1, 41.2, 39.0], [2, 41.0, 42.6], [3, 40.8, 40.1], [4, 37.5, 38.0], [5, 36.0, 35.5], [6, 35.2, 34.9],
  [7, 34.0, 30.0], [8, 33.1, 33.0], [9, 31.0, 31.5], [10, 29.4, 28.2], [11, 27.0, 25.4], [12, null, 30.6],
]
const sorted = col => F12
  .map(r => ({ rosterId: r[0], teamName: `T${r[0]}`, value: r[col] }))
  .sort((a, b) => (a.value === null ? 1 : b.value === null ? -1 : b.value - a.value))
const lastAll = sorted(1)
const projAll = sorted(2)

describe('ladderDistribution', () => {
  it('LD1 shared domain is whole-PPG over both columns', () => {
    expect(ladderDomain(lastAll, projAll)).toEqual({ lo: 25, hi: 43 })
    expect(ladderDomain(lastAll)).toEqual({ lo: 27, hi: 42 })
  })

  it('LD2 dot x is by value', () => {
    const d = { lo: 25, hi: 43 }
    expect(dotX(40.8, d)).toBeCloseTo(15.8 / 18, 6)
    expect(dotX(null, d)).toBeNull()
    expect(dotX(30, null)).toBeNull()
  })

  it('LD3 equal values widen the domain', () => {
    expect(ladderDomain([{ value: 30 }, { value: 30 }])).toEqual({ lo: 29, hi: 31 })
    expect(ladderDomain([{ value: null }], [{ value: null }])).toBeNull()
    expect(ladderDomain(undefined, [])).toBeNull()
  })

  it('LD4 lanes separate close dots without moving them', () => {
    const domain = { lo: 30, hi: 41 }
    const entries = [40.0, 40.1, 40.1, 30.0, null].map((value, i) => ({ rosterId: i + 1, teamName: `T${i + 1}`, value }))
    const dots = layoutDots(entries, domain)
    expect(dots.length).toBe(4)
    const twins = dots.filter(d => d.value === 40.1)
    expect(twins[0].x).toBe(twins[1].x)
    expect(twins[0].lane).not.toBe(twins[1].lane)
    for (const d of dots) expect(d.x).toBe(dotX(d.value, domain))
    expect(dots.find(d => d.value === 30.0).lane).toBe(0)
    expect(dots.some(d => d.rosterId === 5)).toBe(false)
  })

  it('LD5 density is finite on zero spread', () => {
    const cases = [
      [Array(12).fill(30), { lo: 29, hi: 31 }],
      [[30, 30, 31], { lo: 30, hi: 31 }],
      [[35], { lo: 34, hi: 36 }],
      [lastAll.map(e => e.value).filter(v => v !== null), { lo: 25, hi: 43 }],
    ]
    for (const [values, domain] of cases) {
      const path = densityPath(values, domain)
      expect(typeof path).toBe('string')
      expect(path.startsWith('M0.00,24.00')).toBe(true)
      expect(path.endsWith('L100.00,24.00 Z')).toBe(true)
      expect(path).not.toContain('NaN')
      expect(path).not.toContain('Infinity')
      expect(path.split(' ').filter(s => s.startsWith('L')).length).toBe(49)
    }
    expect(densityPath([], { lo: 25, hi: 43 })).toBeNull()
    expect(densityPath([30], null)).toBeNull()
  })
})
