import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Award, BookOpen, CheckCircle2, Clock } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

export default function ProgressPage() {
  const [showAllGaps, setShowAllGaps] = useState(false)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['progress'],
    queryFn: async () => (await apiClient.get('/progress')).data,
  })

  if (isLoading) return <LoadingState message="Loading your learning progress..." />
  if (isError) return <ErrorState message="Failed to load progress analytics." onRetry={refetch} />

  const totalCompletedHrs = data.study_hours_by_day.reduce((acc, d) => acc + (d.hours || 0), 0).toFixed(1)
  const totalPlannedHrs = data.study_hours_by_day.reduce((acc, d) => acc + (d.planned_hours || 0), 0).toFixed(1)
  const avgQuizScore = data.quiz_scores_over_time.length
    ? Math.round(
        data.quiz_scores_over_time.reduce((acc, q) => acc + q.score, 0) / data.quiz_scores_over_time.length
      )
    : 0
  const highGapsCount = data.skill_gaps.filter((g) => g.severity === 'high').length
  const masteredTopicsCount = data.topic_mastery.filter((t) => t.mastery >= 70).length

  const displayedGaps = showAllGaps ? data.skill_gaps : data.skill_gaps.slice(0, 6)

  return (
    <div className="space-y-5">
      {/* Top 4 Student-Friendly KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="parchment-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Study Hours Done</span>
            <Clock className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-forest-800">{totalCompletedHrs}h</p>
          <p className="text-[11px] text-slate-500">of {totalPlannedHrs}h scheduled</p>
        </div>

        <div className="parchment-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Average Quiz Score</span>
            <Award className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-forest-800">{avgQuizScore}%</p>
          <p className="text-[11px] text-slate-500">
            across {data.quiz_scores_over_time.length} quiz attempt(s)
          </p>
        </div>

        <div className="parchment-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>High-Priority Gaps</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-forest-800">{highGapsCount}</p>
          <p className="text-[11px] text-slate-500">{data.skill_gaps.length} total gaps tracked</p>
        </div>

        <div className="parchment-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Topics Mastered</span>
            <CheckCircle2 className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-forest-800">
            {masteredTopicsCount}/{data.topic_mastery.length}
          </p>
          <p className="text-[11px] text-slate-500">Target: 70%+ quiz score</p>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Study Hours Planned vs Completed */}
        <div className="min-w-0 parchment-card rounded-2xl p-4 sm:p-5 space-y-2">
          <div>
            <h2 className="text-sm font-bold text-forest-800">Daily Study Hours (Planned vs Completed)</h2>
            <p className="text-xs text-slate-500">
              Check off tasks in Study Planner to turn light green planned hours into dark green completed hours.
            </p>
          </div>
          {data.study_hours_by_day.length === 0 ? (
            <EmptyState
              title="No study schedule yet"
              description="Create a schedule in Study Planner to track planned and completed hours."
            />
          ) : (
            <div className="h-64 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.study_hours_by_day}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3dbc3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#213728' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#213728' }} unit="h" />
                  <Tooltip
                    formatter={(val, name) => [`${val} hrs`, name === 'hours' ? 'Completed' : 'Planned']}
                  />
                  <Legend formatter={(v) => (v === 'hours' ? 'Completed' : 'Planned')} />
                  <Bar dataKey="planned_hours" fill="#c5dab4" stroke="#213728" strokeWidth={1.5} radius={[12, 12, 0, 0]} />
                  <Bar dataKey="hours" fill="#355e40" stroke="#213728" strokeWidth={1.5} radius={[12, 12, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 2. Quiz Scores Over Time */}
        <div className="min-w-0 parchment-card rounded-2xl p-4 sm:p-5 space-y-2">
          <div>
            <h2 className="text-sm font-bold text-forest-800">Quiz Scores Over Time (%)</h2>
            <p className="text-xs text-slate-500">
              Aim above the dashed 70% mastery line across AI Learning and Coding Practice quizzes.
            </p>
          </div>
          {data.quiz_scores_over_time.length === 0 ? (
            <EmptyState
              title="No quiz attempts yet"
              description="Take a quiz in AI Learning or Coding Practice to track your score progress."
            />
          ) : (
            <div className="h-64 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.quiz_scores_over_time}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3dbc3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#213728' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#213728' }} unit="%" />
                  <Tooltip formatter={(val) => [`${val}%`, 'Quiz Score']} />
                  <ReferenceLine y={70} stroke="#b88758" strokeDasharray="4 4" label={{ value: '70% Goal', fontSize: 10, fill: '#754d29' }} />
                  <Line type="monotone" dataKey="score" stroke="#355e40" strokeWidth={3} dot={{ r: 5, fill: '#4c7a56' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 3. Readable Skill Gaps List */}
        <div className="min-w-0 parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-forest-800">Skills to Focus On</h2>
              <p className="text-xs text-slate-500">Sorted from highest priority to lowest — no overlapping labels.</p>
            </div>
            {data.skill_gaps.length > 6 && (
              <button
                onClick={() => setShowAllGaps((v) => !v)}
                className="text-xs font-bold text-brand-600 hover:underline shrink-0"
              >
                {showAllGaps ? 'Show Top 6' : `Show All (${data.skill_gaps.length})`}
              </button>
            )}
          </div>

          {data.skill_gaps.length === 0 ? (
            <EmptyState
              title="No skill gaps flagged"
              description="Take a mock interview, coding review, or career check to spot weak areas."
            />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {displayedGaps.map((g, idx) => {
                const isHigh = g.severity === 'high'
                const isMed = g.severity === 'medium'
                const barWidth = isHigh ? '100%' : isMed ? '66%' : '33%'
                return (
                  <div key={idx} className="rounded-xl border border-parchment-300 bg-white p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-forest-800">{g.skill}</span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          isHigh
                            ? 'bg-red-100 text-red-800'
                            : isMed
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-brand-100 text-brand-700'
                        }`}
                      >
                        {g.severity} priority
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-parchment-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isHigh ? 'bg-red-500' : isMed ? 'bg-amber-500' : 'bg-brand-500'
                        }`}
                        style={{ width: barWidth }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* 4. Readable Topic Mastery Progress */}
        <div className="min-w-0 parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-forest-800">Topic Mastery Progress</h2>
            <p className="text-xs text-slate-500">
              Your quiz scores automatically update mastery for each study topic.
            </p>
          </div>
          {data.topic_mastery.length === 0 ? (
            <EmptyState
              title="No topics tracked yet"
              description="Upload a syllabus or create a study plan to start tracking topic mastery."
            />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.topic_mastery.map((t, idx) => {
                const pct = Math.round(t.mastery || 0)
                const statusLabel = pct >= 70 ? 'Mastered' : pct > 0 ? 'In Progress' : 'Needs Quiz'
                const badgeCls =
                  pct >= 70
                    ? 'bg-emerald-100 text-emerald-800'
                    : pct > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
                return (
                  <div key={idx} className="rounded-xl border border-parchment-300 bg-white p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-2">
                        <BookOpen className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                        <span className="text-xs font-bold text-forest-800 truncate">{t.topic}</span>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                        {pct > 0 ? `${pct}% • ${statusLabel}` : statusLabel}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-parchment-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${pct >= 70 ? 'bg-emerald-500' : 'bg-brand-600'}`}
                        style={{ width: `${Math.max(pct, 4)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
