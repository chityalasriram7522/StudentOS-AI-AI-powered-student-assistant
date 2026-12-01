import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { CheckCircle2, Code2, Cpu, Lightbulb, Sparkles } from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState } from '../components/States'

export default function CodingPracticePage() {
  const [tab, setTab] = useState('problems') // problems | review
  const [topic, setTopic] = useState('Arrays & Hashing')
  const [difficulty, setDifficulty] = useState('medium')
  const [language, setLanguage] = useState('Java')
  const [problemsData, setProblemsData] = useState(null)
  const [revealedHints, setRevealedHints] = useState({})

  const [problemTitle, setProblemTitle] = useState('Two Sum')
  const [code, setCode] = useState(
    'class Solution {\n  public int[] twoSum(int[] nums, int target) {\n    // write your solution\n    return new int[]{};\n  }\n}'
  )
  const [reviewResult, setReviewResult] = useState(null)

  const problemsMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/coding/problems', { topic, difficulty, language, count: 3 })).data,
    onSuccess: (data) => {
      setProblemsData(data)
      setRevealedHints({})
    },
  })

  const reviewMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/coding/review', { language, problem_title: problemTitle, code })).data,
    onSuccess: (data) => setReviewResult(data),
  })

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-xl border border-parchment-300 bg-parchment-50 p-1 shadow-sm">
        <button
          onClick={() => setTab('problems')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'problems' ? 'bg-brand-600 text-white' : 'text-forest-800 hover:bg-parchment-200'
          }`}
        >
          <Code2 className="h-4 w-4" /> DSA Drills
        </button>
        <button
          onClick={() => setTab('review')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'review' ? 'bg-brand-600 text-white' : 'text-forest-800 hover:bg-parchment-200'
          }`}
        >
          <Cpu className="h-4 w-4" /> Code Review & Complexity
        </button>
      </div>

      {tab === 'problems' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 min-w-0">
            <div className="parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-forest-800">Generate DSA Drills</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Topic / Pattern</label>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Language</label>
                  <input
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                onClick={() => problemsMutation.mutate()}
                disabled={problemsMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {problemsMutation.isPending ? 'Generating Drills...' : 'Generate 3 Problems'}
              </button>
              {problemsMutation.isError && (
                <ErrorState message={problemsMutation.error?.response?.data?.detail || 'Failed to generate problems.'} />
              )}
            </div>
          </div>

          <div className="lg:col-span-8 min-w-0 space-y-4">
            {!problemsData ? (
              <EmptyState
                title="Ready for coding practice"
                description="Choose a DSA topic, difficulty, and language on the left to generate tailored drills with progressive hints."
              />
            ) : (
              problemsData.problems.map((p, idx) => (
                <div key={idx} className="parchment-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-forest-800">{p.title}</h3>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                        {p.pattern}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                        {p.difficulty}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{p.problem_statement}</p>
                  <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3 text-xs font-mono text-forest-900 whitespace-pre-wrap">
                    {p.example_io}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-semibold text-brand-700">
                      Target Complexity: {p.expected_complexity}
                    </span>
                    <button
                      onClick={() => setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      className="inline-flex items-center gap-1 text-xs font-bold text-wood-700 hover:underline"
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      {revealedHints[idx] ? 'Hide Hints' : 'Show Hints'}
                    </button>
                  </div>
                  {revealedHints[idx] && (
                    <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 bg-amber-50/70 rounded-xl p-3 border border-amber-200">
                      {p.hints.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 min-w-0">
            <div className="parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-forest-800">Submit Code for AI Mentor Review</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={problemTitle}
                  onChange={(e) => setProblemTitle(e.target.value)}
                  placeholder="Problem name (optional)"
                  className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="Language (Java, Python, C++)"
                  className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <textarea
                rows={10}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl border border-parchment-300 bg-slate-900 p-3 font-mono text-xs text-emerald-100 focus:outline-none"
              />
              <button
                onClick={() => reviewMutation.mutate()}
                disabled={reviewMutation.isPending || code.trim().length < 5}
                className="w-full rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
              >
                {reviewMutation.isPending ? 'Analyzing Complexity & Edge Cases...' : 'Review My Code'}
              </button>
              {reviewMutation.isError && (
                <ErrorState message={reviewMutation.error?.response?.data?.detail || 'Code review failed.'} />
              )}
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0">
            {!reviewResult ? (
              <EmptyState
                title="No code reviewed yet"
                description="Paste your solution on the left to get Big-O complexity, bug checks, and a clean refactor."
              />
            ) : (
              <div className="parchment-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-parchment-300 pb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-brand-600" />
                    <span className="text-sm font-bold text-forest-800">Mentor Feedback</span>
                  </div>
                  <span className="rounded-full bg-brand-100 px-3 py-0.5 text-xs font-extrabold text-brand-700">
                    Score: {reviewResult.score}/10
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
                    <p className="font-bold text-slate-500 uppercase">Time Complexity</p>
                    <p className="mt-1 font-mono font-bold text-forest-800">{reviewResult.time_complexity}</p>
                  </div>
                  <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
                    <p className="font-bold text-slate-500 uppercase">Space Complexity</p>
                    <p className="mt-1 font-mono font-bold text-forest-800">{reviewResult.space_complexity}</p>
                  </div>
                </div>
                {reviewResult.bugs_and_edge_cases.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-red-700 mb-1">Bugs & Edge Cases</p>
                    <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {reviewResult.bugs_and_edge_cases.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {reviewResult.improvements.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-forest-800 mb-1">Improvements</p>
                    <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {reviewResult.improvements.map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold text-forest-800 mb-1">Refactored Solution</p>
                  <pre className="rounded-xl bg-slate-900 p-3 text-xs font-mono text-emerald-100 overflow-x-auto max-h-64">
                    {reviewResult.refactored_code}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
