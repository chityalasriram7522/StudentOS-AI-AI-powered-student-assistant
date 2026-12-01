import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Code2,
  Compass,
  Disc3,
  Flame,
  Send,
  Sparkles,
  Sun,
  Target,
  Zap,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import {
  useDashboardProgress,
  useDashboardSummary,
  useOrchestratorChat,
  useToggleStudyTask,
} from '../hooks/useDashboard'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

function RetroRobotAvatar({ thinking }) {
  return (
    <div className="relative flex items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className={`h-24 w-24 sm:h-28 sm:w-28 drop-shadow-lg ${thinking ? 'animate-pulse' : ''}`}
        aria-label="StudentOS Retro Robot"
      >
        {/* Ears */}
        <rect x="6" y="48" width="12" height="24" rx="6" fill="#DFC49C" />
        <rect x="102" y="48" width="12" height="24" rx="6" fill="#DFC49C" />
        {/* Outer Coral Ring */}
        <circle cx="60" cy="60" r="48" fill="#D95D55" />
        {/* Inner Teal Face */}
        <circle cx="60" cy="60" r="39" fill="#5C9496" stroke="#16171A" strokeWidth="3" />
        {/* Retro Segmented Eyes */}
        <rect x="37" y="41" width="14" height="20" rx="4" fill="#DFC49C" stroke="#16171A" strokeWidth="2" />
        <line x1="37" y1="48" x2="51" y2="48" stroke="#16171A" strokeWidth="1.5" />
        <line x1="37" y1="54" x2="51" y2="54" stroke="#16171A" strokeWidth="1.5" />
        <rect x="69" y="41" width="14" height="20" rx="4" fill="#DFC49C" stroke="#16171A" strokeWidth="2" />
        <line x1="69" y1="48" x2="83" y2="48" stroke="#16171A" strokeWidth="1.5" />
        <line x1="69" y1="54" x2="83" y2="54" stroke="#16171A" strokeWidth="1.5" />
        {/* Grill Mouth */}
        <rect x="40" y="70" width="40" height="12" rx="6" fill="#16171A" />
        <rect x="45" y="73" width="4" height="6" rx="1.5" fill="#DFC49C" />
        <rect x="52" y="73" width="4" height="6" rx="1.5" fill="#D95D55" />
        <rect x="59" y="73" width="4" height="6" rx="1.5" fill="#DFC49C" />
        <rect x="66" y="73" width="4" height="6" rx="1.5" fill="#5C9496" />
        <rect x="73" y="73" width="4" height="6" rx="1.5" fill="#DFC49C" />
      </svg>
    </div>
  )
}

const AGENT_TILES = [
  { label: 'Planner', to: '/planner', icon: CalendarDays, bg: 'bg-[#DFC49C]', corner: 'rounded-tl-2xl rounded-tr-[5px] rounded-bl-2xl rounded-br-2xl' },
  { label: 'Placement', to: '/placement', icon: Target, bg: 'bg-[#5C9496]', corner: 'rounded-tl-[5px] rounded-tr-2xl rounded-bl-2xl rounded-br-2xl' },
  { label: 'Coding', to: '/coding-practice', icon: Code2, bg: 'bg-[#5C9496]', corner: 'rounded-tl-2xl rounded-tr-2xl rounded-bl-[5px] rounded-br-2xl' },
  { label: 'Career', to: '/career-guidance', icon: Compass, bg: 'bg-[#DFC49C]', corner: 'rounded-tl-2xl rounded-tr-[5px] rounded-bl-2xl rounded-br-2xl' },
  { label: 'Opps', to: '/opportunities', icon: Briefcase, bg: 'bg-[#DFC49C]', corner: 'rounded-tl-2xl rounded-tr-2xl rounded-bl-2xl rounded-br-[5px]' },
  { label: 'Learning', to: '/learning', icon: BookOpen, bg: 'bg-[#5C9496]', corner: 'rounded-tl-[5px] rounded-tr-2xl rounded-bl-2xl rounded-br-2xl' },
]

