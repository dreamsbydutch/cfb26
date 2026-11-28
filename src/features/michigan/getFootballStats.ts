import { createServerFn } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'
import { readFootballStats } from './footballStatsModel'

export const getFootballStats = createServerFn({ method: 'GET' })
  .validator((season: number) => {
    if (
      !Number.isInteger(season) ||
      season < 2005 ||
      season > new Date().getUTCFullYear()
    )
      throw new Error('Invalid football season.')
    return season
  })
  .handler(async ({ data: season }) => {
    const response = await fetch(
      'https://mgoblue.com/sports/football/stats/' + season,
      {
        signal: AbortSignal.timeout(20000),
      },
    )
    if (!response.ok)
      throw new Error('Michigan Athletics statistics are unavailable.')
    const stats = readFootballStats(await response.text(), season)
    setResponseHeader('Cache-Control', 'public, max-age=60, s-maxage=900')
    return stats
  })
