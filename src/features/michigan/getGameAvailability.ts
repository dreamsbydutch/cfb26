import { createServerFn } from '@tanstack/react-start'
import { gameAvailability } from './footballAvailabilityModel'

export const getGameAvailability = createServerFn({ method: 'GET' }).handler(
  async () => {
    const response = await fetch(
      'https://app.hdintelligence.com/api/get-publish-public',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sport: 'Football',
          organization: 'B10',
          conference: 'B10',
        }),
        signal: AbortSignal.timeout(10000),
      },
    )
    if (!response.ok)
      throw new Error('Big Ten availability report is unavailable.')
    return gameAvailability(
      await response.json(),
      new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }),
    )
  },
)
