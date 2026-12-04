import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

// One depth chart for both surfaces: the team page and the pop-up's Team tab must not fork.
const files = []
const walk = dir => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full)
    else if (/\.jsx$/.test(e.name) && !/\.test\.jsx$/.test(e.name)) files.push(full)
  }
}
walk('src')

// Resolved paths (no extension) of a file's relative imports.
const imports = file => [...readFileSync(file, 'utf8').matchAll(/from\s+['"](\.[^'"]+)['"]/g)]
  .map(m => path.join(path.dirname(file), m[1]).replace(/\.jsx$/, ''))

describe('the depth chart is shared, not forked', () => {
  it('22: both surfaces render teams/DepthChart; only it renders the formation and the usage split', () => {
    for (const f of ['src/components/teams/TeamDetail.jsx', 'src/components/dp/DepthSection.jsx']) {
      expect(imports(f)).toContain('src/components/teams/DepthChart')
    }
    for (const name of ['OffenceFormation', 'UsageSplit']) {
      const importers = files.filter(f => imports(f).some(i => path.basename(i) === name))
      expect(importers).toEqual(['src/components/teams/DepthChart.jsx'])
    }
    const formations = files.filter(f => readFileSync(f, 'utf8').includes('dc-formation'))
    expect(formations).toEqual(['src/components/teams/OffenceFormation.jsx'])
  })
})
