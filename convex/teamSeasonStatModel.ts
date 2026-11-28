import { officialState } from './hockeyResultModel'
import { hockeyPlayerKey } from './hockeyDraftModel'
import type { parseOfficialSchedule } from './hockeyResultModel'
import type { TeamSport, TeamValues } from './teamRosterFields'

export const officialSport = {
  hockey: 'mens-ice-hockey',
  basketball: 'mens-basketball',
}

export function statPlayerKey(name: string) {
  return hockeyPlayerKey(name.replace(/[\u00f8\u00d8]/g, 'o'))
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Missing official season statistics.')
  return value as Record<string, unknown>
}

function rows(value: unknown) {
  if (!Array.isArray(value)) throw new Error('Missing official stat rows.')
  return value.map(record)
}

function count(value: unknown): number {
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value)))
    throw new Error('Invalid official statistic.')
  return Number(value)
}

function shootingPct(
  p: Record<string, unknown>,
  attempts: string,
  percentage: string,
) {
  if (!count(p[attempts])) return null
  const raw = p[percentage]
  if (!/^(?:0?\.\d+|0|1(?:\.0+)?)$/.test(String(raw)))
    throw new Error('Invalid shooting percentage.')
  return Math.round(Number(raw) * 1000) / 10
}

export function parseSeasonStats(
  html: string,
  sport: TeamSport,
  season: number,
  schedule: ReturnType<typeof parseOfficialSchedule>,
) {
  const state = record(officialState(html, 'statsSeason').statsSeason)
  const seasons = Object.values(record(state.cumulativeStats))
  if (seasons.length !== 1) throw new Error('Ambiguous official season.')
  const data = record(seasons[0])
  const games = rows(record(data.gameByGameStats).ourGameByGameStats).filter(
    (row) => row.isAFooterStat === false,
  )
  const prefix = '/sports/' + officialSport[sport] + '/stats/' + season + '/'
  if (
    data.ourTeamName !== 'Michigan' ||
    !games.length ||
    games.length > 80 ||
    games.some(
      (g) =>
        typeof g.boxscoreUrl !== 'string' || !g.boxscoreUrl.startsWith(prefix),
    ) ||
    new Set(games.map((g) => g.boxscoreUrl)).size !== games.length
  )
    throw new Error('Unverified official team or season coverage.')
  const finals = new Set(
    schedule
      .filter((g) => !g.exhibition && g.status === 'final')
      .map((g) => g.sourceGameId),
  )
  const ids = new Set(
    games.map((g) => String(g.boxscoreUrl).match(/\/boxscore\/(\d+)\/?$/)?.[1]),
  )
  if (
    ids.size !== games.length ||
    ids.size !== finals.size ||
    [...ids].some((id) => !id || !finals.has(id))
  )
    throw new Error(
      'Player totals do not cover exactly the counted schedule finals.',
    )
  const stats = rows(record(data.overallIndividualStats).individualStats)
  const total = stats.find(
    (p) => p.isAFooterStat === true && p.playerName === 'Total',
  )
  if (count(total?.gamesPlayed) !== games.length)
    throw new Error('Incomplete official season totals.')
  const players = stats
    .filter((p) => p.isAFooterStat === false && p.nameFromStats !== 'TEAM')
    .map((p) => {
      const name = String(p.nameFromStats).split(',')
      if (name.length !== 2 || name.some((part) => !part.trim()))
        throw new Error('Missing official player name.')
      const key = statPlayerKey(name[1] + ' ' + name[0])
      const values: TeamValues = {
        games: count(p.gamesPlayed),
        starts: count(p.gamesStarted),
      }
      if (
        Number(values.games) > games.length ||
        Number(values.starts) > Number(values.games)
      )
        throw new Error('Invalid player appearances.')
      if (sport === 'basketball') {
        for (const k of [
          'points',
          'rebounds',
          'assists',
          'steals',
          'blocks',
          'turnovers',
        ])
          values[k] = count(p[k])
        values.minutes = count(p.minutesPlayed)
        values.fgPct = shootingPct(
          p,
          'fieldGoalsAttempted',
          'fieldGoalsPercentage',
        )
        values.threePct = shootingPct(
          p,
          'threePointFieldGoalsAttempted',
          'threePointFieldGoalsPercentage',
        )
        values.ftPct = shootingPct(
          p,
          'freeThrowsAttempted',
          'freeThrowsPercentage',
        )
      } else {
        const shots = record(p.shotStats)
        for (const k of ['goals', 'assists', 'shots'])
          values[k] = count(shots[k])
        values.pim = count(record(p.penaltyStats).minutes)
        if (p.goalieStats) {
          const g = record(p.goalieStats)
          values.goalieMinutes = count(g.seconds) / 60
          values.saves = count(g.saves)
          values.goalsAgainst = count(g.goalsAllowed)
          values.wins = count(g.win)
          values.shutouts = count(g.shutouts)
        }
      }
      return { key, values }
    })
  if (
    !players.length ||
    players.length > 100 ||
    new Set(players.map((p) => p.key)).size !== players.length
  )
    throw new Error('Invalid official player list.')
  return { games: games.length, players }
}
