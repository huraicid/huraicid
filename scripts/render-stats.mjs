// 統計カード（SVG）を描く。ネットワークには出ない（取得は build-stats.mjs）。

const THEME = { bg: '#1a1b27', border: '#e4e2e2', title: '#70a5fd', text: '#38bdae', icon: '#bf91f3' }

const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const fmt = (n) => new Intl.NumberFormat('en-US').format(n)

/** @param {{ login: string, stars: number, commits: number, prs: number, issues: number, contributedTo: number }} s */
export const renderStats = (s) => {
  const rows = [
    ['Total Stars Earned', s.stars],
    ['Total Commits (last year)', s.commits],
    ['Total PRs', s.prs],
    ['Total Issues', s.issues],
    ['Contributed to (last year)', s.contributedTo],
  ]
  const height = 70 + rows.length * 25
  const lines = rows.map(([label, value], i) => {
    const y = 75 + i * 25
    return `    <text x="25" y="${y}" class="label">${esc(label)}:</text>\n    <text x="290" y="${y}" class="value" text-anchor="end">${esc(fmt(value))}</text>`
  }).join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="${height}" viewBox="0 0 320 ${height}" role="img" aria-labelledby="t">
  <title id="t">${esc(s.login)}'s GitHub Stats</title>
  <style>
    text { font-family: 'Segoe UI', Ubuntu, 'Hiragino Sans', sans-serif; }
    .head { font-size: 18px; font-weight: 600; fill: ${THEME.title}; }
    .label { font-size: 14px; fill: ${THEME.text}; }
    .value { font-size: 14px; font-weight: 700; fill: ${THEME.text}; }
  </style>
  <rect x="0.5" y="0.5" width="319" height="${height - 1}" rx="4.5" fill="${THEME.bg}" stroke="${THEME.border}" stroke-opacity="0.2"/>
  <text x="25" y="35" class="head">${esc(s.login)}'s GitHub Stats</text>
  <g>
${lines}
  </g>
</svg>
`
}
