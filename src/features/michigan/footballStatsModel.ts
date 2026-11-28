import { officialState } from '../../../convex/hockeyResultModel'

const categories: Array<[string, string, Record<string, string>]> = [
  [
    'Passing',
    'individualPassingStats',
    {
      gamesPlayed: 'GP',
      completions: 'Cmp',
      attempts: 'Att',
      yards: 'Yds',
      touchdowns: 'TD',
      interceptions: 'INT',
    },
  ],
  [
    'Rushing',
    'individualRushingStats',
    {
      gamesPlayed: 'GP',
      attempts: 'Att',
      net: 'Net yds',
      average: 'Yds/att',
      touchdowns: 'TD',
      longest: 'Long',
    },
  ],
  [
    'Receiving',
    'individualReceivingStats',
    {
      gamesPlayed: 'GP',
      number: 'Rec',
      yards: 'Yds',
      average: 'Yds/rec',
      touchdowns: 'TD',
      longest: 'Long',
    },
  ],
  [
    'Defense',
    'individualDefensiveStats',
    {
      gamesPlayed: 'GP',
      totalTackles: 'Tackles',
      tacklesUnassisted: 'Solo',
      totalTacklesForLoss: 'TFL',
      totalSacks: 'Sacks',
      passesIntercepted: 'INT',
      passBreakups: 'PBU',
      fumblesForces: 'FF',
      fumblesRecovered: 'FR',
    },
  ],
  [
    'Field goals',
    'individualFieldGoalStats',
    {
      made: 'Made',
      attempts: 'Att',
      percentage: 'FG%',
      longestFieldGoal: 'Long',
    },
  ],
  [
    'Punting',
    'individualPuntingStats',
    {
      number: 'Punts',
      yards: 'Yds',
      average: 'Avg',
      longest: 'Long',
      inside20: 'Inside 20',
    },
  ],
  [
    'Kickoffs',
    'individualKickoffStats',
    { number: 'KO', yards: 'Yds', average: 'Avg', touchbacks: 'TB' },
  ],
  [
    'Kick returns',
    'individualKickReturnStats',
    {
      number: 'Returns',
      yards: 'Yds',
      average: 'Avg',
      longest: 'Long',
      touchdowns: 'TD',
    },
  ],
  [
    'Punt returns',
    'individualPuntReturnStats',
    {
      number: 'Returns',
      yards: 'Yds',
      average: 'Avg',
      longest: 'Long',
      touchdowns: 'TD',
    },
  ],
  [
    'Scoring',
    'individualScoringStats',
    { points: 'Pts', touchdowns: 'TD', fieldgoals: 'FG', safeties: 'Safeties' },
  ],
]

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Missing official football statistics.')
  return value as Record<string, unknown>
}

function rows(value: unknown) {
  if (!Array.isArray(value)) throw new Error('Missing official football table.')
  return value.map(record)
}

export function readFootballStats(html: string, season: number) {
  const source = record(officialState(html, 'statsSeason').statsSeason)
  const seasons = Object.values(record(source.cumulativeStats))
  if (seasons.length !== 1) throw new Error('Ambiguous football season.')
  const data = record(seasons[0])
  const games = rows(record(data.gameByGameStats).ourOffensiveStats).filter(
    (g) => g.isAFooterStat === false,
  )
  const prefix = '/sports/football/stats/' + season + '/'
  if (
    !['Michigan', 'MICH'].includes(String(data.ourTeamName)) ||
    !games.length ||
    games.some(
      (g) =>
        typeof g.boxscoreUrl !== 'string' || !g.boxscoreUrl.startsWith(prefix),
    ) ||
    new Set(games.map((g) => g.boxscoreUrl)).size !== games.length
  )
    throw new Error('Unverified football season coverage.')
  const overall = record(record(data.overallIndividualStats).individualStats)
  const tables = categories.map(([title, key, columns]) => ({
    title,
    columns: Object.values(columns),
    players: rows(overall[key])
      .filter(
        (p) =>
          p.isAFooterStat === false &&
          typeof p.playerName === 'string' &&
          p.playerName.trim() &&
          !/^team$/i.test(p.playerName.trim()),
      )
      .map((p) => {
        const [last, first] = String(p.playerName)
          .split(',')
          .map((s) => s.trim())
        return {
          name: first ? first + ' ' + last : last,
          values: Object.keys(columns).map((field) => {
            const raw = String(p[field] ?? '').trim()
            return /^-?\d*\.?\d+%?$/.test(raw) ? raw : null
          }),
        }
      }),
  }))
  return { games: games.length, tables }
}
