// 言語・連続日数・月別の推移のカード（SVG）を描く。ネットワークには出ない。
import { THEME, esc, fmt } from './render-stats.mjs'

const W = 450
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const frame = (id, title, height, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-labelledby="${id}">
  <title id="${id}">${esc(title)}</title>
  <style>
    text { font-family: 'Segoe UI', Ubuntu, 'Hiragino Sans', sans-serif; }
    .head { font-size: 18px; font-weight: 600; fill: ${THEME.title}; }
    .label { font-size: 13px; fill: ${THEME.text}; }
    .value { font-size: 13px; font-weight: 700; fill: ${THEME.text}; }
    .big { font-size: 28px; font-weight: 800; fill: ${THEME.title}; }
    .sub { font-size: 12px; fill: ${THEME.text}; opacity: 0.75; }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${height - 1}" rx="4.5" fill="${THEME.bg}" stroke="${THEME.border}" stroke-opacity="0.2"/>
  <text x="25" y="35" class="head">${esc(title)}</text>
${body}
</svg>
`

const fmtDate = (date) => {
  const [y, m, d] = date.split('-').map(Number)
  return `${MONTHS[m - 1]} ${d}, ${y}`
}
/** 期間を、上下 2 行に分けて返す（幅に収めるため） */
const range = (start, end) => {
  if (!start) return ['-']
  return start === end ? [fmtDate(start)] : [fmtDate(start), `- ${fmtDate(end)}`]
}

/** langs: [{ name, color, percent }] */
export const renderLanguages = (langs) => {
  const rows = Math.max(1, Math.ceil(langs.length / 2))
  const height = 85 + rows * 24
  let x = 25
  const bar = langs.map((l) => {
    const w = (l.percent / 100) * 400
    const seg = `    <rect x="${x.toFixed(2)}" y="52" width="${w.toFixed(2)}" height="8" fill="${l.color}"/>`
    x += w
    return seg
  }).join('\n')
  const legend = langs.map((l, i) => {
    const cx = 25 + (i % 2) * 200
    const cy = 90 + Math.floor(i / 2) * 24
    return `    <circle cx="${cx + 5}" cy="${cy - 4}" r="5" fill="${l.color}"/>\n    <text x="${cx + 18}" y="${cy}" class="label">${esc(l.name)} <tspan class="value">${l.percent.toFixed(1)}%</tspan></text>`
  }).join('\n')
  const body = langs.length === 0
    ? '  <text x="25" y="75" class="label">No language data.</text>'
    : `  <clipPath id="bar"><rect x="25" y="52" width="400" height="8" rx="4"/></clipPath>
  <g clip-path="url(#bar)">
${bar}
  </g>
  <g>
${legend}
  </g>`
  return frame('lang-title', 'Most Used Languages', height, body)
}

/** streak: calcStreak の結果 */
export const renderStreak = (streak) => {
  const col = (cx, value, label, sub, accent) => `    <text x="${cx}" y="88" class="${accent ? 'big' : 'value'}" text-anchor="middle"${accent ? '' : ' style="font-size:28px"'}>${esc(fmt(value))}</text>
    <text x="${cx}" y="112" class="label" text-anchor="middle">${esc(label)}</text>
${sub.map((line, i) => `    <text x="${cx}" y="${132 + i * 16}" class="sub" text-anchor="middle">${esc(line)}</text>`).join('\n')}`
  const body = [
    col(80, streak.total, 'Total Contributions', range(streak.firstDate, streak.lastDate), false),
    col(225, streak.current.length, 'Current Streak', range(streak.current.start, streak.current.end), true),
    col(370, streak.longest.length, 'Longest Streak', range(streak.longest.start, streak.longest.end), false),
  ].join('\n')
  return frame('streak-title', 'Contribution Streak', 170, `  <g>\n${body}\n  </g>`)
}

/** months: [{ label, count }] */
export const renderActivity = (months) => {
  const height = 200
  const max = Math.max(1, ...months.map(m => m.count))
  const barW = 22
  const gap = (400 - months.length * barW) / Math.max(1, months.length - 1)
  const base = 165
  const maxH = 90
  const bars = months.map((m, i) => {
    const x = 25 + i * (barW + gap)
    const h = m.count === 0 ? 2 : Math.max(2, (m.count / max) * maxH)
    return `    <rect x="${x.toFixed(2)}" y="${(base - h).toFixed(2)}" width="${barW}" height="${h.toFixed(2)}" rx="2" fill="${THEME.title}" fill-opacity="${m.count === 0 ? 0.25 : 1}"/>
    <text x="${(x + barW / 2).toFixed(2)}" y="${(base - h - 5).toFixed(2)}" class="sub" text-anchor="middle">${esc(fmt(m.count))}</text>
    <text x="${(x + barW / 2).toFixed(2)}" y="183" class="sub" text-anchor="middle">${esc(m.label)}</text>`
  }).join('\n')
  return frame('activity-title', 'Contributions per Month', height, `  <g>\n${bars}\n  </g>`)
}
