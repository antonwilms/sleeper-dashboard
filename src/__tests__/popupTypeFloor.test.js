// Pop-up type floor (popup-fixes-a): no reader-facing literal size under 12px in the pop-up tree.
// Smaller sizes exist only as dp/typeScale.js's micro constants.
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const COMPONENTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'components')

const FILES = [
  ...[
    'AvailabilityRoleSection', 'DefinitionPopover', 'DegradedBlock', 'DistributionSection',
    'EnvironmentSection', 'FactStrip', 'GameLogSection', 'OverviewEnvironment', 'OverviewPerformance',
    'OverviewUsage', 'PlayerDetailModal', 'PlayerDetailTabs', 'UsageEfficiencySection',
  ].map(n => `dp/${n}.jsx`),
  'teams/DepthChart.jsx',
  'teams/OffenceFormation.jsx',
  'teams/UsageSplit.jsx',
]

const SMALL_CLASS = /text-\[(?:9|9\.5|10|10\.5|11|11\.5)px\]/
const SVG_SIZE = /fontSize=(?:"|\{)\s*([0-9.]+)/g
const MICRO_DEFINITION = /\bMICRO_LABEL\s*=\s*(['"`])(?=[^'"`]*text-\[11px\])(?=[^'"`]*uppercase)[^'"`]*\1/

describe('pop-up type floor', () => {
  it.each(FILES)('%s has no sub-12px class and no SVG text under 13', file => {
    const source = readFileSync(path.join(COMPONENTS, file), 'utf8')
    expect(source.match(SMALL_CLASS)?.[0] ?? null).toBeNull()
    expect([...source.matchAll(SVG_SIZE)].map(m => Number(m[1])).filter(n => n < 13)).toEqual([])
  })

  it('only dp/typeScale.js defines MICRO_LABEL', () => {
    const defining = readdirSync(COMPONENTS, { recursive: true })
      .map(String)
      .filter(f => /\.(js|jsx)$/.test(f) && !/\.test\./.test(f))
      .filter(f => MICRO_DEFINITION.test(readFileSync(path.join(COMPONENTS, f), 'utf8')))
    expect(defining.map(f => f.split(path.sep).join('/'))).toEqual(['dp/typeScale.js'])
  })
})
