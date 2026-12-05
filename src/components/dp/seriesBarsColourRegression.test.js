import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'

// dp-v2 Slice 6b — SeriesBars gained an additive `colour="neutral"` option (task file §3.1/§7).
// TrendCell does NOT import SeriesBars (grep-verified against live source at plan time), so a
// guard naming it would guard nothing.
//
// EnvironmentSection.jsx was a caller until team-tab polish slice C replaced its bars with stat
// tiles; the first test guards that they stay gone. Teams.jsx MUST pass `colour="neutral"` on its
// distribution strip (6a's own flagged follow-up).

describe('SeriesBars colour prop — the real callers', () => {
  it('dp/EnvironmentSection.jsx no longer renders SeriesBars', () => {
    const src = readFileSync('src/components/dp/EnvironmentSection.jsx', 'utf8')
    expect(src).not.toMatch(/SeriesBars/)
  })

  it('teams/Teams.jsx passes colour="neutral" on its distribution strip', () => {
    const src = readFileSync('src/components/teams/Teams.jsx', 'utf8')
    expect(src).toMatch(/<SeriesBars[^>]*colour="neutral"/)
  })

  it('dp/TrendCell.jsx does not import SeriesBars — not a caller, guarding it would guard nothing', () => {
    const src = readFileSync('src/components/dp/TrendCell.jsx', 'utf8')
    expect(src).not.toMatch(/from\s+['"]\.\/SeriesBars['"]/)
  })
})
