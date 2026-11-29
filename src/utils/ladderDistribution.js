// View-only geometry for `portfolio/LeagueLadders.jsx`'s distribution strips. Positions are by value,
// never by rank; `null` values are skipped, never `0`. Leaf module, imports nothing.
//
// Inputs are entry arrays shaped like `buildPositionLadders`' `*All` ({ rosterId, teamName, value },
// value finite or null). An undefined/null list is treated as [].
//
// Domain rule: over every finite `value` in all given lists, `lo = Math.floor(min)`,
// `hi = Math.ceil(max)` — whole PPG, so the axis end labels are integers. If `lo === hi` (every value
// the same whole number), widen to `lo − 1`, `hi + 1`. No finite value anywhere → `null`.

export function ladderDomain(...entryLists) {
  const values = entryLists.flatMap(list => (list ?? []).map(e => e.value)).filter(Number.isFinite)
  if (values.length === 0) return null
  let lo = Math.floor(Math.min(...values))
  let hi = Math.ceil(Math.max(...values))
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  return { lo, hi }
}

// Position in [0, 1]; a higher value sits further right.
export function dotX(value, domain) {
  if (!Number.isFinite(value) || domain == null) return null
  return (value - domain.lo) / (domain.hi - domain.lo)
}

// One dot per finite entry, x ascending (ties by rosterId). Lanes stack close dots vertically and
// never change `x`. `minSep` is a fraction of the strip width.
export function layoutDots(entries, domain, { minSep = 0.05, maxLanes = 3 } = {}) {
  if (domain == null) return []
  const dots = (entries ?? [])
    .filter(e => Number.isFinite(e.value))
    .map(({ rosterId, teamName, value }) => ({ rosterId, teamName, value, x: dotX(value, domain) }))
    .sort((a, b) => (a.x !== b.x ? a.x - b.x : a.rosterId < b.rosterId ? -1 : a.rosterId > b.rosterId ? 1 : 0))
  const lastX = []
  return dots.map(d => {
    let lane = -1
    for (let l = 0; l < maxLanes; l++) {
      if (lastX[l] === undefined || d.x - lastX[l] >= minSep) {
        lane = l
        break
      }
    }
    if (lane === -1) {
      // Every lane is crowded: take the one whose last dot is furthest left (lowest index on a tie).
      lane = 0
      for (let l = 1; l < maxLanes; l++) if (lastX[l] < lastX[lane]) lane = l
    }
    lastX[lane] = d.x
    return { ...d, lane }
  })
}

// Gaussian kernel density over the finite numbers in `values`, as a closed area path in a
// 0..100 × 0..height box (y down, baseline at `height`). Shape only — each strip is normalised to its
// own peak.
export function densityPath(values, domain, { samples = 48, height = 24 } = {}) {
  const finite = (values ?? []).filter(Number.isFinite)
  if (finite.length === 0 || domain == null) return null
  const { lo, hi } = domain
  const n = finite.length
  const mean = finite.reduce((s, v) => s + v, 0) / n
  const sd = Math.sqrt(finite.reduce((s, v) => s + (v - mean) ** 2, 0) / n)
  // The floor keeps a zero-spread input (all equal, single value) finite.
  const h = Math.max(1.06 * sd * n ** (-1 / 5), 0.06 * (hi - lo))
  const density = Array.from({ length: samples }, (_, i) => {
    const t = lo + (i * (hi - lo)) / (samples - 1)
    return finite.reduce((s, v) => s + Math.exp(-0.5 * ((t - v) / h) ** 2), 0)
  })
  const max = Math.max(...density)
  const points = density.map((d, i) => {
    const x = (100 * i) / (samples - 1)
    const y = height - (d / max) * height * 0.9
    return `L${x.toFixed(2)},${y.toFixed(2)}`
  })
  const base = height.toFixed(2)
  return `M0.00,${base} ${points.join(' ')} L100.00,${base} Z`
}
