import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  Flame,
  Leaf,
  Send,
  Sparkles,
  Star,
  Trees,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useDashboardSummary, useOrchestratorChat, useToggleStudyTask } from '../hooks/useDashboard'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

export default function DashboardPage() {
  const { user } = useAuth()
  const [command, setCommand] = useState('')
  const [chatResult, setChatResult] = useState(null)

  const { data: summary, isLoading, isError, refetch } = useDashboardSummary()

  const chatMutation = useOrchestratorChat((data) => {
    setChatResult(data)
    setCommand('')
  })

  const toggleTaskMutation = useToggleStudyTask()

  const calendarDays = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells = Array(firstDay).fill(null)
    for (let d = 1; d <= daysInMonth; d++) cells.push(d)
    return {
      monthLabel: now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      today: now.getDate(),
      cells,
    }
  }, [])

  if (isLoading) return <LoadingState message="Preparing your study sanctuary..." />
  if (isError) return <ErrorState message="Could not load dashboard summary." onRetry={refetch} />

  const starRating = Math.min(5, Math.max(1, Math.round((summary.completion_pct || 0) / 20)))

  return (
    <div className="space-y-6">
      {/* Scenic Woodland Welcome Banner + Orchestrator Bar */}
      <div className="woodland-banner rounded-3xl border border-parchment-300 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2 text-forest-800">
              <Trees className="h-6 w-6 text-brand-600" />
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Scholar'}!
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-forest-700">
              Here is an overview of your study island — ask StudentOS to plan, prep, or explain.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-parchment-50/90 border border-parchment-300 px-4 py-2 text-xs font-bold text-forest-800">
            <Flame className="h-4 w-4 text-amber-500" />
            <span>{summary.streak_days}-day streak</span>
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
            className="flex-1 rounded-2xl border border-parchment-300 bg-parchment-50 px-4 py-3 text-sm text-forest-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <button
            type="submit"
            disabled={chatMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-forest-800 px-5 py-3 text-sm font-bold text-parchment-50 hover:bg-forest-700 disabled:opacity-60 shadow-md"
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
              <Bot className="h-5 w-5 text-brand-600" />
              <span className="text-sm font-bold text-forest-800">Orchestrator Response</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chatResult.agents_used?.map((agent) => (
                <span
                  key={agent}
                  className="rounded-full bg-brand-100 border border-brand-200 px-3 py-0.5 text-[11px] font-bold text-brand-700"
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

      {/* Bento Grid inspired by Sherwood Island */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Overview + Mini Calendar Card */}
        <div className="lg:col-span-5 min-w-0 parchment-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800 mb-4">
            <Leaf className="h-4 w-4 text-brand-600" />
            <span>Overview</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="smart-lavender-card rounded-2xl p-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase text-forest-700">Average Progress</p>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-800 text-white">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`h-4 w-4 ${
                        n <= starRating ? 'fill-amber-400 text-amber-500' : 'text-white/80'
                      }`}
                    />
                  ))}
                  <span className="ml-auto text-sm font-black text-forest-800">
                    {summary.completion_pct}%
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full rounded-full smart-progress-track overflow-hidden">
                  <div
                    className="h-full rounded-full smart-progress-fill"
                    style={{ width: `${Math.max(8, Math.min(100, summary.completion_pct || 0))}%` }}
                  />
                </div>
              </div>

              <div className="smart-butter-card rounded-2xl p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase text-forest-700">Upcoming Exam</p>
                  {summary.upcoming_exam ? (
                    <p className="mt-1 text-sm font-extrabold text-forest-800 flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4 text-brand-600" />
                      {summary.upcoming_exam.days_remaining} days left
                    </p>
                  ) : (
                    <p className="mt-1 text-xs font-semibold text-forest-700">No exam scheduled</p>
                  )}
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-800 text-white">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="smart-orchid-card rounded-2xl p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase text-forest-700">Library</p>
                  <p className="mt-1 text-xs font-extrabold text-forest-800">
                    {summary.total_documents} PDFs • {summary.total_quizzes_taken} Quizzes
                  </p>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-800 text-white">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>

            {/* Mini Calendar */}
            <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
              <p className="text-center text-xs font-bold text-forest-800 mb-2">
                {calendarDays.monthLabel}
              </p>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
                {calendarDays.cells.map((day, idx) => (
                  <span
                    key={idx}
                    className={`rounded-full py-0.5 ${
                      day === calendarDays.today
                        ? 'bg-brand-600 text-white font-bold'
                        : day
                        ? 'text-forest-800'
                        : ''
                    }`}
                  >
                    {day || ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Today's Tasks Card */}
        <div className="lg:col-span-4 min-w-0 parchment-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800">
              <CheckCircle2 className="h-4 w-4 text-brand-600" />
              <span>Today&apos;s Tasks</span>
            </div>
            <span className="text-xs font-bold text-brand-600">
              {summary.today_tasks.filter((t) => t.status === 'done').length}/{summary.today_tasks.length}
            </span>
          </div>

          {summary.today_tasks.length === 0 ? (
            <EmptyState
              title="No tasks today"
              description="Use Ask StudentOS above or Study Planner to create your schedule."
            />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {summary.today_tasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-xl bg-parchment-100 border border-parchment-300 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={task.status === 'done'}
                      onChange={() =>
                        toggleTaskMutation.mutate({
                          id: task.id,
                          status: task.status === 'done' ? 'pending' : 'done',
                        })
                      }
                      className="h-4 w-4 rounded border-parchment-300 text-brand-600"
                    />
                    <span
                      className={`text-xs font-semibold truncate ${
                        task.status === 'done' ? 'line-through text-slate-400' : 'text-forest-900'
                      }`}
                    >
                      {task.title}
                    </span>
                  </label>
                  <span className="shrink-0 text-[11px] font-bold text-brand-700">
                    {task.duration_min}m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Priority Skill Gaps Card */}
        <div className="lg:col-span-3 min-w-0 parchment-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800 mb-4">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span>Skill Gaps</span>
          </div>

          {summary.weak_skills.length === 0 ? (
            <EmptyState
              title="All clear!"
              description="Run Placement Prep or a Mock Interview to track skill gaps."
            />
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {summary.weak_skills.map((gap) => (
                <div
                  key={gap.id}
                  className="flex items-center justify-between rounded-xl bg-parchment-100 border border-parchment-300 px-3 py-2"
                >
                  <span className="text-xs font-bold text-forest-900 truncate">{gap.skill}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      gap.severity === 'high'
                        ? 'bg-red-100 text-red-800'
                        : gap.severity === 'medium'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-brand-100 text-brand-700'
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

      {/* Bottom Notes Row */}
      <div className="parchment-card rounded-3xl p-5">
        <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800 mb-3">
          <Sparkles className="h-4 w-4 text-brand-600" />
          <span>Study Sanctuary Quick Notes</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="smart-orchid-card rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <p className="font-extrabold text-forest-800">1. Multi-Agent Command</p>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-800 text-white">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="text-forest-700">
              Ask for interview prep + schedule + concept help in one sentence via the top bar.
            </p>
          </div>
          <div className="smart-lavender-card rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <p className="font-extrabold text-forest-800">2. Smart Rescheduling</p>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-800 text-white">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="text-forest-700">
              Missed a study block? Mark it missed in Study Planner and click Reschedule.
            </p>
          </div>
          <div className="smart-butter-card rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <p className="font-extrabold text-forest-800">3. Cited PDF Answers</p>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-800 text-white">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="text-forest-700">
              Upload lecture PDFs in AI Learning for cited answers, quizzes, and flip cards.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
