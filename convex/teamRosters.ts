import { v } from 'convex/values'
import { api, internal } from './_generated/api'
import { teamGame, teamScheduleUrl } from './teamScheduleFields'
import { easternRunAt, parseOfficialSchedule } from './hockeyResultModel'
import {
  officialSport,
  parseSeasonStats,
  statPlayerKey,
} from './teamSeasonStatModel'
import {
  internalAction,
  internalMutation,
  mutation,
  query,
} from './_generated/server'
import schema from './schema'
import { requireOwnerSession } from './rosterAdmin'
import { teamSport, teamValues, validateTeamValues } from './teamRosterFields'
import { hockeySeasonStats } from './hockeySeasonStats'
import type { Doc } from './_generated/dataModel'

function validateSeason(season: number) {
  if (!Number.isInteger(season) || season < 1900 || season > 2200)
    throw new Error('Enter a valid season start year.')
}

export const list = query({
  args: {
    sport: teamSport,
    season: v.number(),
    liveStats: v.optional(v.boolean()),
  },
  returns: v.object({
    revision: v.number(),
    entries: v.array(schema.doc('teamRosterEntries')),
  }),
  handler: async (ctx, { sport, season, liveStats }) => {
    validateSeason(season)
    const state = await ctx.db
      .query('teamRosterRevisions')
      .withIndex('by_sport_and_season', (q) =>
        q.eq('sport', sport).eq('season', season),
      )
      .unique()
    const entries = await ctx.db
      .query('teamRosterEntries')
      .withIndex('by_sport_and_season', (q) =>
        q.eq('sport', sport).eq('season', season),
      )
      .take(101)
    if (!liveStats) return { revision: state?.revision ?? 0, entries }
    const snapshot = await ctx.db
      .query('teamSeasonStatSnapshots')
      .withIndex('by_sport_and_season', (q) =>
        q.eq('sport', sport).eq('season', season),
      )
      .unique()
    const players = new Map(snapshot?.players.map((p) => [p.key, p.values]))
    const updated = entries.map((entry) => {
      const stats = players.get(statPlayerKey(String(entry.values.name)))
      if (stats) return { ...entry, values: { ...entry.values, ...stats } }
      if (sport === 'basketball' && snapshot?.schedule) {
        const values = { ...entry.values }
        for (const field of [
          'games',
          'starts',
          'points',
          'rebounds',
          'assists',
          'steals',
          'blocks',
          'turnovers',
          'minutes',
          'fgPct',
          'threePct',
          'ftPct',
        ])
          values[field] = null
        return { ...entry, values }
      }
      return entry
    })
    return {
      revision: state?.revision ?? 0,
      entries:
        sport === 'hockey'
          ? await hockeySeasonStats(ctx, season, updated, snapshot?.games)
          : updated,
    }
  },
})

export const save = mutation({
  args: {
    sessionToken: v.string(),
    sport: teamSport,
    season: v.number(),
    expectedRevision: v.number(),
    rows: v.array(
      v.object({
        id: v.optional(v.id('teamRosterEntries')),
        values: teamValues,
      }),
    ),
  },
  returns: v.object({ revision: v.number(), saved: v.number() }),
  handler: async (ctx, args) => {
    const session = await requireOwnerSession(ctx, args.sessionToken)
    validateSeason(args.season)
    if (!args.rows.length || args.rows.length > 100)
      throw new Error('Save between 1 and 100 rows.')
    const state = await ctx.db
      .query('teamRosterRevisions')
      .withIndex('by_sport_and_season', (q) =>
        q.eq('sport', args.sport).eq('season', args.season),
      )
      .unique()
    if ((state?.revision ?? 0) !== args.expectedRevision)
      throw new Error(
        'This roster changed in another session. Discard your draft to load the latest roster before editing again.',
      )
    const entries = await ctx.db
      .query('teamRosterEntries')
      .withIndex('by_sport_and_season', (q) =>
        q.eq('sport', args.sport).eq('season', args.season),
      )
      .take(101)
    if (entries.length + args.rows.filter((row) => !row.id).length > 100)
      throw new Error('This season supports up to 100 roster entries.')
    const seen = new Set<string>()
    for (const row of args.rows) {
      const values = validateTeamValues(args.sport, row.values)
      if (row.id) {
        if (seen.has(row.id)) throw new Error('Duplicate row in save.')
        seen.add(row.id)
        if (!entries.some((entry) => entry._id === row.id))
          throw new Error('Player does not belong to this sport and season.')
        await ctx.db.patch('teamRosterEntries', row.id, {
          values,
          updatedAt: Date.now(),
        })
      } else {
        await ctx.db.insert('teamRosterEntries', {
          sport: args.sport,
          season: args.season,
          values,
          updatedAt: Date.now(),
        })
      }
    }
    const revision = args.expectedRevision + 1
    if (state)
      await ctx.db.patch('teamRosterRevisions', state._id, { revision })
    else
      await ctx.db.insert('teamRosterRevisions', {
        sport: args.sport,
        season: args.season,
        revision,
      })
    await ctx.db.insert('teamRosterAudit', {
      sport: args.sport,
      season: args.season,
      revision,
      sessionId: session._id,
      saved: args.rows.length,
      createdAt: Date.now(),
    })
    await ctx.db.patch('ownerSessions', session._id, { lastUsedAt: Date.now() })
    return { revision, saved: args.rows.length }
  },
})

