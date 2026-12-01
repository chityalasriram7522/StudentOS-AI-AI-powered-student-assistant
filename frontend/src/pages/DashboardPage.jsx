import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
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
import apiClient from '../api/client'
import { useAuth } from '../context/AuthContext'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

export default function DashboardPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [command, setCommand] = useState('')
  const [chatResult, setChatResult] = useState(null)

  const { data: summary, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await apiClient.get('/dashboard/summary')).data,
  })

  const chatMutation = useMutation({
    mutationFn: async (message) =>
      (await apiClient.post('/chat', { message, session_id: 'dashboard' })).data,
    onSuccess: (data) => {
      setChatResult(data)
      setCommand('')
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['study-plan'] })
      queryClient.invalidateQueries({ queryKey: ['skill-gaps'] })
    },
  })

  const toggleTaskMutation = useMutation({
    mutationFn: async ({ id, status }) =>
      (await apiClient.patch(`/planner/tasks/${id}`, { status })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['study-plan'] })
    },
  })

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
          <div className="whitespace-pre-wrap text-sm text-forest-900 leading-relaxed">
            {chatResult.reply}
          </div>
        </div>
      )}

      {/* Bento Grid inspired by Sherwood Island */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Overview + Mini Calendar Card */}
        <div className="lg:col-span-5 parchment-card rounded-2xl p-5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800 mb-4">
            <Leaf className="h-4 w-4 text-brand-600" />
            <span>Overview</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Study Rating</p>
                <div className="mt-1 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`h-4 w-4 ${
                        n <= starRating ? 'fill-amber-400 text-amber-500' : 'text-parchment-300'
                      }`}
                    />
                  ))}
                  <span className="ml-1 text-xs font-bold text-forest-800">
                    {summary.completion_pct}%
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Upcoming Exam</p>
                {summary.upcoming_exam ? (
                  <p className="mt-1 text-sm font-extrabold text-forest-800 flex items-center gap-1.5">
                    <CalendarClock className="h-4 w-4 text-brand-600" />
                    {summary.upcoming_exam.days_remaining} days left
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">No exam scheduled</p>
                )}
              </div>

              <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Library</p>
                <p className="mt-1 text-xs font-bold text-forest-800">
                  {summary.total_documents} PDFs • {summary.total_quizzes_taken} Quizzes
                </p>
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
        <div className="lg:col-span-4 parchment-card rounded-2xl p-5">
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
            <div className="space-y-2.5">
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
        <div className="lg:col-span-3 parchment-card rounded-2xl p-5">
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
            <div className="space-y-2">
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
      <div className="parchment-card rounded-2xl p-5">
        <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800 mb-3">
          <Sparkles className="h-4 w-4 text-brand-600" />
          <span>Study Sanctuary Quick Notes</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3.5">
            <p className="font-bold text-forest-800 mb-1">1. Multi-Agent Command</p>
            <p className="text-slate-600">
              Ask for interview prep + schedule + concept help in one sentence via the top bar.
            </p>
          </div>
          <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3.5">
            <p className="font-bold text-forest-800 mb-1">2. Smart Rescheduling</p>
            <p className="text-slate-600">
              Missed a study block? Mark it missed in Study Planner and click Reschedule.
            </p>
          </div>
          <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3.5">
            <p className="font-bold text-forest-800 mb-1">3. Cited PDF Answers</p>
            <p className="text-slate-600">
              Upload lecture PDFs in AI Learning for cited answers, quizzes, and flip cards.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
