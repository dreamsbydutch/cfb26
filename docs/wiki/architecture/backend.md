# Backend architecture

[Architecture index](README.md) · [Wiki home](../README.md)

## Boundary

**Current source:** `teamData.listStandingsBySeason` returns a compact standings contract with record source and completed-week coverage. It derives FBS overall/conference records from the season's indexed `collegeGames` and saved annual affiliations. Reads are bounded to 2,500 games and 500 affiliations and fail explicitly rather than return truncated records. Game classification and season affiliations determine historical membership; current directory classification cannot hide a team. Archived records remain the fallback when game evidence is incomplete. A saved snapshot is replaced by derived standings only when the schedule prefix covers its game count and every scheduled game through the latest final has a result. Without a snapshot, the query counts each game's official final or retained completed live score once. Official final corrections take precedence. This read-only calculation avoids increments, snapshot-timestamp assumptions, and canonical result writes. Daily schedule imports fill evidence gaps and reconcile official results. This read path does not change rating inputs.

Convex is the database, function runtime, real-time transport, and generated client contract. Authored code lives under `convex/`; `_generated/` is CLI output and must never be hand-edited.

## Current source model

`convex/schema.ts` declares 57 tables and 122 indexes. The principal ownership seams are:

| Boundary            | Retained state                                                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Michigan identity   | one Person, commitments, multiple roster stints, annual Player Seasons, repeatable evaluations, provider identities, unresolved matches, movement, and draft outcomes |
| Michigan games      | one Player Game per person/game with independent offense, defense, and special-teams snaps/grade pairs plus conventional statistics                                   |
| National college    | programs, aliases, historical affiliations/venues, compact games from 2000, rolling five-year detailed features, season context, drafts, and external polls           |
| Derived CFB26       | immutable edition metadata/snapshots, frozen forecasts, deterministic playoff projections, and one owner ballot per season/week                                       |
| Michigan alumni NFL | confirmed nflverse identities, weekly roster states, games, phase snaps, conventional statistics, and season summaries                                                |
| Operations          | owner sessions, revision-bound backup manifests, operation runs, owner audit events, Michigan revision state, and overwrite-oriented sync state                       |

Owner facts and corrections are mutable current values. Historical games, official editions, frozen forecasts, submitted ballots, Michigan Player Games, and alumni NFL history are retained. Raw API responses and import payloads are not stored.

College games optionally retain compact competitive per-play and drive aggregates with observation timestamps, plus sourced cancellation evidence. Season profiles optionally retain passing/receiving returning usage. `ratingEvidence` validates season-wide CFBD advanced-game and drive feeds and writes batches of at most 40 games. Its daily 11:27 UTC action refreshes FCS schedules first, then evidence, before the 11:47 ratings job. Full raw drives are discarded after aggregation. Failed enrichment preserves the last valid inputs; edition fingerprints include its sync vintage. Public schedules and evaluation targets exclude FCS-only games.

The shared [live scoreboard](../reference/live-scoring.md) stores compact observations on college games and reserves request budgets in `scoreboardSyncState`. Its five-minute internal cron is gated by deployment enablement, game windows, account allowance, and backoff; it does not run the full daily ingestion pipeline.

## Execution flow

```text
CFBD ──────> validated adapter ──> bounded sync batches ──> national tables
                                                        └─> Power/Résumé editions
nflverse ──> CSV adapter ───────> confirmed alumni only ─> NFL history
owner ─────> 12-hour session ───> transactional mutations > Michigan tables + revision/audit
public UI <────────────────────── bounded indexed queries <─┘
```

Sync state is set to running before an external request and succeeded/failed afterward. A failed or empty source response does not delete the last valid football data. `ratings.publicationReadiness` prevents an official edition when core game data is failed, empty, or has never succeeded; optional enrichment remains visible without blocking.

## Domain invariants

