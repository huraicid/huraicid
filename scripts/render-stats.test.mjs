import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderStats } from './render-stats.mjs'

const base = { login: 'octo', stars: 1234, commits: 56, prs: 7, issues: 8, contributedTo: 9 }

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
