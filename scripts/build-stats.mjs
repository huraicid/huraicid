// GitHub の GraphQL API から統計を取り、profile/stats.svg を作る。
// 環境変数: GH_TOKEN（必須）、STATS_USER（省略時は GITHUB_REPOSITORY_OWNER）
// 非公開リポジトリの活動も数えるときは、本人の PAT（Secrets の STATS_TOKEN）を GH_TOKEN に渡す。
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderStats } from './render-stats.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'profile', 'stats.svg')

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
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) { totalCount }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false) {
      nodes { stargazerCount }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

let after = null
let stars = 0
let user
do {
  const data = await gql(QUERY, { login, after })
  user = data.user
  if (!user) throw new Error(`ユーザー ${login} が見つかりません`)
  stars += user.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0)
  after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null
} while (after)

const c = user.contributionsCollection
const svg = renderStats({
  login,
  stars,
  commits: c.totalCommitContributions + c.restrictedContributionsCount,
  prs: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  contributedTo: user.repositoriesContributedTo.totalCount,
  reviews: c.totalPullRequestReviewContributions,
  followers: user.followers.totalCount,
})
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, svg)
console.log(`profile/stats.svg を更新しました（${login}）`)
