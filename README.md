# cfb26

`cfb26` is the source repository for DbyD CFB, a Michigan-first college football intelligence system built with React, TanStack Start, and Convex. The checked-in application covers Michigan player lifecycles, season rosters, game participation and DbyD Player Grades; national programs, schedules, ratings, résumés, playoff projections, and matchups; an identity-blind all-FBS owner ballot; and Michigan-alumni NFL tracking.

The public app is read-only. `/` opens the Michigan football matrix, with Player stats and Schedule & results views for the selected season. The Michigan sport switcher opens Football, Basketball, or Hockey. Player names open profiles; retired football team views redirect to Football. `/games` opens National Games. `/admin/roster` is a desktop-only, private, single-owner workspace for lifecycle, season, game, identity, import, backup, rollover, audit, and data-health workflows. PFF and OpenSheet are not runtime dependencies.

The 41-table contract was promoted to development and production through a backed-up, exact-target cutover on 2026-09-07. Current source defines 44 tables, including Michigan data revision, owner audit state, and the shared live-scoreboard request budget. Production web releases follow the Convex-first Vercel build. See [Deployment](docs/wiki/guides/deployment.md) and the [cutover record](docs/wiki/operations/convex-v2-cutover-2026-09-07.md).

## Quick start

Requirements: Node.js 22.12+ and npm.

```bash
npm install
npm run dev:web
```

The browser needs a compatible `VITE_CONVEX_URL` in an ignored `.env.local`. Use `npm run dev` only when synchronizing against the confirmed development deployment is intended.

## Owner administration

Set a unique high-entropy owner secret in the selected Convex deployment. The browser exchanges it for a revocable 12-hour session; the password is never stored in browser state.

```powershell
npx convex env set CFB26_ADMIN_KEY
```

Never place that value in source, shell arguments, or a `VITE_*` variable. Confirm the exact deployment before any Convex command.

Material import, rollover, merge, or deletion requires an owner-generated manifest for the current Michigan data revision. New downloads use backup schema version 3; the restore preparer also accepts earlier version-2 downloads.

```bash
npm run restore:prepare -- path/to/backup.json path/to/new-restore-directory
```

The command verifies the backup fingerprint and writes ordered JSONL datasets without changing Convex.

## Common commands

```bash
npm test             # Offline automated tests
npm run test:cfbd    # CFBD contracts and integrity
npm run test:ratings # Rating leakage/calibration/model gates
npm run typecheck    # Strict TypeScript
npm run lint         # TypeScript and ESLint
npm run build        # Production bundle
npm run docs:check   # Maintained Markdown links
npm run check        # Full local quality gate
```

## Documentation

- [Agent guide](AGENTS.md) — operating rules and repository structure.
- [Wiki home](docs/wiki/README.md) — current status and durable documentation.
- [System definition](docs/wiki/product/system-definition.md) — scope, invariants, and non-goals.
- [Implementation backlog](docs/wiki/product/implementation-backlog.md) — the nine source phases, completed backend cutover, and UI replacement status.
- [Deployment](docs/wiki/guides/deployment.md) — migration, Convex, Vercel, rollback, and smoke checks.
- [Backend contract](convex/README.md) — tables, modules, source ownership, and server rules.
