/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { afterEach, expect, test, vi } from 'vitest'
import schema from './schema'
import { api, internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'

const modules = import.meta.glob('./**/*.ts')
afterEach(() => vi.useRealTimers())

test('2026 standings use completed games when the separate snapshot is empty', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-04T12:00:00Z'))
  const t = convexTest(schema, modules)
  const ids = await t.run(async (ctx) => {
    const michigan = await ctx.db.insert('programs', {
      key: 'michigan',
      name: 'Michigan',
      classification: 'fbs',
    })
    const indiana = await ctx.db.insert('programs', {
      key: 'indiana',
      name: 'Indiana',
      classification: 'fbs',
    })
    const fcs = await ctx.db.insert('programs', {
      key: 'fcs',
      name: 'FCS opponent',
      classification: 'fcs',
    })
    const base = {
      season: 2026,
      seasonType: 'regular' as const,
      homeProgramId: michigan,
      homeSourceId: 1,
      homeSourceName: 'Michigan',
      homeClassification: 'fbs',
      homeConference: 'Big Ten',
      awayProgramId: indiana,
      awaySourceId: 2,
      awaySourceName: 'Indiana',
      awayClassification: 'fbs',
      awayConference: 'Big Ten',
      conferenceGame: true,
      completed: true,
      neutralSite: false,
      sourceUpdatedAt: Date.now(),
      startTimeTbd: false,
      matchupKey: 'indiana:michigan',
    }
    await ctx.db.insert('collegeGames', {
      ...base,
      sourceKey: 'one',
      sourceGameId: 1,
      startTime: Date.parse('2026-10-24'),
      week: 9,
      homePoints: 24,
      awayPoints: 10,
    })
    await ctx.db.insert('collegeGames', {
      ...base,
      sourceKey: 'two',
      sourceGameId: 2,
      startTime: Date.parse('2026-10-31'),
      week: 10,
      awayProgramId: fcs,
      awaySourceName: 'FCS opponent',
      awayClassification: 'fcs',
      awayConference: 'FCS',
      conferenceGame: false,
      homePoints: 0,
      awayPoints: 7,
    })
    await ctx.db.insert('collegeGames', {
      ...base,
      sourceKey: 'live',
      sourceGameId: 3,
      startTime: Date.parse('2026-11-03'),
      week: 10,
      completed: false,
      homePoints: 3,
      awayPoints: 0,
    })
    await ctx.db.insert('collegeGames', {
      ...base,
      sourceKey: 'future',
      sourceGameId: 4,
      startTime: Date.parse('2026-11-14'),
      week: 12,
      homePoints: 0,
      awayPoints: 10,
    })
    await ctx.db.insert('collegeGames', {
      ...base,
      sourceKey: 'missing-score',
      sourceGameId: 5,
      startTime: Date.parse('2026-10-01'),
      week: 5,
    })
    return { michigan, indiana, fcs }
  })
  const rows = await t.query(api.teamData.listStandingsBySeason, {
    season: 2026,
  })
  expect(rows.find((row) => row.programId === ids.michigan)).toMatchObject({
    wins: 1,
    losses: 1,
    conferenceWins: 1,
    conferenceLosses: 0,
    conference: 'Big Ten',
    recordSource: 'completed_games',
    throughWeek: 10,
  })
  expect(rows.find((row) => row.programId === ids.indiana)).toMatchObject({
    wins: 0,
    losses: 1,
  })
  expect(rows.some((row) => row.programId === ids.fcs)).toBe(false)
  expect(
    await t.query(api.teamData.listStandingsBySeason, { season: 2025 }),
  ).toEqual([])
})

