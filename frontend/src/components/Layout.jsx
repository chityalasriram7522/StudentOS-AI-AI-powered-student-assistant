import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowUp,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  Code2,
  Compass,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Sprout,
  Target,
  User,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAV_ITEMS = [
  { label: 'My Dashboard', path: '/dashboard', icon: LayoutDashboard, soon: false },
  { label: 'Study Planner', path: '/planner', icon: CalendarDays, soon: false },
  { label: 'Placement Prep', path: '/placement', icon: Target, soon: false },
  { label: 'Coding Practice', path: '/coding-practice', icon: Code2, soon: false },
  { label: 'Career Guidance', path: '/career-guidance', icon: Compass, soon: false },
  { label: 'Opportunities', path: '/opportunities', icon: Briefcase, soon: false },
  { label: 'AI Learning', path: '/learning', icon: BookOpen, soon: false },
  { label: 'My Progress', path: '/progress', icon: BarChart3, soon: false },
]

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [showTop, setShowTop] = useState(false)
  const mainRef = useRef(null)

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const el = mainRef.current
    if (!el) return
    const onScroll = () => setShowTop(el.scrollTop > 320)
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const todayLabel = new Date().toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  const sidebarContent = (
    <div className="flex h-full flex-col bg-forest-800 text-parchment-100 border-r-[1.5px] border-forest-900">
      {/* Wooden Signpost Header */}
      <div className="px-4 pt-5 pb-4">
        <div className="wood-sign rounded-2xl px-4 py-3 text-center">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-50">
            <Leaf className="h-3.5 w-3.5 text-amber-100" />
            <span>Welcome to</span>
          </div>
          <p className="mt-0.5 text-lg font-black tracking-tight text-white">
            StudentOS AI
          </p>
          <p className="text-[11px] font-bold text-amber-100">Study Sanctuary</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-2 px-3 py-2 overflow-y-auto no-scrollbar">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = location.pathname === item.path
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all border-[1.5px] ${
                active
                  ? 'bg-parchment-50 text-forest-900 border-forest-900 shadow-[0_4px_0_#213728]'
                  : 'bg-forest-700/60 text-parchment-100 border-forest-900/40 hover:border-parchment-200/40 hover:bg-forest-700'
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-xl border transition ${
                    active ? 'bg-brand-100 text-brand-600 border-forest-900' : 'bg-forest-900/40 text-brand-200 border-transparent'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                </span>
                <span>{item.label}</span>
              </span>
              {item.soon && (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 border border-forest-900">
                  Soon
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Daily Study Tip Box */}
      <div className="p-3.5">
        <div className="rounded-2xl bg-forest-700 border-[1.5px] border-forest-900 shadow-[0_3px_0_#213728] p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-extrabold text-amber-100 mb-1">
            <Sprout className="h-4 w-4 text-brand-200" />
            <span>Daily Tip</span>
          </div>
          <p className="text-parchment-100 font-semibold leading-relaxed">
            Review weak topics in the last 20% of your plan to lock in long-term recall!
          </p>
        </div>
      </div>
    </div>
  )

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-parchment-200">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 h-full overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-forest-900/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[85vw] flex-1 h-full overflow-y-auto">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-lg p-1 text-parchment-100 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        <header className="shrink-0 z-30 flex h-14 sm:h-16 items-center justify-between border-b-[1.5px] border-forest-900 bg-parchment-50 px-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-forest-800 hover:bg-parchment-200 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <Leaf className="h-4 w-4 text-brand-600" />
              <h1 className="text-sm sm:text-base font-bold text-forest-800">
                {NAV_ITEMS.find((i) => i.path === location.pathname)?.label || 'StudentOS AI'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-block rounded-full bg-parchment-200 border border-parchment-300 px-3 py-1 text-xs font-semibold text-forest-800">
              {todayLabel}
            </span>
            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-parchment-300 bg-parchment-100 px-3 py-1.5 text-sm font-semibold text-forest-800 hover:bg-parchment-200"
              >
                <User className="h-4 w-4 text-brand-600" />
                <span className="hidden sm:inline">{user?.full_name || 'Student'}</span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-parchment-300 bg-parchment-50 py-1.5 shadow-lg">
                  <div className="px-3.5 py-2 border-b border-parchment-200">
                    <p className="text-xs font-bold text-forest-800 truncate">{user?.full_name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      logout()
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
          <div className="p-3 sm:p-5 lg:p-6 pb-14 max-w-7xl w-full mx-auto">{children}</div>
        </main>
      </div>

      {showTop && (
        <button
          type="button"
          onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 rounded-full bg-forest-800 px-3.5 py-2 text-xs font-bold text-parchment-50 shadow-lg border border-forest-700 hover:bg-forest-700 transition"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          Top
        </button>
      )}
    </div>
  )
}
