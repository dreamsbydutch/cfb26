import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../../convex/_generated/api'
import type { TeamSport } from '../../../convex/teamRosterFields'
import type { ScheduleState } from './teamSeasonModel'

export function useTeamSchedule(
  sport: TeamSport,
  season: number,
): ScheduleState {
  const schedule = useQuery(
    convexQuery(api.teamRosters.publicSchedule, { sport, season }),
  )
  const npi = useQuery(
    convexQuery(
      api.hockeyNpi.forSchedule,
      sport === 'hockey' && season >= 2025 ? { season } : 'skip',
    ),
  )
  return {
    ...schedule,
    npi: sport === 'hockey' && season >= 2025 ? npi : undefined,
  }
}