test('retains archived standings, conference records, and AP rank without game evidence', async () => {
  const t = convexTest(schema, modules)
  const unit = {
    firstDownsByPass: 0,
    firstDownsByPenalty: 0,
    firstDownsByRush: 0,
    firstDownsTotal: 0,
    interceptions: 0,
    passAttempts: 0,
    passCompletionPercentage: 0,
    passCompletions: 0,
    passingTouchdowns: 0,
    passingYards: 0,
    penalties: 0,
    penaltyYards: 0,
    plays: 0,
    points: 0,
    rushAttempts: 0,
    rushingTouchdowns: 0,
    rushingYards: 0,
    rushingYardsPerAttempt: 0,
    totalYards: 0,
    turnovers: 0,
    turnoversByFumble: 0,
    yardsPerPlay: 0,
  }
  await t.run(async (ctx) => {
    const programId = await ctx.db.insert('programs', {
      key: 'historical',
      name: 'Historical team',
      classification: 'fcs',
    })
    await ctx.db.insert('teamSeasonStandings', {
      programId,
      season: 2025,
      sourceKey: 'historical:2025',
      sourceId: 'historical',
      sourceProgramName: 'Historical team',
      sourceUpdatedAt: 1,
      conference: 'Saved conference',
      wins: 8,
      losses: 4,
      games: 12,
      winPercentage: 2 / 3,
      conferenceWins: 5,
      conferenceLosses: 3,
      conferenceWinPercentage: 5 / 8,
      apCurrentRank: 18,
      offense: unit,
      defense: unit,
      conferenceChampion: false,
      fourTeamPlayoff: false,
      twelveTeamPlayoff: false,
      nationalChampion: false,
      simpleRatingSystem: 0,
      strengthOfSchedule: 0,
    })
  })
  expect(
    await t.query(api.teamData.listStandingsBySeason, { season: 2025 }),
  ).toMatchObject([
    {
      sourceProgramName: 'Historical team',
      wins: 8,
      losses: 4,
      conferenceWins: 5,
      conferenceLosses: 3,
      apCurrentRank: 18,
      conference: 'Saved conference',
      recordSource: 'snapshot',
      throughWeek: null,
    },
  ])
})

