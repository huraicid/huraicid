// 取得したデータから、表示用の数字を計算する（ネットワークには出ない）。

const DAY = 24 * 60 * 60 * 1000
const toMs = (date) => Date.parse(`${date}T00:00:00Z`)

/** days: [{ date: 'YYYY-MM-DD', count }]（日付の昇順でなくてもよい） */
export const calcStreak = (days) => {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date))
  const total = sorted.reduce((sum, d) => sum + d.count, 0)
  let longest = { length: 0, start: null, end: null }
  let run = null
  for (const d of sorted) {
    const continues = run && toMs(d.date) - toMs(run.end) === DAY
    if (d.count > 0) {
      run = continues && run.length > 0 ? { length: run.length + 1, start: run.start, end: d.date } : { length: 1, start: d.date, end: d.date }
      if (run.length > longest.length) longest = { ...run }
    } else {
      run = { length: 0, start: null, end: d.date }
    }
  }
  // 現在の連続: 今日（最後の日）が 0 件でも、昨日までの連続は、途切れていないとみなす
  let current = { length: 0, start: null, end: null }
  let i = sorted.length - 1
  if (i >= 0 && sorted[i].count === 0) i -= 1
  if (i >= 0 && sorted[i].count > 0) {
    const end = sorted[i].date
    let start = end
    let length = 0
    while (i >= 0 && sorted[i].count > 0 && (length === 0 || toMs(start) - toMs(sorted[i].date) === DAY)) {
      start = sorted[i].date
      length += 1
      i -= 1
    }
    current = { length, start, end }
  }
  return { total, firstDate: sorted[0]?.date ?? null, lastDate: sorted.at(-1)?.date ?? null, current, longest }
}

/** 直近 months か月（今月を含む）の月別合計。[{ key: 'YYYY-MM', label: 'Jan', count }] */
export const monthlyTotals = (days, endDate, months = 12) => {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const [ey, em] = endDate.split('-').map(Number)
  const keys = []
  for (let k = months - 1; k >= 0; k -= 1) {
    const idx = ey * 12 + (em - 1) - k
    const y = Math.floor(idx / 12)
    const m = idx % 12
    keys.push({ key: `${y}-${String(m + 1).padStart(2, '0')}`, label: names[m], count: 0 })
  }
  const byKey = new Map(keys.map(k => [k.key, k]))
  for (const d of days) {
    const bucket = byKey.get(d.date.slice(0, 7))
    if (bucket) bucket.count += d.count
  }
  return keys
}

const SAFE_COLOR = /^#[0-9a-fA-F]{6}$/

/** 'a, B ,,c' → Set { 'a', 'b', 'c' }（空白と大文字小文字を無視する） */
export const parseList = (text) => new Set(String(text ?? '').split(',').map(v => v.trim().toLowerCase()).filter(Boolean))

/**
 * repos: GraphQL の repositories.nodes。言語ごとのバイト数を合算し、上位 limit 件と「その他」にまとめる。
 * excludeRepos: 集計から外すリポジトリ名の Set（小文字）。excludeLanguages: 外す言語名の Set（小文字）。
 */
export const topLanguages = (repos, limit = 6, { excludeRepos = new Set(), excludeLanguages = new Set() } = {}) => {
  const sizes = new Map()
  for (const repo of repos) {
    if (excludeRepos.has(String(repo.name ?? '').toLowerCase())) continue
    for (const edge of repo.languages?.edges ?? []) {
      if (excludeLanguages.has(edge.node.name.toLowerCase())) continue
      const prev = sizes.get(edge.node.name) ?? { size: 0, color: edge.node.color }
      sizes.set(edge.node.name, { size: prev.size + edge.size, color: prev.color ?? edge.node.color })
    }
  }
  const total = [...sizes.values()].reduce((sum, v) => sum + v.size, 0)
  if (total === 0) return []
  const list = [...sizes.entries()]
    .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
    .map(([name, v]) => ({ name, color: SAFE_COLOR.test(v.color ?? '') ? v.color : '#8b949e', percent: (v.size / total) * 100 }))
  const top = list.slice(0, limit)
  const rest = list.slice(limit).reduce((sum, l) => sum + l.percent, 0)
  if (rest > 0) top.push({ name: 'Other', color: '#8b949e', percent: rest })
  return top
}
