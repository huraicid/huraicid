import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calcStreak, monthlyTotals, parseList, topLanguages } from './metrics.mjs'
import { renderActivity, renderLanguages, renderStreak } from './render-cards.mjs'

const d = (date, count) => ({ date, count })

test('連続日数: 現在と最長を数える', () => {
  const s = calcStreak([d('2026-01-01', 1), d('2026-01-02', 2), d('2026-01-03', 0), d('2026-01-04', 1), d('2026-01-05', 1), d('2026-01-06', 1)])
  assert.equal(s.total, 6)
  assert.deepEqual(s.longest, { length: 3, start: '2026-01-04', end: '2026-01-06' })
  assert.deepEqual(s.current, { length: 3, start: '2026-01-04', end: '2026-01-06' })
})

test('連続日数: 今日が 0 件でも、昨日までの連続は途切れていない', () => {
  const s = calcStreak([d('2026-01-01', 1), d('2026-01-02', 1), d('2026-01-03', 0)])
  assert.deepEqual(s.current, { length: 2, start: '2026-01-01', end: '2026-01-02' })
})

test('連続日数: 昨日も 0 件なら、現在の連続は 0', () => {
  const s = calcStreak([d('2026-01-01', 1), d('2026-01-02', 0), d('2026-01-03', 0)])
  assert.equal(s.current.length, 0)
  assert.equal(s.longest.length, 1)
})

test('連続日数: 空でも壊れない', () => {
  const s = calcStreak([])
  assert.equal(s.total, 0)
  assert.equal(s.current.length, 0)
})

test('連続日数: 日付が飛んでいたら、連続とみなさない', () => {
  const s = calcStreak([d('2026-01-01', 1), d('2026-01-03', 1)])
  assert.equal(s.longest.length, 1)
})

test('月別: 年をまたいで 12 か月分を並べる', () => {
  const m = monthlyTotals([d('2025-12-31', 2), d('2026-01-01', 3), d('2026-01-15', 4), d('2024-01-01', 99)], '2026-01-20')
  assert.equal(m.length, 12)
  assert.deepEqual([m[0].key, m[11].key], ['2025-02', '2026-01'])
  assert.equal(m[11].count, 7)
  assert.equal(m[10].count, 2)
  assert.ok(m.every(x => x.count < 99))
})

test('言語: 合算して割合を出し、上位以外は Other にまとめる', () => {
  const repos = [
    { languages: { edges: [{ size: 600, node: { name: 'Java', color: '#b07219' } }, { size: 100, node: { name: 'CSS', color: null } }] } },
    { languages: { edges: [{ size: 300, node: { name: 'Java', color: '#b07219' } }] } },
    { languages: null },
  ]
  const l = topLanguages(repos, 1)
  assert.equal(l[0].name, 'Java')
  assert.ok(Math.abs(l[0].percent - 90) < 1e-9)
  assert.equal(l[1].name, 'Other')
  assert.equal(topLanguages([]).length, 0)
})

test('言語: 不正な色は使わない（SVG への注入を防ぐ）', () => {
  const l = topLanguages([{ languages: { edges: [{ size: 1, node: { name: 'X', color: '"/><script>' } }] } }])
  assert.equal(l[0].color, '#8b949e')
})

test('カードが SVG として出力される', () => {
  const langs = renderLanguages([{ name: 'A<b>', color: '#112233', percent: 100 }])
  assert.ok(langs.includes('A&lt;b&gt;') && langs.trimEnd().endsWith('</svg>'))
  assert.match(renderLanguages([]), /No language data/)
  const streak = renderStreak(calcStreak([d('2026-01-01', 1)]))
  assert.match(streak, /Jan 1, 2026/)
  const act = renderActivity(monthlyTotals([d('2026-01-01', 5)], '2026-01-31'))
  assert.equal((act.match(/<rect /g) ?? []).length, 13)
})

test('言語: 指定したリポジトリを集計から外す（大文字小文字は無視）', () => {
  const repos = [
    { name: 'Unity-Game', languages: { edges: [{ size: 9000, node: { name: 'C#', color: '#178600' } }] } },
    { name: 'tools', languages: { edges: [{ size: 1000, node: { name: 'Java', color: '#b07219' } }] } },
  ]
  const l = topLanguages(repos, 6, { excludeRepos: parseList(' unity-game ,') })
  assert.deepEqual(l.map(x => x.name), ['Java'])
  assert.equal(l[0].percent, 100)
})

test('言語: 指定した言語を集計から外す', () => {
  const repos = [{ name: 'a', languages: { edges: [{ size: 900, node: { name: 'HLSL', color: null } }, { size: 100, node: { name: 'Vue', color: '#41b883' } }] } }]
  const l = topLanguages(repos, 6, { excludeLanguages: parseList('hlsl') })
  assert.deepEqual(l.map(x => x.name), ['Vue'])
})

test('言語: 全部外すと空になる', () => {
  const repos = [{ name: 'a', languages: { edges: [{ size: 1, node: { name: 'C#', color: null } }] } }]
  assert.deepEqual(topLanguages(repos, 6, { excludeRepos: parseList('a') }), [])
})

test('リストの解析: 未設定でも空の集合', () => {
  assert.equal(parseList(undefined).size, 0)
  assert.equal(parseList('').size, 0)
})
