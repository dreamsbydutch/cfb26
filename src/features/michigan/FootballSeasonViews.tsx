import { useEffect, useState } from 'react'
import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../../convex/_generated/api'
import { getFootballStats } from './getFootballStats'
import { EmptyState, ErrorState, LoadingState } from '~/components/AppShell'
import { gameStatus } from '~/features/landscape/gameTimeSlots'

const tableStyle =
  'w-full border-collapse text-left text-sm tabular-nums [&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:py-2 [&_td]:px-3 [&_td]:py-2 [&_tr]:border-b [&_tr]:border-slate-200'
const headingStyle = 'mb-2 text-lg font-bold text-[#00274c]'

export function FootballPlayerStats({ season }: { season: number }) {
  const [category, setCategory] = useState('Passing')
  const stats = useQuery({
    queryKey: ['michigan-football-player-stats', season],
    queryFn: () => getFootballStats({ data: season }),
    staleTime: 15 * 60_000,
    refetchInterval: 15 * 60_000,
  })
  if (stats.isPending)
    return <LoadingState label="Loading football player statistics" />
  if (!stats.data)
    return (
      <ErrorState>
        Michigan Athletics player statistics are unavailable for {season}.
      </ErrorState>
    )
  const table = stats.data.tables.find((t) => t.title === category)!
  return (
    <section aria-label="Football player statistics" className="py-3">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className={headingStyle}>{season} player stats</h2>
        <label className="text-sm font-semibold">
          Category{' '}
          <select
            className="ml-1 rounded border p-2"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {stats.data.tables.map((t) => (
              <option key={t.title}>{t.title}</option>
            ))}
          </select>
        </label>
        <a
          className="text-xs underline"
          href={'https://mgoblue.com/sports/football/stats/' + season}
        >
          Michigan Athletics · {stats.data.games} games
        </a>
      </div>
      {stats.isRefetchError && (
        <p role="status">
          Refresh unavailable. Showing the last loaded totals.
        </p>
      )}
      {table.players.length ? (
        <div className="overflow-x-auto">
          <table
            className={tableStyle}
            aria-label={category + ' season totals'}
          >
            <thead>
              <tr>
                <th scope="col">Player</th>
                {table.columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.players.map((p, i) => (
                <tr key={p.name + i}>
                  <th scope="row">{p.name}</th>
                  {p.values.map((v, j) => (
                    <td key={table.columns[j]}>{v ?? '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState>
          No {category.toLowerCase()} stats have been published for this season.
        </EmptyState>
      )}
    </section>
  )
}

export function FootballSchedule({ season }: { season: number }) {
  const schedule = useQuery(
    convexQuery(api.games.listProgramGames, {
      programKey: 'michigan',
      fromSeason: season,
      toSeason: season,
      limit: 32,
    }),
  )
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  if (schedule.isPending)
    return <LoadingState label="Loading football schedule" />
  if (schedule.isError)
    return (
      <ErrorState>
        The Michigan football schedule is temporarily unavailable.
      </ErrorState>
    )
  if (!schedule.data?.games.length)
    return (
      <EmptyState>No football games are available for {season}.</EmptyState>
    )
  const { games, program } = schedule.data
  const rows = [...games].reverse().map((game) => {
    const home = game.homeProgramId === program._id
    const status = gameStatus(game, now)
    const live =
      !game.completed && game.liveScore?.status !== 'scheduled'
        ? game.liveScore
        : undefined
    const homePoints = live ? live.homePoints : game.homePoints
    const awayPoints = live ? live.awayPoints : game.awayPoints
    const us = home ? homePoints : awayPoints
    const them = home ? awayPoints : homePoints
    const scored =
      (status === 'Final' || status === 'Live' || status === 'Score delayed') &&
      us != null &&
      them != null
    const decision =
      scored && status === 'Final'
        ? us > them
          ? 'W'
          : us < them
            ? 'L'
            : 'T'
        : ''
    return {
      game,
      home,
      status,
      decision,
      score: scored ? us + '–' + them : null,
    }
  })
  const record = ['W', 'L', 'T'].map(
    (d) => rows.filter((r) => r.decision === d).length,
  )
  return (
    <section className="py-3">
      <h2 className={headingStyle}>
        {season} schedule &amp; results ·{' '}
        {record.slice(0, record[2] ? 3 : 2).join('–')}
      </h2>
      <div className="overflow-x-auto">
        <table aria-label="Michigan football schedule" className={tableStyle}>
          <thead>
            <tr>
              {[
                'Date (ET)',
                'Opponent',
                'Site',
                'Result / status',
                'Venue',
              ].map((c) => (
                <th scope="col" key={c}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ game, home, status, decision, score }) => (
              <tr key={game._id}>
                <td className="whitespace-nowrap">
                  {new Date(game.startTime).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    timeZone: 'America/Detroit',
                  })}
                </td>
                <th scope="row">
                  {home ? game.awaySourceName : game.homeSourceName}
                </th>
                <td>{game.neutralSite ? 'Neutral' : home ? 'Home' : 'Away'}</td>
                <td>
                  {decision ||
                    (status === 'Upcoming'
                      ? game.startTimeTbd
                        ? 'Time TBD'
                        : new Date(game.startTime).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone: 'America/Detroit',
                          }) + ' ET'
                      : status)}{' '}
                  {score}
                </td>
                <td>{game.venue ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