Player Seasons optionally retain cumulative `participationTotals` for offense, defense, and special teams. Each snapshot contains phase games/snaps, the team-games cutoff, source label, and entry time; offense may include four snap subcategories and defense may include run-defense, pass-rush, and coverage snaps. Screenshot imports also retain a required source image fingerprint. Manual spreadsheet corrections omit that fingerprint and use an owner-entry source label. These snapshots do not alter overall games played, eligibility, game logs, or grades. Authenticated imports require a current backup and preview revision, preserve other phases, and reject stale or decreasing totals. See [screenshot participation imports](../guides/screenshot-participation-imports.md).

`rosterSpreadsheet.save` accepts 1–200 edited/new rows, validates the owner session and expected Michigan data revision, and checks each existing row's player/program/season membership. Only edited fields are patched. The transaction creates the initial commitment or stint/annual/movement records for new people and emits one revision/audit event for the batch. An invalid row aborts every edit. Existing lifecycle history cannot be rewritten through cells. Participation corrections validate GP/snaps/cutoff and any offensive breakdown, preserve other phases, and may decrease erroneous totals; clearing every cell in a phase removes that snapshot rather than recording zero participation.

- Commitment and enrollment are separate. Decommitting never creates a roster stint.
- Official football roster reconciliation supports 2005–2026 with an owner session, revision-bound backup, preview fingerprint, and transactional audit. Optional `playerSeasons.listedClass` retains the mapped official class independently of eligibility; `rosterOnly` keeps unprovided GP unknown in public roster views. Existing participation and owner corrections are preserved. See [the import procedure](../guides/official-football-rosters.md).
- Player Seasons carry exact listed position and derived room, explicit scholarship/availability states, eligibility evidence, and optional override.
- **Current source:** eligibility start resolves from the saved original college/recruiting year, then high-school/walk-on entry year, then a labelled estimate from listed FR/SO/JR/SR/5TH class. Transfer and legacy Michigan entry years never restart the clock; GR or missing class without other evidence stays unknown. The default five-season window is inclusive: a 2026 start ends after the 2030 season. Season rules, saved extensions, and end-year overrides remain effective. Estimates are calculated on read and never written into enrollment evidence. Public colours, tier/filter classifications, owner ordering, the spreadsheet, and player profiles use the same resolved start. The owner sheet shows the automatic Recruiting year and Eligible through values alongside separate start/end overrides. This is a planning default, not NCAA certification; age triggers and transition outcomes still require reviewed evidence/overrides. See [NCAA eligibility guidance](https://www.ncaa.org/eligibility-center/division-i-and-division-ii-age-based-eligibility-rules/).
- `0` snaps means confirmed no participation; `null` means unknown. A grade with explicit zero snaps is rejected.
- Season grade summaries weight only grades with known positive snaps. Unknown-snap grades remain separate coverage.
- Provider identities are never guessed. Ambiguous source records enter the owner queue.
- Consequential Michigan owner writes advance one monotonic data revision and append an actor/session/action/target/result audit event in the same transaction.
- Material import, rollover, merge, and delete require a backup manifest matching the current revision and run transactionally.
- Version-3 backup fingerprints include the Michigan revision. The offline restore preparer remains compatible with version 2.
- Official editions, frozen forecasts, and submitted ballots are not overwritten.
- National reads and syncs are bounded; growing tables use indexes and batch sizes.

## Source and hosted status

The source authority is CFBD for national college facts, nflverse for Michigan-alumni NFL performance, the owner for Michigan-specific facts/corrections, and CFB26 for derived outputs. OpenSheet and PFF paths are absent.

The 41-table model was synchronized to both environments on 2026-09-07; see the [cutover record](../operations/convex-v2-cutover-2026-09-07.md). Development `adjoining-opossum-710` validated the backward-compatible 43-table three-rating contract on 2026-09-12 after a fresh export. No manifest-retirement migration was run. Production delivery to `doting-chipmunk-7` follows the main-branch Convex-first Vercel build; source publication is not evidence of a new data migration. Four retired physical table names remain visible but empty.

## Development loop

**Current source:** `teamRosters.ts` owns independent men's basketball/hockey season records, owner-authenticated transactional saves, and sport/season revisions/audit receipts. These tables do not enter football queries or its JSON export/restore contract. See [team roster persistence](../reference/michigan-team-rosters.md#persistence-and-isolation).

`hockeySchedules.ts` independently owns Michigan hockey games and append-only import receipts. Reads and writes are indexed and bounded per season; owner imports validate scores/states/dates, preserve official game IDs, and reject stale revisions or silent deletions. These two tables also require a full deployment export for backup. See [hockey schedules](../reference/michigan-hockey-schedules.md).

`hockeyResults.ts` adds an hourly Eastern-time-gated internal result importer with per-game leases, pending retries, and immutable correction receipts. Hockey-specific player-game rows link saved hockey schedules and season roster entries; exact roster matching and scoring/goalie reconciliation gate atomic stat replacement. It preserves saved annual roster totals and football data. Public `teamRosters.list` reads with `liveStats` derive hockey totals from chronological non-exhibition game coverage through `hockeySeasonStats.ts`; the owner editor retains the annual snapshot. Automated score imports advance the existing hockey schedule revision. See [overnight hockey results](../reference/michigan-hockey-schedules.md#overnight-results-automation) for source, retry, and review limits. Development `adjoining-opossum-710` validated this contract on 2026-10-24 after a full deployment export.

`basketballSchedules.ts` provides the same independent game/import boundary for men's basketball. `teamScheduleFields.ts` shares validation with sport-specific score limits and tie rules; the shared operator importer verifies the other sport's schedules remain unchanged. See [basketball schedules](../reference/michigan-basketball-schedules.md).

1. Read the owning domain/query module and schema indexes.
2. Change source, pure invariants, and tests together.
3. Run `npm run check`.
4. Update [Current contracts](../reference/current-contracts.md).
5. Only with exact-target authorization, push once to development and inspect generated types and live behavior before production.

The scoreboard mutation retains at most six recent in-progress observations per game in optional `liveScoreHistory`, enabling [comeback-aware viewing recommendations](../reference/live-scoring.md#watch-now-and-the-three-tvs) without additional API calls. Schedule imports preserve both the latest score and history.

The season dashboard includes a compact recruiting summary for enrolled players and commitments. It reads the latest 247Sports Composite recruiting evaluation, falling back to transfer, using the `evaluations.by_playerId_kind_provider_evaluatedAt` index with `first()`; no evaluation history or private notes are added to the dashboard payload.

The admin Roster spreadsheet has a Recruiting column group with editable 247Sports Composite overall rank and rating (0�1) for enrolled players and commitments. It loads the same preferred recruiting/transfer evaluation used by the public Recruit column. Saving an edited component preserves the other saved component and appends an owner-verified correction of the same evaluation kind, retaining history. Blank clears that component. Validation, owner authorization, revision checks, and batch audit receipts apply to these edits. New evaluation fields are optional in the mutation payload for older clients.

`hockeyNpi.ts` owns a single replaceable current ranking table per season and immutable CHN season finals in `hockeyNpiSeasons`. Its internal Monday 13:07 UTC cron validates source season/teams, preserves valid data on failure, and uses bounded retries. See [hockey NPI](../reference/michigan-hockey-npi.md).

`hockeyDraftSelections` retains sourced NHL selections independently of annual rosters. Internal imports require saved hockey-player matches; `hockeyDrafts.forSeason` uses indexed player reads. See [hockey draft history](../reference/michigan-hockey-drafts.md).

The read-only `hockeyNhl.forPlayer` action resolves a saved hockey roster ID through an internal query, then fetches bounded NHL search/landing responses on demand. Exact full-name matching requires corroborating Michigan attendance or a saved draft pick in the correct era. It returns normalized NHL-only career totals and club-season rows, with goalie metrics and separate competition types. It creates no tables or stored imports and never rewrites college statistics. See [NHL career statistics](../reference/michigan-hockey-drafts.md#nhl-career-statistics).

**Current source:** basketball schedule results now refresh through an internal overnight action and revision-checked mutation, using the same official structured schedule parser and Eastern run window as hockey. See [basketball result refresh](../reference/michigan-basketball-schedules.md#overnight-result-refresh) for scope and remaining player-stat coverage limits.
