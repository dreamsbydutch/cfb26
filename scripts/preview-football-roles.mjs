import { readFile } from 'node:fs/promises'
import { ConvexHttpClient } from 'convex/browser'
import { makeFunctionReference } from 'convex/server'
import { createServer } from 'vite'
import { suggestFootballRoles } from './suggest-football-roles.mjs'

const [deployment, seasonText, gameText, evidenceFile] = process.argv.slice(2)
const season = Number(seasonText)
const games = Number(gameText)
if (
  !deployment ||
  !Number.isInteger(season) ||
  !Number.isInteger(games) ||
  games < 1
)
  throw new Error(
    'Provide the deployment URL, season, team games and optional chart evidence JSON.',
  )
const evidence = evidenceFile
  ? JSON.parse(await readFile(evidenceFile, 'utf8'))
  : {}
const client = new ConvexHttpClient(deployment)
const [dashboard, response] = await Promise.all([
  client.query(makeFunctionReference('rosters:getSeasonDashboard'), { season }),
  fetch('https://mgoblue.com/sports/football/stats/' + season, {
    signal: AbortSignal.timeout(15000),
  }),
])
if (!dashboard || !response.ok)
  throw new Error('Could not load roster and official season statistics.')
const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
})
let stats
try {
  const { readFootballStats } = await server.ssrLoadModule(
    '/src/features/michigan/footballStatsModel.ts',
  )
  stats = readFootballStats(await response.text(), season)
} finally {
  await server.close()
}
if (stats.games !== games)
  throw new Error('Official season stats and requested cutoff differ.')
const position = { RB: 'HB', OT: 'T', OG: 'G', OC: 'C', DE: 'ED', DT: 'DI' }
const chart = []
for (const { player, season: annual } of dashboard.entries) {
  if (!player) continue
  for (const phase of ['offense', 'defense']) {
    const sample = annual.participationTotals?.[phase]
    if (sample?.throughTeamGames !== games) continue
    const extra = evidence[player._id]?.[phase] ?? {}
    chart.push({
      playerId: player._id,
      name: extra.name ?? player.displayName,
      position:
        extra.position ??
        position[annual.listedPosition] ??
        annual.listedPosition,
      grade: extra.grade,
      snaps: sample.snaps,
      throughTeamGames: games,
    })
  }
}
if (!chart.length) throw new Error('No charted participation at this cutoff.')
console.log(
  JSON.stringify(
    suggestFootballRoles(dashboard, chart, { ...stats, season }),
    null,
    2,
  ),
)
