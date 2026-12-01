import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Award, MessageSquare, Send, Sparkles, Target } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

export default function PlacementPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('roadmap') // roadmap | interview

  // Roadmap form
  const [targetRole, setTargetRole] = useState('Java Backend Engineer')
  const [skillsText, setSkillsText] = useState('Java, SQL')
  const [weakText, setWeakText] = useState('DSA, Dynamic Programming')
  const [days, setDays] = useState(14)
  const [roadmap, setRoadmap] = useState(null)

  // Mock interview state
  const [mockTopic, setMockTopic] = useState('Java & DSA')
  const [difficulty, setDifficulty] = useState('medium')
  const [activeSession, setActiveSession] = useState(null)
  const [answerText, setAnswerText] = useState('')

  const { data: skillGaps = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['skill-gaps'],
    queryFn: async () => (await apiClient.get('/placement/skill-gaps')).data,
  })

  const roadmapMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/placement/roadmap', {
          target_role: targetRole,
          current_skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
          weak_areas: weakText.split(',').map((s) => s.trim()).filter(Boolean),
          days: Number(days),
        })
      ).data,
    onSuccess: (data) => {
      setRoadmap(data)
      queryClient.invalidateQueries({ queryKey: ['skill-gaps'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const startMockMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/placement/mock/start', {
          role: targetRole,
          topic: mockTopic,
          difficulty,
        })
      ).data,
    onSuccess: (data) => setActiveSession(data),
  })

  const answerMockMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post(`/placement/mock/${activeSession.id}/answer`, {
          answer: answerText,
        })
      ).data,
    onSuccess: (data) => {
      setAnswerText('')
      setActiveSession((prev) => {
        if (!prev) return prev
        const updatedTurns = prev.turns.map((t) =>
          t.id === data.evaluated_turn.id ? data.evaluated_turn : t
        )
        if (data.next_turn) updatedTurns.push(data.next_turn)
        return { ...prev, turns: updatedTurns }
      })
    },
  })

  const finishMockMutation = useMutation({
    mutationFn: async () => (await apiClient.post(`/placement/mock/${activeSession.id}/finish`)).data,
    onSuccess: (data) => {
      setActiveSession(data)
      queryClient.invalidateQueries({ queryKey: ['skill-gaps'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  if (isLoading) return <LoadingState message="Loading placement prep..." />
  if (isError) return <ErrorState message="Failed to load placement data." onRetry={refetch} />

  const gapChartData = skillGaps.slice(0, 8).map((g) => ({
    name: g.skill.length > 14 ? `${g.skill.slice(0, 14)}…` : g.skill,
    weight: g.severity === 'high' ? 3 : g.severity === 'medium' ? 2 : 1,
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setTab('roadmap')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'roadmap' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Target className="h-4 w-4" /> Roadmap & Skill Gaps
          </button>
          <button
            onClick={() => setTab('interview')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'interview' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="h-4 w-4" /> Mock Interview
          </button>
        </div>
      </div>

      {tab === 'roadmap' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">Generate Placement Roadmap</h2>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Target Role</label>
                <input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Current Skills (comma-separated)</label>
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Weak Areas</label>
                <input
                  value={weakText}
                  onChange={(e) => setWeakText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Prep Days</label>
                <input
                  type="number"
                  min="3"
                  max="180"
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                onClick={() => roadmapMutation.mutate()}
                disabled={roadmapMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {roadmapMutation.isPending ? 'Building Roadmap...' : 'Build Roadmap'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Tracked Skill Gaps</h3>
              {skillGaps.length === 0 ? (
                <EmptyState title="No skill gaps yet" description="Generate a roadmap or finish a mock interview." />
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={gapChartData}>
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 3]} ticks={[1, 2, 3]} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="weight" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-8">
            {!roadmap ? (
              <EmptyState
                title="No roadmap generated yet"
                description="Fill in your target role and weak areas on the left to generate a milestone roadmap with DSA practice problems."
              />
            ) : (
              <div className="space-y-4">
                {roadmap.milestones.map((m, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-600">{m.phase}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mb-2">{m.focus}</h3>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                      {m.tasks.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                    {m.practice_problems?.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <p className="text-xs font-semibold text-slate-600 mb-1">DSA Practice Problems:</p>
                        <div className="flex flex-wrap gap-1.5">
                          {m.practice_problems.map((p, i) => (
                            <span key={i} className="rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          {!activeSession ? (
            <div className="max-w-lg mx-auto space-y-4 py-4">
              <h2 className="text-lg font-bold text-slate-900">Start Stateful Mock Interview</h2>
              <p className="text-sm text-slate-500">
                Answer one question at a time. Each response is scored 0–10 with feedback, an ideal answer, and a tailored follow-up.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Topic</label>
                  <input
                    value={mockTopic}
                    onChange={(e) => setMockTopic(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>
              <button
                onClick={() => startMockMutation.mutate()}
                disabled={startMockMutation.isPending}
                className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                {startMockMutation.isPending ? 'Starting Interview...' : 'Start Mock Interview'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {activeSession.role} • {activeSession.topic}
                  </h2>
                  <p className="text-xs text-slate-500 uppercase">Status: {activeSession.status}</p>
                </div>
                {activeSession.status === 'active' ? (
                  <button
                    onClick={() => finishMockMutation.mutate()}
                    disabled={finishMockMutation.isPending}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    {finishMockMutation.isPending ? 'Generating Report...' : 'Finish & Get Report'}
                  </button>
                ) : (
                  <button
                    onClick={() => setActiveSession(null)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    New Interview
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {activeSession.turns.map((turn) => (
                  <div key={turn.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <p className="text-xs font-bold text-brand-600">Question {turn.turn_number}</p>
                    <p className="text-sm font-medium text-slate-900">{turn.question}</p>
                    {turn.answer && (
                      <div className="mt-2 space-y-2 border-t border-slate-200 pt-2">
                        <p className="text-sm text-slate-700">
                          <span className="font-semibold">Your Answer:</span> {turn.answer}
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                            Score: {turn.score}/10
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold">Feedback:</span> {turn.feedback}
                        </p>
                        <p className="text-xs text-emerald-700 bg-emerald-50 rounded-lg p-2">
                          <span className="font-semibold">Ideal Answer:</span> {turn.ideal_answer}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {activeSession.status === 'active' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!answerText.trim()) return
                    answerMockMutation.mutate()
                  }}
                  className="flex gap-2 pt-2"
                >
                  <textarea
                    rows={2}
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="Type your interview answer..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={answerMockMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {answerMockMutation.isPending ? 'Scoring...' : 'Send'}
                  </button>
                </form>
              )}

              {activeSession.report && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-emerald-700" />
                    <h3 className="text-sm font-bold text-emerald-900">
                      Final Interview Report • Overall Score: {activeSession.overall_score}/10
                    </h3>
                  </div>
                  <p className="text-sm text-slate-700">{activeSession.report.summary}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-800 mb-1">Strengths</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                        {activeSession.report.strengths?.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-red-800 mb-1">Weaknesses</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                        {activeSession.report.weaknesses?.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