test.each([
  [1, false],
  [11, false],
  [1, true],
  [11, true],
] as const)(
  'live final with %i prior games, snapshot already includes final %s',
  async (snapshotGames, snapshotAlreadyIncludesFinal) => {
    const t = convexTest(schema, modules)
    const unit = Object.fromEntries(
      [
        'firstDownsByPass',
        'firstDownsByPenalty',
        'firstDownsByRush',
        'firstDownsTotal',
        'interceptions',
        'passAttempts',
        'passCompletionPercentage',
        'passCompletions',
        'passingTouchdowns',
        'passingYards',
        'penalties',
        'penaltyYards',
        'plays',
        'points',
        'rushAttempts',
        'rushingTouchdowns',
        'rushingYards',
        'rushingYardsPerAttempt',
        'totalYards',
        'turnovers',
        'turnoversByFumble',
        'yardsPerPlay',
      ].map((key) => [key, 0]),
    ) as Doc<'teamSeasonStandings'>['offense']

    const token = 100_001
    const finalId = snapshotGames + 1
    await t.run(async (ctx) => {
      const home = await ctx.db.insert('programs', {
        key: 'home',
        name: 'Home',
        classification: 'fbs',
      })
      const away = await ctx.db.insert('programs', {
        key: 'away',
        name: 'Away',
        classification: 'fbs',
      })
      await ctx.db.insert('teamSeasonStandings', {
        programId: home,
        season: 2026,
        sourceKey: 'home:2026',
        sourceId: 'home',
        sourceProgramName: 'Home',
        sourceUpdatedAt: 100_000,
        conference: 'Big Ten',
        wins: snapshotGames,
        losses: snapshotAlreadyIncludesFinal ? 1 : 0,
        games: snapshotGames + (snapshotAlreadyIncludesFinal ? 1 : 0),
        winPercentage: 1,
        conferenceWins: snapshotGames,
        conferenceLosses: snapshotAlreadyIncludesFinal ? 1 : 0,
        conferenceWinPercentage: 1,
        apCurrentRank: 18,
        offense: unit,
        defense: unit,
        conferenceChampion: false,
        fourTeamPlayoff: false,
        twelveTeamPlayoff: false,
        nationalChampion: false,
        simpleRatingSystem: 0,
        strengthOfSchedule: 0,
      })
      for (let i = 1; i <= finalId; i++) {
        const resolved = i > 1 && i < finalId
        await ctx.db.insert('collegeGames', {
          sourceKey: 'cfbd:game:' + i,
          sourceGameId: i,
          season: 2026,
          seasonType: 'regular',
          homeProgramId: home,
          awayProgramId: away,
          homeSourceId: 1,
          awaySourceId: 2,
          homeSourceName: 'Home',
          awaySourceName: 'Away',
          homeClassification: 'fbs',
          awayClassification: 'fbs',
          homeConference: 'Big Ten',
          awayConference: 'Big Ten',
          conferenceGame: true,
          completed: resolved,
          neutralSite: false,
          startTimeTbd: false,
          startTime: i * 1000,
          sourceUpdatedAt: 100_000,
          matchupKey: 'home:away',
          week: i,
          ...(resolved ? { homePoints: 24, awayPoints: 14 } : {}),
        })
      }
      await ctx.db.insert('scoreboardSyncState', {
        key: 'fbs',
        month: '2026-11',
        day: '2026-11-28',
        monthRequests: 1,
        dayRequests: 1,
        nextPollAt: token,
        lastAttemptAt: token,
        consecutiveFailures: 0,
      })
    })
    const final = {
      id: finalId,
      homeId: 1,
      awayId: 2,
      status: 'completed' as const,
      homePoints: 7,
      awayPoints: 14,
      period: 4,
      clock: null,
    }
    await t.mutation(internal.scoreboard.finish, { token, rows: [final] })
    const read = async () =>
      (
        await t.query(api.teamData.listStandingsBySeason, { season: 2026 })
      ).find((row) => row.sourceProgramName === 'Home')
    // A missing earlier result keeps the verified snapshot intact, even at equal game counts.
    expect(await read()).toMatchObject({
      wins: snapshotGames,
      losses: snapshotAlreadyIncludesFinal ? 1 : 0,
      recordSource: 'snapshot',
    })
    // The season backfill fills the earlier result before the archive becomes authoritative.
    await t.run(async (ctx) => {
      const missing = await ctx.db
        .query('collegeGames')
        .withIndex('by_sourceKey', (q) => q.eq('sourceKey', 'cfbd:game:1'))
        .unique()
      await ctx.db.patch('collegeGames', missing!._id, {
        completed: true,
        homePoints: 24,
        awayPoints: 14,
      })
    })
    expect(await read()).toMatchObject({
      wins: snapshotGames,
      losses: 1,
      conferenceWins: snapshotGames,
      conferenceLosses: 1,
      apCurrentRank: 18,
      recordSource: 'completed_games',
    })
    // A newer snapshot can still contain the pregame record.
    await t.run(async (ctx) => {
      const snapshot = await ctx.db.query('teamSeasonStandings').first()
      await ctx.db.patch('teamSeasonStandings', snapshot!._id, {
        sourceUpdatedAt: token + 1,
        wins: snapshotGames,
        losses: 0,
        games: snapshotGames,
        conferenceWins: snapshotGames,
        conferenceLosses: 0,
      })
      const state = await ctx.db.query('scoreboardSyncState').first()
      await ctx.db.patch('scoreboardSyncState', state!._id, {
        lastAttemptAt: token + 2,
      })
    })
    await t.mutation(internal.scoreboard.finish, {
      token: token + 2,
      rows: [final],
    })
    expect(await read()).toMatchObject({
      wins: snapshotGames,
      losses: 1,
      conferenceLosses: 1,
    })
    // The daily snapshot then catches up with the same final, without adding it again.
    await t.run(async (ctx) => {
      const snapshot = await ctx.db.query('teamSeasonStandings').first()
      await ctx.db.patch('teamSeasonStandings', snapshot!._id, {
        sourceUpdatedAt: token + 3,
        losses: 1,
        games: snapshotGames + 1,
        conferenceLosses: 1,
      })
    })
    expect(await read()).toMatchObject({
      wins: snapshotGames,
      losses: 1,
      conferenceLosses: 1,
    })

    // Official corrections override an earlier snapshot once schedule coverage is complete.
    await t.run(async (ctx) => {
      const game = await ctx.db
        .query('collegeGames')
        .withIndex('by_sourceKey', (q) =>
          q.eq('sourceKey', 'cfbd:game:' + finalId),
        )
        .unique()
      await ctx.db.patch('collegeGames', game!._id, {
        completed: true,
        homePoints: 21,
        awayPoints: 14,
        sourceUpdatedAt: token + 4,
      })
    })
    expect(await read()).toMatchObject({
      wins: snapshotGames + 1,
      losses: 0,
      conferenceWins: snapshotGames + 1,
      conferenceLosses: 0,
    })
  },
)
