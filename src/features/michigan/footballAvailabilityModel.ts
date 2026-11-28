export function availabilityName(name: string) {
  return name
    .toLowerCase()
    .replace(/^n\. owusu-boateng$/, 'nathaniel owusu-boateng')
    .replace(/^dominic nichols$/, 'dom nichols')
    .replace(/^cameron (brandt|brown)$/, 'cam $1')
    .replace(/^joshua nichols$/, 'josh nichols')
    .replace(/^benny patterson iii$/, 'benny patterson')
    .replace(/[^a-z]/g, '')
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value))
    : {}
}

export function gameAvailability(payload: unknown, today: string) {
  const firstDate = Date.parse(today)
  const flags: Record<string, string> = {}
  const reports = Object.values(record(payload))
    .map(record)
    .sort(
      (a, b) =>
        String(record(a.footer).date).localeCompare(
          String(record(b.footer).date),
        ) || String(b.publishDate).localeCompare(String(a.publishDate)),
    )
  for (const report of reports) {
    const date = record(report.footer).date
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      date < today ||
      Date.parse(date) - firstDate > 3 * 86400000 ||
      typeof report.publishDate !== 'string' ||
      report.publishDate > today ||
      !Array.isArray(report.games)
    )
      continue
    const teams = report.games.map(record)
    const michigan = teams.find((t) => t.teamName === 'Michigan')
    const opponent = teams.find(
      (t) => t.teamName !== 'Michigan',
    )?.teamDisplayName
    if (!Array.isArray(michigan?.rows) || typeof opponent !== 'string') continue
    for (const row of michigan.rows.map(record)) {
      if (
        typeof row.name !== 'string' ||
        typeof row.status !== 'string' ||
        ![
          'available',
          'out',
          'out (1st half)',
          'game time decision',
          'game-time decision',
          'questionable',
          'probable',
          'doubtful',
        ].includes(row.status.toLowerCase())
      )
        continue
      const name = /^.*?#\d+\s+(.+)$/.exec(row.name)?.[1]
      if (name) flags[availabilityName(name)] = row.status
    }
    return { date, opponent, flags }
  }
  return null
}
