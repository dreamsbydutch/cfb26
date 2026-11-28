// Calculate a season role from verified chart rows and matching official season statistics.
// Existing owner edits persist until an owner explicitly applies another set of suggestions.
export function suggestFootballRoles(dashboard, chart, stats) {
  if (
    dashboard.season !== stats.season ||
    !stats.games ||
    chart.some((row) => row.throughTeamGames !== stats.games)
  )
    throw new Error(
      'Roster, charts and statistics need the same season and cutoff.',
    )
  const slots = {
    QB: 1,
    HB: 1,
    WR: 3,
    TE: 1,
    T: 2,
    G: 2,
    C: 1,
    ED: 2,
    DI: 2,
    LB: 2,
    CB: 3,
    S: 2,
  }
  const norm = (name) =>
    name
      .toLowerCase()
      .replace(/\b(jr|iii)\.?$/, '')
      .replace(/[^a-z]/g, '')
  const usage = new Map()
  for (const table of stats.tables) {
    const metric = {
      Passing: 'Att',
      Rushing: 'Att',
      Receiving: 'Rec',
      Defense: 'Tackles',
      Kickoffs: 'KO',
      'Field goals': 'Att',
      Punting: 'Punts',
    }[table.title]
    const index = table.columns.indexOf(metric)
    if (index < 0) continue
    for (const player of table.players) {
      const key = norm(player.name)
      usage.set(key, (usage.get(key) ?? 0) + Number(player.values[index] ?? 0))
    }
  }
  const candidates = []
  for (const { player, season } of dashboard.entries) {
    if (!player || season.rosterStatus !== 'active') continue
    const sample = chart
      .filter((r) => r.playerId === player._id)
      .sort((a, b) => b.snaps - a.snaps)[0]
    const production = Math.max(
      ...[player.displayName, player.canonicalName, sample?.name ?? ''].map(
        (name) => usage.get(norm(name)) ?? 0,
      ),
    )
    const st = season.participationTotals?.specialTeams
    const specialRegular =
      st?.throughTeamGames === stats.games && st.snaps / stats.games >= 8
    const specialist = ['P', 'K', 'LS'].includes(season.listedPosition)
    if (!sample && !specialRegular && !(specialist && production)) continue
    const workload = (sample?.snaps ?? 0) / stats.games
    const gradeAdjustment =
      sample?.grade == null
        ? 0
        : Math.max(-2, Math.min(2, (sample.grade - 65) / 10)) *
          Math.min(1, sample.snaps / 150)
    const score =
      workload + gradeAdjustment + Math.min(2, production / stats.games / 3)
    let role = workload >= 5 || specialRegular ? 'rotation' : 'reserve'
    if (specialist)
      role =
        production >= stats.games || season.role === 'starter'
          ? 'starter'
          : season.role
    candidates.push({
      playerId: player._id,
      name: player.displayName,
      previous: season.role,
      role,
      position: sample?.position ?? season.listedPosition,
      snaps: sample?.snaps ?? null,
      production,
      score,
      workload,
    })
  }
  for (const [position, count] of Object.entries(slots)) {
    const ranked = candidates
      .filter((c) => c.position === position && c.workload >= 18)
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.workload - a.workload ||
          a.name.localeCompare(b.name),
      )
    for (const c of ranked.slice(0, count)) c.role = 'starter'
  }
  return candidates
}
