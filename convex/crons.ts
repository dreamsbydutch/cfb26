import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

crons.cron(
  'process official Michigan basketball results after 3 AM Eastern',
  '5 * * * *',
  internal.basketballSchedules.refresh,
  {},
)
for (const sport of ['basketball', 'hockey'] as const) {
  crons.cron(
    'refresh Michigan ' + sport + ' player totals',
    '23 */4 * * *',
    internal.teamRosters.refreshSeasonStats,
    { sport },
  )
}

crons.hourly(
  'process official Michigan hockey results after 3 AM Eastern',
  { minuteUTC: 5 },
  internal.hockeyResults.refresh,
  {},
)

crons.interval(
  'refresh live FBS scoreboard during game windows',
  { minutes: 5 },
  internal.scoreboard.refresh,
  {},
)

crons.daily(
  'refresh team-level football data',
  { hourUTC: 10, minuteUTC: 17 },
  internal.teamData.syncAll,
  {},
)

crons.weekly(
  'refresh Michigan alumni NFL records',
  { dayOfWeek: 'tuesday', hourUTC: 13, minuteUTC: 17 },
  internal.teamData.syncNflverse,
  {},
)

crons.daily(
  'refresh current college football games',
  { hourUTC: 11, minuteUTC: 17 },
  internal.games.syncCurrentSeason,
)

crons.daily(
  'refresh opponent schedules and competitive game evidence',
  { hourUTC: 11, minuteUTC: 27 },
  internal.ratingEvidence.syncCurrentSeason,
)

crons.daily(
  'refresh CFB26 Power and Resume ratings',
  { hourUTC: 11, minuteUTC: 47 },
  internal.ratings.refreshCurrentPowerRatings,
)

crons.weekly(
  'publish official weekly CFB26 ratings',
  { dayOfWeek: 'monday', hourUTC: 12, minuteUTC: 17 },
  internal.ratings.publishCurrentWeeklyRatings,
)

crons.weekly(
  'refresh current hockey NPI and retain season finals',
  { dayOfWeek: 'monday', hourUTC: 13, minuteUTC: 7 },
  internal.hockeyNpi.refresh,
  {},
)

export default crons
