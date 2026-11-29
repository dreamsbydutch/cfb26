import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import Fuse from 'fuse.js'
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  CircleUserRound,
  Command,
  Gamepad2,
  Globe,
  LayoutDashboard,
  ListFilter,
  Menu,
  Search,
  ShieldCheck,
  Trophy,
  UsersRound,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../convex/_generated/api'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export type PublicContext = 'michigan' | 'national' | 'basketball' | 'hockey'

type NavItem = {
  href: string
  icon: LucideIcon
  id: string
  label: string
}

const NATIONAL_NAV: Array<NavItem> = [
  { href: '/games', icon: CalendarDays, id: 'games', label: 'Games' },
  { href: '/national/season', icon: Trophy, id: 'season', label: 'Season' },
  { href: '/national/power', icon: BarChart3, id: 'power', label: 'Power' },
  {
    href: '/national/program',
    icon: BarChart3,
    id: 'program',
    label: 'Program',
  },
  { href: '/national/resume', icon: Trophy, id: 'resume', label: 'Résumé' },
  {
    href: '/national/playoff',
    icon: ShieldCheck,
    id: 'playoff',
    label: 'Playoff',
  },
  { href: '/national/teams', icon: UsersRound, id: 'teams', label: 'Teams' },
  {
    href: '/national/simulator',
    icon: Gamepad2,
    id: 'simulator',
    label: 'Simulator',
  },
  {
    href: '/national/ballot',
    icon: ListFilter,
    id: 'ballot',
    label: 'Blind ballot',
  },
  {
    href: '/national/methodology',
    icon: Command,
    id: 'methodology',
    label: 'Methodology',
  },
]

const TEAM_NAV: Array<NavItem> = [
  { href: '/', icon: LayoutDashboard, id: 'football', label: 'Football' },
  {
    href: '/michigan/basketball',
    icon: UsersRound,
    id: 'basketball',
    label: 'Basketball',
  },
  { href: '/michigan/hockey', icon: UsersRound, id: 'hockey', label: 'Hockey' },
]

