// Independent small-case reference. Locate crossings numerically and reclassify
// every intervening piece from its midpoint for each closure from scratch.
import assert from 'node:assert/strict'
import { analyze } from '../engine.mjs'

const tolerance = 1e-6
const seed = 0x6ed24cab
let state = seed
function random() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0
  return state / 2 ** 32
}

function survey(points, sites, radius) {
  let total = 0, covered = 0, shared = 0
  const gaps = []
  let inGap = false
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]
    const dx = points[i][0] - x, dy = points[i][1] - y
    const length = Math.hypot(dx, dy)
    if (!length) continue
    const cuts = [0, 1]
    const inside = (p, t) => (x - p.x + dx * t) ** 2 + (y - p.y + dy * t) ** 2 < radius ** 2
    for (const p of sites) {
      // Squared distance is convex. The constrained minimum separates
      // two monotone pieces, each having at most one change of membership.
      const t0 = ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy)
      const min = Math.max(0, Math.min(t0, 1))
      if (!inside(p, min)) continue
      for (const t of [0, 1]) {
        if (inside(p, t)) continue
        let out = t, inn = min
        for (let k = 0; k < 55; k++) {
          const mid = (inn + out) / 2
          if (inside(p, mid)) inn = mid
          else out = mid
        }
        cuts.push((inn + out) / 2)
      }
    }
    cuts.sort((a, b) => a - b)
    for (let j = 1; j < cuts.length; j++) {
      const a = cuts[j - 1], b = cuts[j]
      const width = (b - a) * length
      if (width < 1e-10) continue // coincident cuts at machine precision
      const n = sites.filter(p => inside(p, (a + b) / 2)).length
      if (n >= 2) shared += width
      if (n) covered += width
      else if (inGap) gaps.at(-1)[1] = total + b * length
      else gaps.push([total + a * length, total + b * length])
      inGap = n === 0
    }
    total += length
  }
  return { total, covered, shared, gaps }
}

function reference(points, sites, radius) {
  const base = survey(points, sites, radius)
  const outages = sites.map(p => {
    const test = survey(points, sites.filter(q => q !== p), radius)
    return { id: p.id, lost: base.covered - test.covered,
      longest: Math.max(0, ...test.gaps.map(([a, b]) => b - a)) }
  })
  return { ...base, outages }
}

function compare(actual, expected) {
  function close(a, b, metric) {
    assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tolerance, metric + ' got ' + a + ', expected ' + b)
  }
  for (const key of ['total', 'covered', 'shared']) close(actual[key], expected[key], key)
  assert.equal(actual.gaps.length, expected.gaps.length, 'number of gaps')
  expected.gaps.forEach(([a, b], i) => {
    close(actual.gaps[i][0], a, 'gap ' + i + ' start')
    close(actual.gaps[i][1], b, 'gap ' + i + ' end')
  })
  assert.equal(actual.outages.length, expected.outages.length, 'outage count')
  for (const p of expected.outages) {
    const q = actual.outages.find(site => site.id === p.id)
    assert.ok(q, 'missing outage ' + p.id)
    for (const key of ['lost', 'longest']) close(q[key], p[key], p.id + ' ' + key)
  }
}

const line = [[0, 0], [100, 0]]
// Last columns give coverage, shared length and [lost, longest] per site.
// These constants check the reference itself, including tie and seam rules.
const examples = [
  [[[0, 0], [84, 112]], [[77, 111]], 5, 0, 0, [[0, 140]]],
  [line, [], 10, 0, 0, []],
  [[[0, 0], [50, 0], [50, 0], [100, 0]], [[50, 0]], 10, 20, 0, [[20, 100]]],
  [line, [[50, 10]], 10, 0, 0, [[0, 100]]],
  [line, [[50, 6]], 10, 16, 0, [[16, 100]]],
  [line, [[0, 0], [100, 0]], 10, 20, 0, [[10, 90], [10, 90]]],
  [line, [[40, 0], [60, 0]], 10, 40, 0, [[20, 50], [20, 50]]],
  [line, [[50, 0], [50, 0]], 20, 40, 40, [[0, 30], [0, 30]]],
  [line, [[30, 0], [50, 0], [70, 0]], 30, 100, 60, [[20, 20], [0, 0], [20, 20]]],
  [[[0, 0], [100, 0], [0, 0]], [[50, 0]], 10, 40, 0, [[40, 200]]],
  [[[0, 0], [50, 0], [50, 50]], [[50, 0]], 10, 20, 0, [[20, 100]]]
]
const site = ([x, y], i) => ({ id: 'p' + i, x, y })
for (const [points, centers, radius, covered, shared, losses] of examples) {
  const sites = centers.map(site)
  const expected = reference(points, sites, radius)
  compare(expected, { ...expected, covered, shared,
    outages: losses.map(([lost, longest], i) => ({ id: sites[i].id, lost, longest })) })
  compare(analyze(points, sites, radius), expected)
}

// Negative control. A broken implementation might compute lost length
// correctly but fail to merge formerly separate gaps after an outage.
const control = [line, [[50, 0]].map(site), 10]
const broken = structuredClone(analyze(...control))
broken.outages[0].longest = 40
assert.throws(() => compare(broken, reference(...control)), /p0 longest/)

let checks = 0
const count = 600
for (let i = 0; i < count; i++) {
  const xy = () => [random() * 300 - 150, random() * 300 - 150]
  const points = Array.from({ length: 2 + Math.floor(8 * random()) }, xy)
  if (i % 4 === 0) points.push(...points.slice(0, -1).reverse())
  const sites = Array.from({ length: 1 + Math.floor(8 * random()) }, xy).map(site)
  const radius = 5 + 120 * random()
  try {
    const expected = reference(points, sites, radius)
    checks += sites.length
    compare(analyze(points, sites, radius), expected)
    const reversed = expected.gaps.slice().reverse().map(([a, b]) => [expected.total - b, expected.total - a])
    compare(analyze(points.slice().reverse(), sites.slice().reverse(), radius), { ...expected, gaps: reversed })
  } catch (err) {
    console.error(JSON.stringify({ seed, i, points, sites, radius }))
    throw err
  }
}
console.log(JSON.stringify({ seed, tolerance, analytical: examples.length, random: count,
  reversed: count, randomOutages: checks, rejectedMutants: 1 }))
