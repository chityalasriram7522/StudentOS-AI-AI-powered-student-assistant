import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Bot, CalendarClock, CheckCircle2, Flame, Send, Sparkles } from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

export default function DashboardPage() {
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

  if (isLoading) return <LoadingState message="Loading your StudentOS dashboard..." />
  if (isError) return <ErrorState message="Could not load dashboard summary." onRetry={refetch} />

  return (
    <div className="space-y-6">
      {/* Ask StudentOS Command Bar */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-600 to-indigo-700 p-6 text-white shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-5 w-5" />
          <h2 className="text-base font-bold">Ask StudentOS Orchestrator</h2>
        </div>
        <p className="text-xs text-indigo-100 mb-4">
          One command routes across Placement Prep, Study Planner, and Learning Assistant — saving real plans, skill gaps, and quizzes.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!command.trim()) return
            chatMutation.mutate(command.trim())
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="e.g., I have a Java interview next week. I know basic Java but I am weak in DSA. Prepare me."
            className="flex-1 rounded-xl border-0 bg-white/95 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white"
          />
          <button
            type="submit"
            disabled={chatMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {chatMutation.isPending ? 'Orchestrating...' : 'Run'}
          </button>
        </form>

        {chatMutation.isError && (
          <div className="mt-3 rounded-lg bg-red-500/20 border border-red-300/40 px-3 py-2 text-xs text-white">
            {chatMutation.error?.response?.data?.detail || 'Orchestrator request failed.'}
          </div>
        )}
      </div>

      {/* Orchestrator Response Card */}
      {chatResult && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-brand-600" />
              <span className="text-sm font-bold text-slate-900">Orchestrator Response</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chatResult.agents_used?.map((agent) => (
                <span
                  key={agent}
                  className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700"
                >
                  {agent} agent
                </span>
              ))}
            </div>
          </div>
          <div className="whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
            {chatResult.reply}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Study Streak</span>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.streak_days} days</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Plan Completion</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.completion_pct}%</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Upcoming Exam</span>
            <CalendarClock className="h-4 w-4 text-brand-600" />
          </div>
          {summary.upcoming_exam ? (
            <>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {summary.upcoming_exam.days_remaining} days
              </p>
              <p className="text-xs text-slate-500 truncate">{summary.upcoming_exam.title}</p>
            </>
          ) : (
            <p className="mt-2 text-sm font-medium text-slate-400">No exam scheduled</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Weak Skills Tracked</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.weak_skills.length}</p>
          <p className="text-xs text-slate-500">
            {summary.total_documents} PDFs • {summary.total_quizzes_taken} quizzes
          </p>
        </div>
      </div>

      {/* Bottom Grid: Today's Tasks & Weak Skills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Today&apos;s Study Tasks</h3>
          {summary.today_tasks.length === 0 ? (
            <EmptyState
              title="No tasks scheduled for today"
              description="Use the command bar above or Study Planner to generate a schedule."
            />
          ) : (
            <div className="space-y-2">
              {summary.today_tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={task.status === 'done'}
                      onChange={() =>
                        toggleTaskMutation.mutate({
                          id: task.id,
                          status: task.status === 'done' ? 'pending' : 'done',
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-brand-600"
                    />
                    <div>
                      <p className={`text-sm font-medium ${task.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {task.subject} • {task.duration_min} min
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {task.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Priority Skill Gaps</h3>
          {summary.weak_skills.length === 0 ? (
            <EmptyState
              title="No skill gaps flagged"
              description="Run Placement Prep or a Mock Interview to surface skill gaps."
            />
          ) : (
            <div className="space-y-2">
              {summary.weak_skills.map((gap) => (
                <div
                  key={gap.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5"
                >
                  <span className="text-sm font-medium text-slate-800">{gap.skill}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                      gap.severity === 'high'
                        ? 'bg-red-100 text-red-700'
                        : gap.severity === 'medium'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-700'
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