export function PublicShell({
  active,
  children,
  context,
}: {
  active: string
  children: ReactNode
  context: PublicContext
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const isMichigan = context !== 'national'
  const contextNav = isMichigan ? TEAM_NAV : NATIONAL_NAV
  // Mobile bottom nav: first 3 context-specific items (after Michigan + National slots)
  const mobileContextItems = contextNav.slice(0, 3)
  const hasOverflow = contextNav.length > 3

  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', openSearch)
    return () => window.removeEventListener('keydown', openSearch)
  }, [])

  // Close menu on context switch
  useEffect(() => {
    setMenuOpen(false)
  }, [context])

  return (
    <div
      className={`app-public-shell app-context-${context} min-h-screen pb-20 lg:pb-0`}
    >
      {/* ── Sticky header ── */}
      <header className="app-shell-header sticky top-0 z-40 border-b border-black/[0.07]">
        {/* Row 1: logo + site toggle + utilities */}
        <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label="DbyD CFB home"
          >
            <DbyDMark className="h-9 w-9" />
            <span className="hidden sm:block">
              <strong className="font-display block text-lg font-extrabold uppercase leading-none tracking-wide">
                DbyD CFB
              </strong>
            </span>
          </Link>

          {/* Site-level toggle — always visible, never buried */}
          <SiteToggle isMichigan={isMichigan} />

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Search football"
              onClick={() => setSearchOpen(true)}
              className="app-control flex h-9 items-center gap-2 px-2 text-sm sm:px-3 transition hover:border-black/20"
            >
              <Search size={16} aria-hidden="true" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden rounded border border-black/12 bg-black/5 px-1.5 py-0.5 text-[10px] text-[var(--app-muted)] lg:inline">
                Ctrl K
              </kbd>
            </button>
            <Link
              to="/admin/roster"
              className="hidden h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[var(--app-muted)] transition hover:bg-black/5 hover:text-[var(--app-text)] md:flex"
            >
              <CircleUserRound size={16} aria-hidden="true" /> Owner
            </Link>
            {/* Hamburger only shown on mobile for overflow national items */}
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-xl border border-black/12 lg:hidden"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Row 2: context sub-nav (desktop) */}
        <div className="hidden border-t border-black/[0.06] lg:block">
          <nav
            aria-label={isMichigan ? 'Michigan sports' : 'National sections'}
            className="scrollbar-none mx-auto flex max-w-[1680px] gap-1 overflow-x-auto px-8 py-1.5"
          >
            {contextNav.map((item) => (
              <SubNavLink
                key={item.id}
                item={item}
                active={active === item.id}
              />
            ))}
          </nav>
        </div>

        {/* Mobile overflow menu */}
        {menuOpen && (
          <nav
            aria-label={isMichigan ? 'Michigan sports' : 'National sections'}
            className="app-shell-menu grid gap-1 border-t border-black/[0.06] p-3 lg:hidden"
          >
            {contextNav.map((item) => (
              <SubNavLink
                key={item.id}
                item={item}
                active={active === item.id}
                onClick={() => setMenuOpen(false)}
              />
            ))}
            <div className="mt-2 border-t border-black/[0.06] pt-2">
              <Link
                to="/admin/roster"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-bold text-[var(--app-muted)] transition hover:bg-black/5 hover:text-[var(--app-text)]"
              >
                <CircleUserRound size={16} aria-hidden="true" /> Owner dashboard
              </Link>
            </div>
          </nav>
        )}
      </header>

      {children}

      {/* ── Mobile bottom nav ── */}
      <nav
        aria-label="Site navigation"
        className="app-shell-mobile-nav fixed inset-x-0 bottom-0 z-40 grid border-t border-black/[0.07] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        style={{
          gridTemplateColumns: `repeat(${2 + (hasOverflow ? 3 : mobileContextItems.length)}, 1fr)`,
        }}
      >
        {/* Michigan side tab */}
        <MobileSideTab
          href="/"
          label="Michigan"
          icon={ShieldCheck}
          active={isMichigan}
          isMichigan
        />
        {/* National side tab */}
        <MobileSideTab
          href="/games"
          label="National"
          icon={Globe}
          active={!isMichigan}
          isMichigan={false}
        />
        {/* Top context items (up to 2 when there's a More button, 3 when not) */}
        {mobileContextItems.slice(0, hasOverflow ? 2 : 3).map((item) => (
          <MobileLink key={item.id} item={item} active={active === item.id} />
        ))}
        {hasOverflow && (
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider transition ${menuOpen ? 'text-[var(--app-accent)]' : 'text-[var(--app-muted)]'}`}
          >
            <Menu size={19} aria-hidden="true" /> More
          </button>
        )}
      </nav>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}

function SiteToggle({ isMichigan }: { isMichigan: boolean }) {
  return (
    <div
      className="ml-2 flex items-center gap-0.5 rounded-2xl bg-black/[0.07] p-1 ring-1 ring-black/[0.08]"
      role="group"
      aria-label="Site section"
    >
      <Link
        to="/"
        className={`flex items-center gap-1 rounded-xl px-2 py-2 text-xs font-bold tracking-tight transition-all sm:gap-2 sm:px-3.5 sm:text-sm ${
          isMichigan
            ? 'bg-[#00274c] text-[#ffcb05] shadow-sm'
            : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
        }`}
        aria-current={isMichigan ? 'true' : undefined}
        style={isMichigan ? { color: '#ffcb05' } : undefined}
      >
        <ShieldCheck className="hidden sm:block" size={15} aria-hidden="true" />
        <span>Michigan</span>
      </Link>
      <Link
        to="/games"
        className={`flex items-center gap-1 rounded-xl px-2 py-2 text-xs font-bold tracking-tight transition-all sm:gap-2 sm:px-3.5 sm:text-sm ${
          !isMichigan
            ? 'bg-[#27272a] text-white shadow-sm'
            : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
        }`}
        aria-current={!isMichigan ? 'true' : undefined}
        style={!isMichigan ? { color: '#ffffff' } : undefined}
      >
        <Globe className="hidden sm:block" size={15} aria-hidden="true" />
        <span>National</span>
      </Link>
    </div>
  )
}

function SubNavLink({
  active,
  item,
  onClick,
}: {
  active: boolean
  item: NavItem
  onClick?: () => void
}) {
  const Icon = item.icon
  return (
    <Link
      to={item.href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-bold transition ${
        active
          ? 'app-shell-nav-active bg-black/[0.06]'
          : 'text-[var(--app-muted)] hover:bg-black/[0.04] hover:text-[var(--app-text)]'
      }`}
    >
      <Icon size={15} aria-hidden="true" /> {item.label}
    </Link>
  )
}