export default function DashboardPage() {
  const { user } = useAuth()
  const [command, setCommand] = useState('')
  const [chatResult, setChatResult] = useState(null)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(id)
  }, [])

  const { data: summary, isLoading, isError, refetch } = useDashboardSummary()
  const { data: progress } = useDashboardProgress()

  const chatMutation = useOrchestratorChat((data) => {
    setChatResult(data)
    setCommand('')
  })

  const toggleTaskMutation = useToggleStudyTask()

  const weekStrip = useMemo(() => {
    const dayOfWeek = now.getDay()
    const sunday = new Date(now)
    sunday.setDate(now.getDate() - dayOfWeek)
    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    return names.map((name, idx) => {
      const d = new Date(sunday)
      d.setDate(sunday.getDate() + idx)
      return {
        name,
        num: d.getDate(),
        isToday: idx === dayOfWeek,
      }
    })
  }, [now])

  const clockParts = useMemo(() => {
    const h24 = now.getHours()
    const ampm = h24 >= 12 ? 'PM' : 'AM'
    const h12 = String(h24 % 12 || 12).padStart(2, '0')
    const mins = String(now.getMinutes()).padStart(2, '0')
    return { h1: h12[0], h2: h12[1], m1: mins[0], m2: mins[1], ampm }
  }, [now])

  if (isLoading) return <LoadingState message="Booting StudentOS Retro Console..." />
  if (isError) return <ErrorState message="Could not load dashboard summary." onRetry={refetch} />

  const doneToday = summary.today_tasks.filter((t) => t.status === 'done').length
  const totalToday = summary.today_tasks.length
  const todayPct = totalToday > 0 ? Math.round((doneToday / totalToday) * 100) : 0
  const planPct = Math.round(summary.completion_pct || 0)
  const monthName = now.toLocaleDateString('en-US', { month: 'long' })
  const topicMastery = (progress?.topic_mastery || []).slice(0, 3)

  return (
    <div className="rounded-[28px] bg-[#16171A] text-[#F4ECE0] border border-[#2D3038] p-4 sm:p-6 shadow-2xl space-y-5">
      {/* Top Row: Retro Week Calendar Widget + Robot Mascot + Orchestrator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Week Calendar Widget */}
        <div className="lg:col-span-7 rounded-3xl bg-[#26282E] border border-[#343740] p-4 sm:p-5">
          <div className="grid grid-cols-7 gap-1.5 text-center mb-3">
            {weekStrip.map((d) => (
              <div
                key={d.name}
                className={`rounded-2xl py-2 px-1 transition ${
                  d.isToday
                    ? 'bg-[#16171A] border border-[#3C404A] shadow-inner'
                    : ''
                }`}
              >
                <p
                  className={`text-[11px] font-bold ${
                    d.isToday ? 'text-[#D95D55]' : 'text-[#DFC49C]/80'
                  }`}
                >
                  {d.name}
                </p>
                <p
                  className={`mt-0.5 text-xs font-extrabold ${
                    d.isToday ? 'text-[#F4ECE0]' : 'text-[#9BA1AE]'
                  }`}
                >
                  {d.num}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              <span className="text-2xl sm:text-3xl font-black tracking-tight text-[#D95D55]">
                {monthName.slice(0, 3)}
              </span>
              <span className="text-2xl sm:text-3xl font-black tracking-tight text-[#DFC49C]">
                {monthName.slice(3)}
              </span>
              <p className="text-[11px] font-semibold text-[#9BA1AE]">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Scholar'} • 6 Agents Online
              </p>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-bold text-[#9BA1AE]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16171A] px-3 py-1 border border-[#343740]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D95D55]" />
                Focus
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16171A] px-3 py-1 border border-[#343740]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#5C9496]" />
                Active
              </span>
            </div>
          </div>
        </div>

        {/* Robot Mascot + Digital Clock Widget */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3 items-center">
          <div className="rounded-3xl bg-[#26282E] border border-[#343740] p-3 flex flex-col items-center justify-center">
            <RetroRobotAvatar thinking={chatMutation.isPending} />
            <span className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-[#DFC49C]">
              StudentOS Bot
            </span>
          </div>

          <div className="rounded-3xl bg-[#26282E] border border-[#343740] p-4 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9BA1AE]">
                Local Time
              </span>
              <span className="rounded-full bg-[#16171A] px-2.5 py-0.5 text-[10px] font-extrabold text-[#DFC49C]">
                {clockParts.ampm}
              </span>
            </div>
            <div className="my-2 flex items-center justify-center gap-1 font-mono text-3xl sm:text-4xl font-black tracking-tight">
              <span className="text-[#5C9496]">{clockParts.h1}</span>
              <span className="text-[#D95D55]">{clockParts.h2}</span>
              <span className="text-[#DFC49C] animate-pulse">:</span>
              <span className="text-[#5C9496]">{clockParts.m1}</span>
              <span className="text-[#DFC49C]">{clockParts.m2}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-bold text-[#9BA1AE]">
              <span className="inline-flex items-center gap-1 text-[#DFC49C]">
                <Flame className="h-3.5 w-3.5 text-[#D95D55]" />
                {summary.streak_days}d streak
              </span>
              <span>{summary.weak_skills.length} gaps</span>
            </div>
          </div>
        </div>
      </div>

      {/* Retro Orchestrator Command Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!command.trim()) return
          chatMutation.mutate(command.trim())
        }}
        className="flex flex-col sm:flex-row gap-2.5 rounded-3xl bg-[#26282E] border border-[#343740] p-3"
      >
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder="Ask StudentOS Bot — e.g., I have a Java interview next week, prepare me..."
          className="flex-1 rounded-2xl bg-[#16171A] border border-[#343740] px-4 py-3 text-sm text-[#F4ECE0] placeholder:text-[#787E8B] focus:border-[#5C9496] focus:outline-none"
        />
        <button
          type="submit"
          disabled={chatMutation.isPending}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#D95D55] px-5 py-3 text-sm font-extrabold text-[#16171A] hover:bg-[#e36c64] disabled:opacity-60 transition"
        >
          <Send className="h-4 w-4" />
          {chatMutation.isPending ? 'Thinking...' : 'Ask Bot'}
        </button>
      </form>

      {chatMutation.isError && (
        <div className="rounded-2xl bg-[#D95D55]/20 border border-[#D95D55] px-4 py-2.5 text-xs font-semibold text-[#F4ECE0]">
          {chatMutation.error?.response?.data?.detail || 'Orchestrator request failed.'}
        </div>
      )}

      {chatResult && (
        <div className="rounded-3xl bg-[#26282E] border border-[#5C9496]/50 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343740] pb-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#5C9496]" />
              <span className="text-sm font-extrabold text-[#DFC49C]">Orchestrator Response</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chatResult.agents_used?.map((agent) => (
                <span
                  key={agent}
                  className="rounded-full bg-[#16171A] border border-[#5C9496]/60 px-3 py-0.5 text-[11px] font-bold text-[#5C9496]"
                >
                  {agent}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 text-sm text-[#F4ECE0] leading-relaxed max-h-72 overflow-y-auto pr-1">
            {chatResult.reply.split('\n').map((line, i) => {
              const clean = line.replace(/\*\*/g, '')
              if (!clean.trim()) return <div key={i} className="h-1" />
              const isBullet = clean.trim().startsWith('•') || clean.trim().startsWith('-') || clean.trim().startsWith('*')
              return (
                <p key={i} className={isBullet ? 'pl-3 text-xs sm:text-sm text-[#C7C1B5]' : 'font-bold text-[#DFC49C]'}>
                  {clean}
                </p>
              )
            })}
          </div>
        </div>
      )}

      {/* Middle Bento Widgets: 6 Squircle Agent Launchers + Coral/Sand/Teal Status Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 6 Squircle Agent Launcher Tiles */}
        <div className="lg:col-span-6 grid grid-cols-3 gap-3">
          {AGENT_TILES.map((tile) => {
            const Icon = tile.icon
            return (
              <Link
                key={tile.to}
                to={tile.to}
                className={`${tile.bg} ${tile.corner} p-4 flex flex-col items-center justify-center gap-2 text-[#16171A] shadow-md hover:scale-[1.03] transition-transform`}
              >
                <div className="rounded-xl bg-[#16171A]/10 p-2">
                  <Icon className="h-6 w-6 text-[#16171A]" />
                </div>
                <span className="text-xs font-extrabold tracking-tight">{tile.label}</span>
              </Link>
            )
          })}
        </div>

        {/* Right Widget Cluster: Coral Readiness, Sand Exam/Streak, Teal Library */}
        <div className="lg:col-span-6 grid grid-cols-2 gap-3">
          {/* Coral Block (like 100% battery card) */}
          <div className="rounded-3xl bg-[#D95D55] text-[#16171A] p-4 flex flex-col justify-between shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider">Readiness</span>
              <Zap className="h-4 w-4 fill-[#16171A]" />
            </div>
            <p className="text-3xl font-black tracking-tight my-1">{planPct}%</p>
            <div className="h-1.5 w-full rounded-full bg-[#16171A]/20 overflow-hidden">
              <div className="h-full bg-[#16171A]" style={{ width: `${Math.max(6, planPct)}%` }} />
            </div>
          </div>

          {/* Warm Sand Block (like Weather/Sun card) */}
          <div className="rounded-3xl bg-[#DFC49C] text-[#16171A] p-4 flex flex-col justify-between shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider">Exam Radar</span>
              <Sun className="h-5 w-5 text-[#D95D55]" />
            </div>
            <p className="text-2xl font-black tracking-tight my-1">
              {summary.upcoming_exam ? `${summary.upcoming_exam.days_remaining}d` : 'Ready'}
            </p>
            <p className="text-[11px] font-bold truncate">
              {summary.upcoming_exam ? summary.upcoming_exam.title : 'No exam scheduled'}
            </p>
          </div>

          {/* Teal Wide Block (like My music disc widget) */}
          <Link
            to="/learning"
            className="col-span-2 rounded-3xl bg-[#5C9496] text-[#16171A] p-4 flex items-center justify-between gap-3 shadow-md hover:brightness-105 transition"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-[#16171A] p-2.5 text-[#DFC49C]">
                <Disc3 className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-black">AI Study Library</p>
                <p className="text-xs font-bold opacity-85">
                  {summary.total_documents} Docs • {summary.total_quizzes_taken} Quizzes Taken
                </p>
              </div>
            </div>
            <Sparkles className="h-5 w-5 text-[#16171A]" />
          </Link>
        </div>
      </div>

      {/* Bottom Progress Pills & Interactive Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Today's Tasks (Coral Progress Bar + Checklist) */}
        <div className="lg:col-span-7 rounded-3xl bg-[#26282E] border border-[#343740] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#9BA1AE]">Countdown today</p>
              <p className="text-sm font-extrabold text-[#F4ECE0]">
                Today&apos;s Tasks — {todayPct}% ({doneToday}/{totalToday})
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-[#D95D55]" />
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#16171A] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#D95D55] transition-all"
              style={{ width: `${Math.max(4, todayPct)}%` }}
            />
          </div>

          {summary.today_tasks.length === 0 ? (
            <EmptyState
              title="No tasks today"
              description="Use Ask Bot above or open Planner to schedule today's blocks."
            />
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1 pt-1">
              {summary.today_tasks.map((task) => {
                const isDone = task.status === 'done'
                return (
                  <label
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#16171A] border border-[#343740] px-3.5 py-2.5 cursor-pointer hover:border-[#D95D55]/60"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() =>
                          toggleTaskMutation.mutate({
                            id: task.id,
                            status: isDone ? 'pending' : 'done',
                          })
                        }
                        className="h-4 w-4 rounded border-[#343740] text-[#D95D55] focus:ring-[#D95D55]"
                      />
                      <span
                        className={`text-xs sm:text-sm font-bold truncate ${
                          isDone ? 'line-through text-[#6D7380]' : 'text-[#F4ECE0]'
                        }`}
                      >
                        {task.title}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#26282E] px-2.5 py-0.5 text-[11px] font-bold text-[#DFC49C]">
                      {task.duration_min}m
                    </span>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        {/* Skill Gaps & Topic Mastery (Teal Progress Bar) */}
        <div className="lg:col-span-5 rounded-3xl bg-[#26282E] border border-[#343740] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#9BA1AE]">Current focus</p>
              <p className="text-sm font-extrabold text-[#F4ECE0]">
                Skill Gaps &amp; Mastery
              </p>
            </div>
            <AlertTriangle className="h-5 w-5 text-[#5C9496]" />
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#16171A] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#5C9496] transition-all"
              style={{ width: `${Math.max(12, planPct)}%` }}
            />
          </div>

          {summary.weak_skills.length === 0 && topicMastery.length === 0 ? (
            <div className="rounded-2xl bg-[#16171A] border border-[#343740] p-3.5 text-xs font-semibold text-[#9BA1AE]">
              All clear! Run Placement Prep or take a quiz to track mastery.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1 pt-1">
              {summary.weak_skills.map((gap) => (
                <div
                  key={gap.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#16171A] border border-[#343740] px-3.5 py-2"
                >
                  <span className="text-xs font-bold text-[#F4ECE0] truncate">{gap.skill}</span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      gap.severity === 'high'
                        ? 'bg-[#D95D55] text-[#16171A]'
                        : gap.severity === 'medium'
                        ? 'bg-[#DFC49C] text-[#16171A]'
                        : 'bg-[#5C9496] text-[#16171A]'
                    }`}
                  >
                    {gap.severity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
