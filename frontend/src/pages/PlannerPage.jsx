import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, CheckSquare, List, RefreshCw, Sparkles, Upload } from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

export default function PlannerPage() {
  const queryClient = useQueryClient()
  const [syllabusTitle, setSyllabusTitle] = useState('Semester Syllabus')
  const [syllabusText, setSyllabusText] = useState('')
  const [examDate, setExamDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 14)
    return d.toISOString().slice(0, 10)
  })
  const [dailyHours, setDailyHours] = useState(4)
  const [planTitle, setPlanTitle] = useState('Exam Prep Plan')
  const [viewMode, setViewMode] = useState('list') // list | calendar
  const [rescheduleMsg, setRescheduleMsg] = useState('')

  const { data: topics = [], isLoading: topicsLoading } = useQuery({
    queryKey: ['topics'],
    queryFn: async () => (await apiClient.get('/planner/topics')).data,
  })

  const {
    data: plan,
    isLoading: planLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['study-plan'],
    queryFn: async () => (await apiClient.get('/planner/plan')).data,
  })

  const syllabusMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/planner/syllabus', { title: syllabusTitle, raw_text: syllabusText })).data,
    onSuccess: () => {
      setSyllabusText('')
      queryClient.invalidateQueries({ queryKey: ['topics'] })
    },
  })

  const syllabusPdfMutation = useMutation({
    mutationFn: async (file) => {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('title', syllabusTitle)
      return (await apiClient.post('/planner/syllabus/pdf', fd)).data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['topics'] }),
  })

  const generateMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/planner/generate', {
          title: planTitle,
          exam_date: examDate,
          daily_hours: Number(dailyHours),
        })
      ).data,
    onSuccess: () => {
      setRescheduleMsg('')
      queryClient.invalidateQueries({ queryKey: ['study-plan'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const taskMutation = useMutation({
    mutationFn: async ({ id, status }) => (await apiClient.patch(`/planner/tasks/${id}`, { status })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-plan'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const rescheduleMutation = useMutation({
    mutationFn: async () => (await apiClient.post('/planner/reschedule')).data,
    onSuccess: (data) => {
      setRescheduleMsg(
        data.warning
          ? `Rescheduled ${data.rescheduled_count} task(s). Warning: ${data.warning}`
          : `Successfully rescheduled ${data.rescheduled_count} missed task(s).`
      )
      queryClient.invalidateQueries({ queryKey: ['study-plan'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const groupedByDate = useMemo(() => {
    if (!plan?.tasks) return {}
    return plan.tasks.reduce((acc, task) => {
      acc[task.date] = acc[task.date] || []
      acc[task.date].push(task)
      return acc
    }, {})
  }, [plan])

  if (topicsLoading || planLoading) return <LoadingState message="Loading your study planner..." />
  if (isError) return <ErrorState message="Could not load study plan." onRetry={refetch} />

  const missedCount = plan?.tasks?.filter((t) => t.status === 'missed').length || 0

  return (
    <div className="space-y-6">
      {/* Top Grid: Syllabus Upload & Plan Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">1. Upload Syllabus</h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              Upload PDF
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && syllabusPdfMutation.mutate(e.target.files[0])}
              />
            </label>
          </div>
          <input
            type="text"
            value={syllabusTitle}
            onChange={(e) => setSyllabusTitle(e.target.value)}
            placeholder="Syllabus title"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
          <textarea
            rows={4}
            value={syllabusText}
            onChange={(e) => setSyllabusText(e.target.value)}
            placeholder="Paste subjects and topics (e.g., Operating Systems: Scheduling, Deadlocks, Virtual Memory; DBMS: Normalization, B+ Trees...)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">{topics.length} extracted topics ready</span>
            <button
              onClick={() => syllabusMutation.mutate()}
              disabled={syllabusMutation.isPending || syllabusText.trim().length < 10}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {syllabusMutation.isPending ? 'Parsing...' : 'Parse Syllabus'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">2. Generate Deterministic Study Plan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">Plan Title</label>
              <input
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Exam Date</label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Hours / Day</label>
              <input
                type="number"
                min="0.5"
                max="16"
                step="0.5"
                value={dailyHours}
                onChange={(e) => setDailyHours(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          {generateMutation.isError && (
            <p className="text-xs text-red-600">
              {generateMutation.error?.response?.data?.detail || 'Failed to generate plan.'}
            </p>
          )}
          <div className="flex justify-end pt-2">
            <button
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending || topics.length === 0}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {generateMutation.isPending ? 'Generating...' : 'Generate Plan'}
            </button>
          </div>
        </div>
      </div>

      {/* Active Plan */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">{plan ? plan.title : 'Your Schedule'}</h2>
            {plan && (
              <p className="text-xs text-slate-500">
                Exam: {plan.exam_date} • {plan.daily_hours} hrs/day • {plan.tasks.length} tasks
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {plan && (
              <button
                onClick={() => rescheduleMutation.mutate()}
                disabled={rescheduleMutation.isPending || missedCount === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reschedule missed ({missedCount})
              </button>
            )}
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5">
              <button
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'list' ? 'bg-brand-600 text-white' : 'text-slate-600'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'calendar' ? 'bg-brand-600 text-white' : 'text-slate-600'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" /> Calendar
              </button>
            </div>
          </div>
        </div>

        {rescheduleMsg && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            {rescheduleMsg}
          </div>
        )}

        {!plan || plan.tasks.length === 0 ? (
          <EmptyState
            title="No study plan yet"
            description="Upload your syllabus above, set your exam date and daily hours, and click Generate Plan."
          />
        ) : viewMode === 'list' ? (
          <div className="space-y-2">
            {plan.tasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={task.status === 'done'}
                    onChange={() =>
                      taskMutation.mutate({
                        id: task.id,
                        status: task.status === 'done' ? 'pending' : 'done',
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        task.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {task.date} • {task.subject} • {task.duration_min} min •{' '}
                      <span className="uppercase">{task.task_type}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      task.status === 'done'
                        ? 'bg-emerald-100 text-emerald-700'
                        : task.status === 'missed'
                        ? 'bg-red-100 text-red-700'
                        : task.status === 'rescheduled'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {task.status}
                  </span>
                  {task.status === 'pending' && (
                    <button
                      onClick={() => taskMutation.mutate({ id: task.id, status: 'missed' })}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Mark missed
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Object.entries(groupedByDate).map(([day, dayTasks]) => (
              <div key={day} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <p className="text-xs font-bold text-slate-700 border-b border-slate-200 pb-1">{day}</p>
                {dayTasks.map((t) => (
                  <div key={t.id} className="rounded-lg bg-white border border-slate-200 p-2 text-xs">
                    <div className="flex items-start justify-between gap-1">
                      <span className={t.status === 'done' ? 'line-through text-slate-400 font-medium' : 'font-medium text-slate-800'}>
                        {t.title}
                      </span>
                      <button
                        onClick={() =>
                          taskMutation.mutate({
                            id: t.id,
                            status: t.status === 'done' ? 'pending' : 'done',
                          })
                        }
                        title="Toggle done"
                      >
                        <CheckSquare className={`h-3.5 w-3.5 ${t.status === 'done' ? 'text-emerald-600' : 'text-slate-400'}`} />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{t.duration_min}m • {t.status}</p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