function MobileSideTab({
  active,
  href,
  icon: Icon,
  isMichigan,
  label,
}: {
  active: boolean
  href: string
  icon: LucideIcon
  isMichigan: boolean
  label: string
}) {
  return (
    <Link
      to={href}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider transition ${
        active && isMichigan
          ? 'text-[#00274c]'
          : active && !isMichigan
            ? 'text-[#27272a]'
            : 'text-[var(--app-muted)]'
      }`}
    >
      <Icon size={20} aria-hidden="true" />
      {label}
      {active && (
        <span
          className={`block h-0.5 w-6 rounded-full ${isMichigan ? 'bg-[#00274c]' : 'bg-[#27272a]'}`}
          aria-hidden="true"
        />
      )}
    </Link>
  )
}

function MobileLink({ active, item }: { active: boolean; item: NavItem }) {
  const Icon = item.icon
  return (
    <Link
      to={item.href}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider transition ${active ? 'app-shell-nav-active' : 'text-[var(--app-muted)]'}`}
    >
      <Icon size={19} aria-hidden="true" /> {item.label}
    </Link>
  )
}

export function PageFrame({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <main
      className={`mx-auto w-full max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8 lg:py-9 ${className}`}
    >
      {children}
    </main>
  )
}

export function PageHero({
  eyebrow,
  title,
  summary,
  actions,
}: {
  actions?: ReactNode
  eyebrow: string
  summary?: string
  title: string
}) {
  return (
    <header
      className={`mb-7 grid gap-5 border-b border-white/10 pb-7 ${summary || actions ? 'lg:grid-cols-[minmax(0,1fr)_minmax(18rem,34rem)] lg:items-end' : ''}`}
    >
      <div>
        <p className="app-kicker mb-3">{eyebrow}</p>
        <h1 className="app-title text-balance">{title}</h1>
      </div>
      {(summary || actions) && (
        <div className="lg:text-right">
          {summary && (
            <p className="app-muted m-0 text-sm leading-6">{summary}</p>
          )}
          {actions && (
            <div className="mt-4 flex flex-wrap justify-start gap-2 lg:justify-end">
              {actions}
            </div>
          )}
        </div>
      )}
    </header>
  )
}

export function Surface({
  children,
  className = '',
  as: Element = 'section',
}: {
  as?: 'article' | 'aside' | 'section'
  children: ReactNode
  className?: string
}) {
  return <Element className={`app-card ${className}`}>{children}</Element>
}

export function Metric({
  label,
  value,
  note,
}: {
  label: string
  note?: string
  value: ReactNode
}) {
  return (
    <div className="app-card min-w-0 p-4">
      <div className="app-label">{label}</div>
      <div className="font-display mt-1 text-3xl font-extrabold tabular-nums">
        {value}
      </div>
      {note && <div className="app-muted mt-1 truncate text-xs">{note}</div>}
    </div>
  )
}

export function EmptyState({
  children,
  title = 'Nothing to show',
}: {
  children: ReactNode
  title?: string
}) {
  return (
    <div className="app-card border-dashed p-8 text-center">
      <h2 className="m-0 text-2xl font-bold">{title}</h2>
      <div className="app-muted mx-auto mt-2 max-w-xl text-sm leading-6">
        {children}
      </div>
    </div>
  )
}

export function LoadingState({
  label = 'Loading intelligence',
}: {
  label?: string
}) {
  return (
    <div className="app-card animate-pulse p-8" aria-live="polite">
      <div className="app-skeleton h-3 w-28 rounded-full" />
      <div className="app-skeleton mt-4 h-10 max-w-xl rounded-xl" />
      <div className="app-skeleton mt-3 h-24 rounded-xl opacity-70" />
      <p className="app-muted mt-4 text-sm">{label}…</p>
    </div>
  )
}

export function ErrorState({ children }: { children: ReactNode }) {
  return (
    <div className="app-card border-red-400/25 p-8">
      <p className="app-kicker text-red-700">Connection exception</p>
      <h2 className="mt-2 text-3xl font-bold">
        This view could not be loaded.
      </h2>
      <p className="app-muted mt-2 text-sm">{children}</p>
    </div>
  )
}

