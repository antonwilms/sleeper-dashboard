// Shared helper for the PlayerCell and This Week text-contrast tests (cells.test.jsx, LineupTable.test.jsx).
// Not a test file (no `*.test.*` name), so vitest does not collect it. Imports the contrast maths from
// percentileColour.js; copies no definition. The file name is historical: PlayerCell's watermark sits in a
// reserved gutter (cells.test.jsx `WG1` guards it), so no text renders over the logo and text is checked
// against the plain grounds.
import { readFileSync } from 'node:fs'
import { hexToRgb, relativeLuminance, contrastRatio } from '../utils/percentileColour'

export const GROUNDS = ['dp-card', 'dp-card-quiet', 'dp-row-self']

export function cssToken(name, cssText = readFileSync('src/index.css', 'utf8')) {
  const m = cssText.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`))
  if (!m) throw new Error(`token --color-${name} not found`)
  return m[1]
}

// The `text-dp-*` colour class on an element (size classes like text-[11px] never match).
export function textToken(el) {
  const m = el.className.match(/\btext-(dp-[a-z0-9-]+)\b/)
  if (!m) throw new Error(`no text-dp-* class on "${el.className}"`)
  return m[1]
}

// Minimum contrast ratio of the element's text colour over the three grounds.
export function minGroundContrast(el, cssText = readFileSync('src/index.css', 'utf8')) {
  const text = relativeLuminance(hexToRgb(cssToken(textToken(el), cssText)))
  return Math.min(...GROUNDS.map(g => contrastRatio(text, relativeLuminance(hexToRgb(cssToken(g, cssText))))))
}
