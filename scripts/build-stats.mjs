// GitHub の GraphQL API から統計を取り、profile/stats.svg を作る。
// 環境変数: GH_TOKEN（必須）、STATS_USER（省略時は GITHUB_REPOSITORY_OWNER）
// 非公開リポジトリの活動も数えるときは、本人の PAT（Secrets の STATS_TOKEN）を GH_TOKEN に渡す。
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { calcStreak, monthlyTotals, parseList, topLanguages } from './metrics.mjs'
import { renderActivity, renderLanguages, renderStreak } from './render-cards.mjs'
import { renderStats } from './render-stats.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'profile')

const token = process.env.GH_TOKEN
const login = process.env.STATS_USER || process.env.GITHUB_REPOSITORY_OWNER
if (!token) throw new Error('GH_TOKEN がありません')
if (!login) throw new Error('STATS_USER か GITHUB_REPOSITORY_OWNER が必要です')

const gql = async (query, variables) => {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-stats' },
    body: JSON.stringify({ query, variables }),
  })
  if (!res.ok) throw new Error(`GitHub API が ${res.status} を返しました`)
  const json = await res.json()
  if (json.errors?.length) throw new Error(`GraphQL エラー: ${json.errors.map(e => e.message).join('; ')}`)
  return json.data
}

const QUERY = `
query($login: String!, $after: String) {
  user(login: $login) {
    contributionsCollection { totalCommitContributions restrictedContributionsCount totalPullRequestReviewContributions }
    createdAt
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) { totalCount }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false) {
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

let after = null
let stars = 0
const repos = []
let user
do {
  const data = await gql(QUERY, { login, after })
  user = data.user
  if (!user) throw new Error(`ユーザー ${login} が見つかりません`)
  repos.push(...user.repositories.nodes)
  stars += user.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0)
  after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null
} while (after)

const c = user.contributionsCollection

// 日ごとのコントリビューション（アカウント作成の年から今日まで。API は 1 回に 1 年まで）
const CALENDAR = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`
const now = new Date()
const days = new Map()
for (let year = new Date(user.createdAt).getUTCFullYear(); year <= now.getUTCFullYear(); year += 1) {
  const to = year === now.getUTCFullYear() ? now.toISOString() : `${year}-12-31T23:59:59Z`
  const data = await gql(CALENDAR, { login, from: `${year}-01-01T00:00:00Z`, to })
  for (const week of data.user.contributionsCollection.contributionCalendar.weeks) {
    for (const day of week.contributionDays) days.set(day.date, day.contributionCount)
  }
}
const dayList = [...days.entries()].map(([date, count]) => ({ date, count }))
const streak = calcStreak(dayList)

mkdirSync(OUT_DIR, { recursive: true })
const write = (name, svg) => writeFileSync(join(OUT_DIR, name), svg)
write('stats.svg', renderStats({
  login,
  stars,
  commits: c.totalCommitContributions + c.restrictedContributionsCount,
  prs: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  contributedTo: user.repositoriesContributedTo.totalCount,
  reviews: c.totalPullRequestReviewContributions,
  followers: user.followers.totalCount,
}))
// 言語の集計から外すリポジトリ・言語（リポジトリの変数 STATS_EXCLUDE_REPOS / STATS_EXCLUDE_LANGUAGES。カンマ区切り）
const languageOptions = {
  excludeRepos: parseList(process.env.STATS_EXCLUDE_REPOS),
  excludeLanguages: parseList(process.env.STATS_EXCLUDE_LANGUAGES),
}
write('languages.svg', renderLanguages(topLanguages(repos, 6, languageOptions)))
write('streak.svg', renderStreak(streak))
write('activity.svg', renderActivity(monthlyTotals(dayList, streak.lastDate ?? now.toISOString().slice(0, 10))))
console.log(`profile/*.svg を更新しました（${login}）`)
