import assert from 'node:assert/strict'
import test from 'node:test'
import { gameAvailability } from '../src/features/michigan/footballAvailabilityModel.ts'
import { suggestFootballRoles } from '../scripts/suggest-football-roles.mjs'

test('Michigan availability includes cleared statuses and expires after game day', () => {
  const data = {
    one: {
      publishDate: '2026-11-28',
      footer: { date: '2026-11-28' },
      games: [
        {
          teamName: 'Michigan',
          rows: [{ name: 'DE #8 Dom Nichols', status: 'Available' }],
        },
        {
          teamName: 'Ohio St.',
          teamDisplayName: 'Ohio State',
          rows: [{ name: 'QB #1 Opponent', status: 'Out' }],
        },
      ],
    },
  }
  assert.deepEqual(gameAvailability(data, '2026-11-28')?.flags, {
    domnichols: 'Available',
  })
  assert.equal(gameAvailability(data, '2026-11-29'), null)
})
test('the season workload leads the QB rankings even when a reserve has the highest grade', () => {
  const chart = [
    ['A', 416, 56],
    ['B', 289, 65],
    ['C', 3, 98],
  ].map(([name, snaps, grade]) => ({
    playerId: name,
    name,
    snaps,
    grade,
    position: 'QB',
    throughTeamGames: 11,
  }))
  const entries = chart.map(({ name }) => ({
    player: { _id: name, displayName: name, canonicalName: name },
    season: { listedPosition: 'QB', rosterStatus: 'active', role: 'reserve' },
  }))
  const suggestions = suggestFootballRoles({ entries, season: 2026 }, chart, {
    games: 11,
    season: 2026,
    tables: [],
  })
  assert.deepEqual(
    suggestions.map((r) => r.role),
    ['starter', 'rotation', 'reserve'],
  )
})

test('today’s game takes precedence over a later game and its newer publication', () => {
  const game = (date, publishDate, status) => ({
    publishDate,
    footer: { date },
    games: [
      { teamName: 'Michigan', rows: [{ name: 'WR #1 Player One', status }] },
      { teamName: 'Opponent', teamDisplayName: 'Opponent' },
    ],
  })
  const reports = [
    game('2026-11-30', '2026-11-28', 'Out'),
    game('2026-11-28', '2026-11-26', 'Limited'),
    game('2026-11-28', '2026-11-27', 'Available'),
  ]
  assert.equal(
    gameAvailability(reports, '2026-11-28')?.flags.playerone,
    'Available',
  )
})

test('an older special-teams snapshot alone cannot promote a player', () => {
  const entry = {
    player: { _id: 'A', displayName: 'Player A', canonicalName: 'Player A' },
    season: {
      role: 'reserve',
      listedPosition: 'LB',
      rosterStatus: 'active',
      participationTotals: { specialTeams: { snaps: 44, throughTeamGames: 5 } },
    },
  }
  assert.deepEqual(
    suggestFootballRoles({ entries: [entry], season: 2026 }, [], {
      games: 11,
      season: 2026,
      tables: [],
    }),
    [],
  )
})
