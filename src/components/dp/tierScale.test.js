import { describe, it, expect } from 'vitest'
import { TIER_BANDS, TIER_BAR, TIER_TEXT } from './tierScale'
import { cssToken, GROUNDS } from '../../__tests__/watermarkContrast'
import { hexToRgb, relativeLuminance, contrastRatio } from '../../utils/percentileColour'

const lum = token => relativeLuminance(hexToRgb(cssToken(token)))

describe('tierScale', () => {
  it('T-F1: tiers are ordered steps of the percentile scale', () => {
    const idx = b => {
      const m = TIER_BAR[b].match(/^bg-dp-scale-(\d)$/)
      expect(m, `${b} bar ${TIER_BAR[b]}`).not.toBeNull()
      return Number(m[1])
    }
    const [a, b, c] = TIER_BANDS.map(idx)
    expect(a).toBeGreaterThan(b)
    expect(b).toBeGreaterThan(c)
    expect(TIER_TEXT.top12).toBe(`text-dp-scale-${a}`)
    expect(TIER_TEXT.top24).toBe(`text-dp-scale-${b}`)
  })

  it('T-F2: every tier bar clears 3:1 on the track', () => {
    for (const band of TIER_BANDS) {
      const token = TIER_BAR[band].replace(/^bg-/, '')
      expect(contrastRatio(lum(token), lum('dp-border-row')), band).toBeGreaterThanOrEqual(3)
    }
  })

  it('T-F3: rank text clears 4.5:1 on every card ground', () => {
    for (const band of TIER_BANDS) {
      const token = TIER_TEXT[band].replace(/^text-/, '')
      for (const g of GROUNDS) {
        expect(contrastRatio(lum(token), lum(g)), `${band} on ${g}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
