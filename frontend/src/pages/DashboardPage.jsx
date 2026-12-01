import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  Bot,
  CalendarClock,
  CheckCircle2,
  Flame,
  Plus,
  Search,
  Send,
  Sparkles,
  Trees,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import {
  useDashboardProgress,
  useDashboardSummary,
  useOrchestratorChat,
  useToggleStudyTask,
} from '../hooks/useDashboard'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

function MilestoneRing({ pct }) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0))
  const radius = 28
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 68 68">
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke="#e3dbc3"
          strokeWidth="6"
        />
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke="#b85a3a"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-xs font-extrabold text-forest-900">
        {Math.round(clamped)}%
      </span>
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [command, setCommand] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [taskFilter, setTaskFilter] = useState('all')
  const [chatResult, setChatResult] = useState(null)

  const { data: summary, isLoading, isError, refetch } = useDashboardSummary()
  const { data: progress } = useDashboardProgress()

  const chatMutation = useOrchestratorChat((data) => {
    setChatResult(data)
    setCommand('')
  })

  const toggleTaskMutation = useToggleStudyTask()

  const calendarHeatmap = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    const hoursMap = {}
    for (const entry of progress?.study_hours_by_day || []) {
      hoursMap[entry.date] = entry.hours
    }

    const cells = Array(firstDay).fill(null)
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ day: d, hours: hoursMap[iso] || 0 })
    }
    return {
      monthLabel: now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      today: now.getDate(),
      cells,
    }
  }, [progress])

  if (isLoading) return <LoadingState message="Preparing your study sanctuary..." />
  if (isError) return <ErrorState message="Could not load dashboard summary." onRetry={refetch} />

  const q = searchQuery.trim().toLowerCase()
  const filteredTasks = summary.today_tasks.filter((t) => {
    const matchesSearch = !q || t.title.toLowerCase().includes(q) || (t.subject || '').toLowerCase().includes(q)
    const matchesStatus = taskFilter === 'all' || t.status === taskFilter
    return matchesSearch && matchesStatus
  })

  const filteredGaps = summary.weak_skills.filter(
    (g) => !q || g.skill.toLowerCase().includes(q)
  )

  const doneToday = summary.today_tasks.filter((t) => t.status === 'done').length
  const topicMastery = (progress?.topic_mastery || []).slice(0, 4)

  const heatColor = (hours) => {
    if (hours >= 3) return 'bg-terracotta-500 text-parchment-50'
    if (hours >= 1.5) return 'bg-ochre-500 text-forest-900'
    if (hours > 0) return 'bg-sage-300 text-forest-900'
    return 'bg-parchment-100 text-forest-800 border border-parchment-300/70'
  }

  return (
    <div className="space-y-6">
      {/* Top Editorial Header + Orchestrator Bar */}
      <div className="parchment-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-forest-900">
              <Trees className="h-5 w-5 text-terracotta-500" />
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight uppercase">
                Dashboard
              </h2>
              <span className="rounded-full bg-sage-200 px-2.5 py-0.5 text-[11px] font-bold text-forest-800">
                {summary.streak_days}-day streak
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-forest-700">
              Overview for {user?.full_name?.split(' ')[0] || 'Scholar'} — ask StudentOS to plan, prep, or explain.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/planner"
              className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-500 px-4 py-2 text-xs font-bold text-parchment-50 shadow-sm hover:bg-terracotta-600 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              New Study Plan
            </Link>
            <button
              type="button"
              onClick={() => setTaskFilter((f) => (f === 'all' ? 'pending' : f === 'pending' ? 'done' : 'all'))}
              className="inline-flex items-center gap-1.5 rounded-full bg-parchment-200 border border-parchment-300 px-4 py-2 text-xs font-bold text-forest-800 hover:bg-parchment-300/60 transition"
            >
              Filter: {taskFilter === 'all' ? 'All Tasks' : taskFilter === 'pending' ? 'Pending' : 'Done'}
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!command.trim()) return
            chatMutation.mutate(command.trim())
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="e.g., I have a Java interview next week. I know basic Java but I am weak in DSA. Prepare me."
            className="flex-1 rounded-2xl border border-parchment-300 bg-parchment-100 px-4 py-3 text-sm text-forest-900 placeholder:text-slate-400 focus:border-terracotta-500 focus:outline-none focus:ring-2 focus:ring-terracotta-500/20"
          />
          <button
            type="submit"
            disabled={chatMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-forest-800 px-5 py-3 text-sm font-bold text-parchment-50 hover:bg-forest-700 disabled:opacity-60 shadow-sm"
          >
            <Send className="h-4 w-4" />
            {chatMutation.isPending ? 'Orchestrating...' : 'Ask StudentOS'}
          </button>
        </form>

        {chatMutation.isError && (
          <div className="mt-3 rounded-xl bg-red-100 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-800">
            {chatMutation.error?.response?.data?.detail || 'Orchestrator request failed.'}
          </div>
        )}
      </div>

      {/* Orchestrator Response Card */}
      {chatResult && (
        <div className="parchment-card rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-parchment-200 pb-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-terracotta-500" />
              <span className="text-sm font-bold text-forest-800">Orchestrator Response</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chatResult.agents_used?.map((agent) => (
                <span
                  key={agent}
                  className="rounded-full bg-sage-200 border border-sage-300 px-3 py-0.5 text-[11px] font-bold text-forest-800"
                >
                  {agent} agent
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 text-sm text-forest-900 leading-relaxed max-h-80 overflow-y-auto pr-1">
            {chatResult.reply.split('\n').map((line, i) => {
              const clean = line.replace(/\*\*/g, '')
              if (!clean.trim()) return <div key={i} className="h-1" />
              const isBullet = clean.trim().startsWith('•') || clean.trim().startsWith('-') || clean.trim().startsWith('*')
              return (
                <p key={i} className={isBullet ? 'pl-3 text-xs sm:text-sm text-slate-700' : 'font-semibold text-forest-800'}>
                  {clean}
                </p>
              )
            })}
          </div>
        </div>
      )}

      {/* Main 12-Column Tactile Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left & Center Workspace (8 cols) */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* 3 Tactile KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-parchment-50 border border-parchment-300 p-4 shadow-sm">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-forest-700">
                Active Tasks
              </p>
              <p className="mt-2 text-3xl font-black text-terracotta-500">
                {summary.today_tasks.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-600">
                {doneToday} completed today
              </p>
            </div>

            <div className="rounded-2xl bg-sage-200/85 border border-sage-300 p-4 shadow-sm">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-forest-800">
                Library &amp; Quizzes
              </p>
              <p className="mt-2 text-3xl font-black text-forest-900">
                {summary.total_documents}
              </p>
              <p className="mt-1 text-xs font-semibold text-forest-800">
                PDFs • {summary.total_quizzes_taken} quizzes taken
              </p>
            </div>

            <div className="rounded-2xl bg-parchment-50 border border-parchment-300 p-4 shadow-sm flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-forest-700">
                  Milestones
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-600">
                  Overall plan completion
                </p>
                {summary.upcoming_exam && (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-terracotta-100 px-2 py-0.5 text-[10px] font-bold text-terracotta-600">
                    <CalendarClock className="h-3 w-3" />
                    {summary.upcoming_exam.days_remaining}d to exam
                  </p>
                )}
              </div>
              <MilestoneRing pct={summary.completion_pct} />
            </div>
          </div>

          {/* Middle Split: My Tasks + Study Progress & Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* My Tasks (7 cols) */}
            <div className="md:col-span-7 parchment-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-forest-900">
                  <CheckCircle2 className="h-4 w-4 text-terracotta-500" />
                  <span>My Tasks</span>
                </div>
                <span className="rounded-full bg-parchment-200 px-2.5 py-0.5 text-xs font-bold text-forest-800">
                  {doneToday}/{summary.today_tasks.length}
                </span>
              </div>

              {filteredTasks.length === 0 ? (
                <EmptyState
                  title="No matching tasks"
                  description="Use Ask StudentOS above or Study Planner to create your schedule."
                />
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {filteredTasks.map((task) => {
                    const isDone = task.status === 'done'
                    return (
                      <div
                        key={task.id}
                        className="rounded-2xl bg-parchment-100 border border-parchment-300 p-3.5 shadow-sm transition hover:border-terracotta-200"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() =>
                                toggleTaskMutation.mutate({
                                  id: task.id,
                                  status: isDone ? 'pending' : 'done',
                                })
                              }
                              className="mt-0.5 h-4 w-4 rounded border-parchment-300 text-terracotta-500 focus:ring-terracotta-500"
                            />
                            <span
                              className={`text-sm font-bold leading-snug ${
                                isDone ? 'line-through text-slate-400' : 'text-forest-900'
                              }`}
                            >
                              {task.title}
                            </span>
                          </label>
                          <span className="shrink-0 text-xs font-extrabold text-forest-800">
                            {task.duration_min}m
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-6">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              isDone
                                ? 'bg-sage-200 text-forest-800'
                                : 'bg-ochre-200 text-forest-900'
                            }`}
                          >
                            {isDone ? 'Completed' : 'In Progress'}
                          </span>
                          {task.subject && (
                            <span className="rounded-full bg-terracotta-100 px-2.5 py-0.5 text-[10px] font-bold text-terracotta-600">
                              {task.subject}
                            </span>
                          )}
                          {task.task_type && (
                            <span className="rounded-full bg-parchment-200 px-2.5 py-0.5 text-[10px] font-semibold text-forest-700">
                              {task.task_type}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Study Progress & Agent Shortcuts (5 cols) */}
            <div className="md:col-span-5 space-y-5">
              <div className="parchment-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-extrabold uppercase tracking-wide text-forest-900">
                    Study Progress
                  </span>
                  <Link to="/progress" className="text-[11px] font-bold text-terracotta-500 hover:underline">
                    Full Analytics
                  </Link>
                </div>

                {topicMastery.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Take a quiz or generate a study plan to see topic mastery bars.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {topicMastery.map((item, idx) => {
                      const barColors = [
                        'bg-terracotta-500',
                        'bg-forest-700',
                        'bg-ochre-500',
                        'bg-brand-500',
                      ]
                      const pct = Math.max(8, Math.min(100, Math.round(item.mastery_score || 0)))
                      return (
                        <div key={item.topic} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-forest-800 truncate pr-2">
                              {item.topic}
                            </span>
                            <span className="font-extrabold text-forest-900">{Math.round(item.mastery_score || 0)}%</span>
                          </div>
                          <div className="h-3 w-full rounded-full bg-parchment-200 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="parchment-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-forest-900 mb-3">
                  <Sparkles className="h-4 w-4 text-terracotta-500" />
                  <span>Agent Modules</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <Link to="/coding" className="rounded-xl bg-parchment-100 border border-parchment-300 px-3 py-2 font-bold text-forest-800 hover:border-terracotta-500">
                    Coding Mentor
                  </Link>
                  <Link to="/placement" className="rounded-xl bg-parchment-100 border border-parchment-300 px-3 py-2 font-bold text-forest-800 hover:border-terracotta-500">
                    Mock Interview
                  </Link>
                  <Link to="/career" className="rounded-xl bg-parchment-100 border border-parchment-300 px-3 py-2 font-bold text-forest-800 hover:border-terracotta-500">
                    Career Path
                  </Link>
                  <Link to="/learning" className="rounded-xl bg-parchment-100 border border-parchment-300 px-3 py-2 font-bold text-forest-800 hover:border-terracotta-500">
                    PDF RAG Notes
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Rail: Search, Calendar Heatmap, Skill Gap Alerts (4 cols) */}
        <div className="xl:col-span-4 space-y-5 min-w-0">
          {/* Search Input */}
          <div className="parchment-card rounded-2xl p-3 flex items-center gap-2.5">
            <Search className="h-4 w-4 text-forest-700 shrink-0 ml-1" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks or skill gaps..."
              className="w-full bg-transparent text-xs sm:text-sm text-forest-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          {/* Calendar Heatmap */}
          <div className="parchment-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-forest-900">
                Calendar Heatmap
              </span>
              <span className="text-xs font-bold text-forest-700">
                {calendarHeatmap.monthLabel}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-slate-400 mb-1.5">
              <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px]">
              {calendarHeatmap.cells.map((cell, idx) =>
                cell ? (
                  <div
                    key={idx}
                    title={`${cell.hours}h studied`}
                    className={`rounded-md py-1 font-bold transition ${heatColor(cell.hours)} ${
                      cell.day === calendarHeatmap.today ? 'ring-2 ring-forest-900 ring-offset-1' : ''
                    }`}
                  >
                    {cell.day}
                  </div>
                ) : (
                  <div key={idx} />
                )
              )}
            </div>

            <div className="mt-3 flex items-center justify-between text-[10px] font-bold text-forest-700">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-sage-300 inline-block" /> Low
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-ochre-500 inline-block" /> Med
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-terracotta-500 inline-block" /> High load
              </span>
            </div>
          </div>

          {/* Notifications / Skill Gap Pills */}
          <div className="parchment-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-forest-900">
                <Bell className="h-4 w-4 text-terracotta-500" />
                <span>Skill Gap Alerts</span>
              </div>
              <Flame className="h-4 w-4 text-ochre-500" />
            </div>

            {filteredGaps.length === 0 ? (
              <div className="rounded-2xl bg-sage-200 px-3.5 py-3 text-xs font-bold text-forest-900">
                All clear! Run Placement Prep or a Mock Interview to track skill gaps.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {filteredGaps.map((gap) => {
                  const isHigh = gap.severity === 'high'
                  const isMed = gap.severity === 'medium'
                  return (
                    <div
                      key={gap.id}
                      className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 shadow-sm ${
                        isHigh
                          ? 'bg-terracotta-500 text-parchment-50'
                          : isMed
                          ? 'bg-ochre-200 text-forest-900'
                          : 'bg-sage-200 text-forest-900'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span className="text-xs font-bold truncate">{gap.skill}</span>
                      </div>
                      <span className="shrink-0 rounded-full bg-black/10 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                        {gap.severity}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
