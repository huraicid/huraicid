// 統計カード（SVG）を描く。ネットワークには出ない（取得は build-stats.mjs）。

export const THEME = { bg: '#1a1b27', border: '#e4e2e2', title: '#70a5fd', text: '#38bdae', icon: '#bf91f3' }

export const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const fmt = (n) => new Intl.NumberFormat('en-US').format(n)

// ランクの計算は、github-readme-stats（MIT）の方式にならった自前の実装。
// 各指標を、中央値を基準に 0〜1 の値にして、重みをつけて平均し、上位何 % かを求める。
const exponentialCdf = (x) => 1 - 2 ** -x
const logNormalCdf = (x) => x / (1 + x)
const LEVELS = ['S', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C']
const THRESHOLDS = [1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100]

/** @returns {{ level: string, percentile: number }} percentile は小さいほど上位（0〜100） */
export const calculateRank = ({ commits, prs, issues, reviews, stars, followers }) => {
  const weights = { commits: 2, prs: 3, issues: 1, reviews: 1, stars: 4, followers: 1 }
  const total = Object.values(weights).reduce((a, b) => a + b, 0)
  const score = (
    weights.commits * exponentialCdf(commits / 250)
    + weights.prs * exponentialCdf(prs / 50)
    + weights.issues * exponentialCdf(issues / 25)
    + weights.reviews * exponentialCdf(reviews / 2)
    + weights.stars * logNormalCdf(stars / 50)
    + weights.followers * logNormalCdf(followers / 10)
  ) / total
  const percentile = (1 - score) * 100
  const level = LEVELS[THRESHOLDS.findIndex(t => percentile <= t)] ?? 'C'
  return { level, percentile }
}

/** @param {{ login: string, stars: number, commits: number, prs: number, issues: number, contributedTo: number, reviews: number, followers: number }} s */
export const renderStats = (s) => {
  const rows = [
    ['Total Stars Earned', s.stars],
    ['Total Commits (last year)', s.commits],
    ['Total PRs', s.prs],
    ['Total Issues', s.issues],
    ['Contributed to (last year)', s.contributedTo],
  ]
  const height = 70 + rows.length * 25
  const rank = calculateRank(s)
  const R = 40
  const C = 2 * Math.PI * R
  const progress = Math.max(0, Math.min(100, 100 - rank.percentile))
  const cx = 375
  const cy = Math.round(height / 2) + 8
  const lines = rows.map(([label, value], i) => {
    const y = 75 + i * 25
    return `    <text x="25" y="${y}" class="label">${esc(label)}:</text>\n    <text x="260" y="${y}" class="value" text-anchor="end">${esc(fmt(value))}</text>`
  }).join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="450" height="${height}" viewBox="0 0 450 ${height}" role="img" aria-labelledby="t">
  <title id="t">${esc(s.login)}'s GitHub Stats</title>
  <style>
    text { font-family: 'Segoe UI', Ubuntu, 'Hiragino Sans', sans-serif; }
    .head { font-size: 18px; font-weight: 600; fill: ${THEME.title}; }
    .label { font-size: 14px; fill: ${THEME.text}; }
    .rank { font-size: 30px; font-weight: 800; fill: ${THEME.title}; }
    .value { font-size: 14px; font-weight: 700; fill: ${THEME.text}; }
  </style>
  <rect x="0.5" y="0.5" width="449" height="${height - 1}" rx="4.5" fill="${THEME.bg}" stroke="${THEME.border}" stroke-opacity="0.2"/>
  <text x="25" y="35" class="head">${esc(s.login)}'s GitHub Stats</text>
  <g>
${lines}
  </g>
  <g aria-label="Rank ${esc(rank.level)}">
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${THEME.icon}" stroke-opacity="0.2" stroke-width="6"/>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${THEME.title}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - progress / 100)).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>
    <text x="${cx}" y="${cy + 10}" class="rank" text-anchor="middle">${esc(rank.level)}</text>
  </g>
</svg>
`
}
