import { describe, it, expect } from 'vitest'
import { TIER_BANDS, TIER_BAR, TIER_TEXT, TIER_FILL, TIER_INK, CHART_TOTAL_BAR } from './tierScale'
import { cssToken, GROUNDS } from '../../__tests__/watermarkContrast'
import { hexToRgb, relativeLuminance, contrastRatio } from '../../utils/percentileColour'

const lum = token => relativeLuminance(hexToRgb(cssToken(token)))

// `fg` at alpha `a` over `bg`, channel-wise; colours are { r, g, b } as hexToRgb returns them.
const composite = (fg, bg, a) => Object.fromEntries(Object.keys(bg).map(k => [k, fg[k] * a + bg[k] * (1 - a)]))
const rgb = token => hexToRgb(cssToken(token))
const fillParts = cls => {
  const m = cls.match(/^fill-(dp-[a-z0-9-]+)\/(\d+)$/)
  expect(m, cls).not.toBeNull()
  return { token: m[1], alpha: Number(m[2]) / 100 }
}
const bandGround = band => {
  const { token, alpha } = fillParts(TIER_FILL[band])
  return composite(rgb(token), rgb('dp-card'), alpha)
}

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

  it('T-F4: chart band fills follow the bars and stay behind the line', () => {
    for (const band of TIER_BANDS) {
      const m = TIER_FILL[band].match(/^fill-(dp-scale-(\d))\/(\d+)$/)
      expect(m, `${band} fill ${TIER_FILL[band]}`).not.toBeNull()
      expect(TIER_BAR[band], band).toBe(`bg-${m[1]}`)
      const ground = relativeLuminance(bandGround(band))
      expect(contrastRatio(ground, lum('dp-card')), `${band} on card`).toBeGreaterThanOrEqual(1.1)
      expect(contrastRatio(lum('dp-text'), ground), `line on ${band}`).toBeGreaterThanOrEqual(4.5)
      const ink = TIER_INK[band].replace(/^fill-/, '')
      expect(contrastRatio(lum(ink), ground), `label on ${band}`).toBeGreaterThanOrEqual(4.5)
    }
    const [a, b, c] = TIER_BANDS.map(band => relativeLuminance(bandGround(band)))
    expect(a).toBeGreaterThan(b)
    expect(b).toBeGreaterThan(c)
  })

  it("T-F5: TIER_INK is TIER_TEXT's colour in SVG form", () => {
    for (const band of TIER_BANDS) {
      expect(TIER_INK[band].replace(/^fill-/, ''), band).toBe(TIER_TEXT[band].replace(/^text-/, ''))
    }
  })

  it('T-F6: the total bar is faint but visible and keeps the line in front', () => {
    const { token, alpha } = fillParts(CHART_TOTAL_BAR)
    const grounds = { card: rgb('dp-card'), ...Object.fromEntries(TIER_BANDS.map(b => [b, bandGround(b)])) }
    for (const [name, ground] of Object.entries(grounds)) {
      const bar = composite(rgb(token), ground, alpha)
      expect(contrastRatio(relativeLuminance(bar), relativeLuminance(ground)), `bar on ${name}`).toBeGreaterThanOrEqual(1.2)
    }
    const overTop = composite(rgb(token), grounds.top12, alpha)
    expect(contrastRatio(lum('dp-text'), relativeLuminance(overTop))).toBeGreaterThanOrEqual(4.5)
  })
})
