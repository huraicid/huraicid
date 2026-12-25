import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculateRank, renderStats } from './render-stats.mjs'

const base = { login: 'octo', stars: 1234, commits: 56, prs: 7, issues: 8, contributedTo: 9, reviews: 3, followers: 4 }

test('数字を桁区切りで描く', () => {
  const svg = renderStats(base)
  assert.match(svg, />1,234</)
  assert.match(svg, /octo&#39;s GitHub Stats|octo's GitHub Stats/)
})

test('名前に含まれる記号をエスケープする', () => {
  const svg = renderStats({ ...base, login: '<b>&"x' })
  assert.ok(!svg.includes('<b>'))
  assert.match(svg, /&lt;b&gt;&amp;&quot;x/)
})

test('XML として整っている（svg が閉じている）', () => {
  const svg = renderStats(base)
  assert.ok(svg.startsWith('<svg') && svg.trimEnd().endsWith('</svg>'))
})

test('ランク: 実績がなければ C、非常に多ければ S', () => {
  assert.equal(calculateRank({ commits: 0, prs: 0, issues: 0, reviews: 0, stars: 0, followers: 0 }).level, 'C')
  assert.equal(calculateRank({ commits: 5000, prs: 1000, issues: 500, reviews: 200, stars: 5000, followers: 1000 }).level, 'S')
})

test('ランク: 実績が増えると、順位は下がらない', () => {
  const a = calculateRank({ commits: 100, prs: 10, issues: 5, reviews: 1, stars: 3, followers: 2 })
  const b = calculateRank({ commits: 300, prs: 30, issues: 15, reviews: 3, stars: 9, followers: 6 })
  assert.ok(b.percentile < a.percentile)
})

test('SVG にランクの文字が入る', () => {
  assert.match(renderStats(base), /class="rank"[^>]*>(S|A\+|A|A-|B\+|B|B-|C\+|C)</)
})
