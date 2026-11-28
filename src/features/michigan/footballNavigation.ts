const retiredControls = ['variant', 'players', 'preset'] as const

export function footballUrl(searchStr: string) {
  const search = new URLSearchParams(searchStr)
  if (!['stats', 'schedule'].includes(search.get('view') ?? ''))
    search.delete('view')
  for (const key of retiredControls) search.delete(key)
  const query = search.toString()
  return `/${query ? `?${query}` : ''}`
}

export function hasRetiredFootballControls(searchStr: string) {
  const search = new URLSearchParams(searchStr)
  return (
    (search.has('view') &&
      !['stats', 'schedule'].includes(search.get('view') ?? '')) ||
    retiredControls.some((key) => search.has(key))
  )
}