export function StatusPill({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'danger' | 'maize' | 'neutral' | 'success'
}) {
  const tones = {
    danger: 'border-red-200 bg-red-50 text-red-700',
    maize: 'border-[#ffcb05]/45 bg-[#ffcb05]/20 text-[#00274c]',
    neutral: 'border-white/10 bg-white/5 text-white/60',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  }
  return (
    <span
      className={`inline-flex min-h-6 items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

export function ContextBar({
  children,
  sticky = true,
}: {
  children: ReactNode
  sticky?: boolean
}) {
  return (
    <div
      className={`app-card mb-6 flex flex-wrap items-center gap-3 p-3 ${sticky ? 'sticky top-[3.5rem] z-20 backdrop-blur-xl lg:top-[6.5rem]' : ''}`}
    >
      {children}
    </div>
  )
}

export function DbyDMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <span
      className={`app-mark grid shrink-0 place-items-center overflow-hidden rounded-xl border bg-white p-0.5 ${className}`}
      aria-hidden="true"
    >
      <img
        alt=""
        className="h-full w-full rounded-[0.55rem] object-cover"
        height="1024"
        src="/dbyd-logo.png"
        width="1024"
      />
    </span>
  )
}

type SearchEntry = {
  aliases: Array<string>
  href: string
  id: string
  kind: 'Player' | 'Program'
  label: string
  meta: string
  isMichigan: boolean
}

function GlobalSearch({
  open,
  onClose,
}: {
  onClose: () => void
  open: boolean
}) {
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLElement>(null)
  const catalog = useQuery({
    ...convexQuery(api.players.searchCatalog, {}),
    enabled: open,
  })
  useEffect(() => {
    if (open) window.setTimeout(() => input.current?.focus(), 10)
    else setQuery('')
  }, [open])
  useEffect(() => {
    if (!open) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key !== 'Tab') return
      const focusable = [
        ...(dialog.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input',
        ) ?? []),
      ]
      const first = focusable.at(0)
      const last = focusable.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose, open])
  const entries = useMemo<Array<SearchEntry>>(
    () => [
      ...(catalog.data?.players ?? []).map((row) => ({
        ...row,
        href: `/michigan/players/${row.id}`,
        id: String(row.id),
        isMichigan: false,
        kind: 'Player' as const,
      })),
      ...(catalog.data?.programs ?? []).map((row) => ({
        ...row,
        href: `/national/teams/${row.key}`,
        id: String(row.id),
        isMichigan: row.key === 'michigan',
        kind: 'Program' as const,
      })),
    ],
    [catalog.data],
  )
  const fuse = useMemo(
    () =>
      new Fuse(entries, {
        includeScore: true,
        keys: [
          { name: 'label', weight: 0.7 },
          { name: 'aliases', weight: 0.3 },
        ],
        threshold: 0.36,
      }),
    [entries],
  )
  const results =
    query.trim().length < 2
      ? []
      : fuse.search(query.trim(), { limit: 12 }).map((result) => result.item)
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 p-3 backdrop-blur-sm sm:p-10"
      role="dialog"
      aria-modal="true"
      aria-label="Search players and teams"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        ref={dialog}
        className="app-search-panel mx-auto max-w-2xl overflow-hidden rounded-3xl border border-white/15 shadow-2xl"
      >
        <label className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search size={21} className="app-accent-text" aria-hidden="true" />
          <span className="sr-only">Search players and teams</span>
          <input
            ref={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try a player, team, or alias"
            className="h-16 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-white/30"
          />
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-xl text-white/50 hover:bg-white/5 hover:text-white"
            aria-label="Close search"
          >
            <X size={19} />
          </button>
        </label>
        <div className="max-h-[65vh] overflow-y-auto p-2">
          {catalog.isLoading ? (
            <p className="p-5 text-sm text-white/45">Loading search index…</p>
          ) : query.trim().length < 2 ? (
            <p className="p-5 text-sm text-white/45">
              Enter at least two characters. Typo-tolerant matching includes
              known program aliases.
            </p>
          ) : results.length === 0 ? (
            <p className="p-5 text-sm text-white/45">
              No matching players or programs.
            </p>
          ) : (
            results.map((entry) => (
              <Link
                key={`${entry.kind}:${entry.id}`}
                to={entry.href}
                onClick={onClose}
                className={`group flex items-center gap-3 rounded-2xl p-3 transition hover:bg-white/[0.06] ${entry.isMichigan ? 'michigan-highlight' : ''}`}
              >
                <span
                  className={`grid h-10 w-10 place-items-center rounded-xl bg-white/5 ${entry.isMichigan ? 'michigan-accent' : 'app-accent-text'}`}
                >
                  {entry.kind === 'Player' ? (
                    <CircleUserRound size={19} />
                  ) : (
                    <ShieldCheck size={19} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm">{entry.label}</b>
                  <small className="block truncate text-white/40">
                    {entry.kind} · {entry.meta}
                  </small>
                </span>
                <ChevronRight
                  size={18}
                  className="text-white/25 transition group-hover:translate-x-0.5 group-hover:text-white/70"
                />
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
