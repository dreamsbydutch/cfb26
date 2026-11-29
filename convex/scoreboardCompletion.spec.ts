/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api, internal } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

test('a live final immediately updates standings and survives retries and a lagging schedule import', async () => {
  const t = convexTest(schema, modules)
  const token = Date.now()
  const game = {
    season: 2026,
    seasonType: 'regular' as const,
    week: 13,
    sourceKey: 'cfbd:game:1',
    sourceGameId: 1,
    homeName: 'Michigan',
    awayName: 'Ohio State',
    homeSourceId: 130,
    awaySourceId: 194,
    homeClassification: 'fbs',
    awayClassification: 'fbs',
    homeConference: 'Big Ten',
    awayConference: 'Big Ten',
    conferenceGame: true,
    completed: false,
    neutralSite: false,
    startTime: token - 4 * 60 * 60_000,
    startTimeTbd: false,
  }
  await t.mutation(internal.games.upsertGamesBatch, {
    rows: [game],
    sourceUpdatedAt: token - 1000,
  })
  await t.run(async (ctx) => {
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
  const result = {
    id: 1,
    homeId: 130,
    awayId: 194,
    status: 'completed' as const,
    homePoints: 17,
    awayPoints: 24,
    period: 4,
    clock: null,
  }
  await t.mutation(internal.scoreboard.finish, { token, rows: [result] })
  expect(
    await t.run((ctx) => ctx.db.query('collegeGames').first()),
  ).toMatchObject({
    completed: false,
    sourceUpdatedAt: token - 1000,
  })
  expect(
    await t.run(
      async (ctx) => (await ctx.db.query('collegeGames').first())?.homePoints,
    ),
  ).toBeNull()
  const standings = () =>
    t.query(api.teamData.listStandingsBySeason, { season: 2026 })
  expect(await standings()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        sourceProgramName: 'Michigan',
        wins: 0,
        losses: 1,
        conferenceLosses: 1,
      }),
      expect.objectContaining({
        sourceProgramName: 'Ohio State',
        wins: 1,
        losses: 0,
        conferenceWins: 1,
      }),
    ]),
  )
  await t.mutation(internal.scoreboard.finish, { token, rows: [result] })
  await t.mutation(internal.games.upsertGamesBatch, {
    rows: [game],
    sourceUpdatedAt: token + 1000,
  })
  expect(
    (await standings()).find((row) => row.sourceProgramName === 'Michigan'),
  ).toMatchObject({ wins: 0, losses: 1 })
  await t.mutation(internal.games.upsertGamesBatch, {
    rows: [{ ...game, completed: true, homePoints: 27, awayPoints: 24 }],
    sourceUpdatedAt: token + 2000,
  })
  expect(
    (await standings()).find((row) => row.sourceProgramName === 'Michigan'),
  ).toMatchObject({ wins: 1, losses: 0 })
})