export const refreshSeasonStats = internalAction({
  args: { sport: teamSport },
  handler: async (ctx, { sport }) => {
    const fetchedAt = Date.now()
    const { season } = easternRunAt(fetchedAt)
    const url =
      'https://mgoblue.com/sports/' +
      officialSport[sport] +
      '/stats/' +
      season +
      '-' +
      String(season + 1).slice(-2)
    const [statsHtml, scheduleHtml] = await Promise.all(
      [url, teamScheduleUrl(sport, season)].map(async (source) => {
        const response = await fetch(source)
        if (!response.ok)
          throw new Error(
            'Official Michigan Athletics request failed: ' + response.status,
          )
        return response.text()
      }),
    )
    const schedule = parseOfficialSchedule(scheduleHtml, sport, season)
    const stats = parseSeasonStats(statsHtml, sport, season, schedule)
    await ctx.runMutation(internal.teamRosters.storeSeasonStats, {
      sport,
      season,
      fetchedAt,
      ...stats,
      schedule,
    })
  },
})

export const storeSeasonStats = internalMutation({
  args: {
    sport: teamSport,
    season: v.number(),
    fetchedAt: v.number(),
    games: v.number(),
    schedule: v.array(teamGame),
    players: v.array(v.object({ key: v.string(), values: teamValues })),
  },
  handler: async (ctx, snapshot) => {
    const current = await ctx.db
      .query('teamSeasonStatSnapshots')
      .withIndex('by_sport_and_season', (q) =>
        q.eq('sport', snapshot.sport).eq('season', snapshot.season),
      )
      .unique()
    if (!current) await ctx.db.insert('teamSeasonStatSnapshots', snapshot)
    else if (
      current.fetchedAt <= snapshot.fetchedAt &&
      (!current.schedule ||
        current.games <= snapshot.games ||
        current.schedule
          .filter((g) => !g.exhibition && g.status === 'final')
          .every((previous) =>
            snapshot.schedule.some(
              (g) =>
                g.sourceGameId === previous.sourceGameId &&
                (g.status === 'final' ||
                  g.status === 'cancelled' ||
                  g.status === 'no_contest'),
            ),
          ))
    )
      await ctx.db.replace('teamSeasonStatSnapshots', current._id, snapshot)
  },
})

export const publicSchedule = query({
  args: { sport: teamSport, season: v.number() },
  returns: v.object({
    games: v.array(teamGame),
    sourceUrl: v.union(v.string(), v.null()),
    importedAt: v.union(v.number(), v.null()),
    officialStatsGames: v.union(v.number(), v.null()),
  }),
  handler: async (ctx, { sport, season }) => {
    const archive: {
      games: Array<Doc<'hockeyScheduleGames'> | Doc<'basketballScheduleGames'>>
      sourceUrl: string | null
      importedAt: number | null
    } = await ctx.runQuery(
      sport === 'basketball'
        ? api.basketballSchedules.list
        : api.hockeySchedules.list,
      { season },
    )
    const saved = archive.games.map(
      ({ _id, _creationTime, season: _season, ...game }) => game,
    )
    const snapshot = await ctx.db
      .query('teamSeasonStatSnapshots')
      .withIndex('by_sport_and_season', (q) =>
        q.eq('sport', sport).eq('season', season),
      )
      .unique()
    if (!snapshot?.schedule)
      return {
        games: saved,
        sourceUrl: archive.sourceUrl,
        importedAt: archive.importedAt,
        officialStatsGames: null,
      }
    const byId = new Map(
      snapshot.schedule.map((game) => [game.sourceGameId, game]),
    )
    for (const game of saved) {
      if (game.status === 'scheduled') continue
      const published = byId.get(game.sourceGameId)
      if (
        !published ||
        published.status === 'scheduled' ||
        (archive.importedAt ?? 0) > snapshot.fetchedAt
      )
        byId.set(game.sourceGameId, game)
    }
    const games = [...byId.values()].sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        Number(a.sourceGameId) - Number(b.sourceGameId),
    )
    return {
      games,
      sourceUrl: teamScheduleUrl(sport, season),
      importedAt: Math.max(snapshot.fetchedAt, archive.importedAt ?? 0),
      officialStatsGames: snapshot.games,
    }
  },
})
