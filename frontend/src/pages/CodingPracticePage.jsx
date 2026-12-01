import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Code2,
  Cpu,
  Eye,
  EyeOff,
  HelpCircle,
  History,
  Lightbulb,
  Sparkles,
  XCircle,
} from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

const LANGUAGES = ['Java', 'Python', 'JavaScript', 'SQL']
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced']

const STARTER_SNIPPETS = {
  Java: `import java.util.*;\n\nclass Solution {\n  public int[] solve(int[] nums, int target) {\n    // Write your Java solution here (no spoilers pre-filled!)\n    return new int[] {};\n  }\n}`,
  Python: `def solve(nums, target):\n    # Write your Python solution here\n    pass`,
  JavaScript: `function solve(nums, target) {\n  // Write your JavaScript solution here\n}`,
  SQL: `-- Write your SQL query here\nSELECT * FROM table_name;`,
}

export default function CodingPracticePage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('problems') // problems | review | quiz | history

  // Shared selectors
  const [language, setLanguage] = useState('Java')
  const [difficulty, setDifficulty] = useState('beginner')
  const [topic, setTopic] = useState('Arrays & Hashing')

  // Practice Problems state
  const [problemsData, setProblemsData] = useState(null)
  const [hintStepByIdx, setHintStepByIdx] = useState({})
  const [revealedSolutions, setRevealedSolutions] = useState({})

  // Review / Explain / Hint state
  const [problemTitle, setProblemTitle] = useState('Two Sum')
  const [code, setCode] = useState(STARTER_SNIPPETS.Java)
  const [reviewResult, setReviewResult] = useState(null)
  const [showCorrectedCode, setShowCorrectedCode] = useState(false)
  const [explainResult, setExplainResult] = useState(null)
  const [teacherHint, setTeacherHint] = useState(null)
  const [hintLevel, setHintLevel] = useState(1)

  // Quiz state
  const [quiz, setQuiz] = useState(null)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizResult, setQuizResult] = useState(null)

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang)
    if (Object.values(STARTER_SNIPPETS).includes(code)) {
      setCode(STARTER_SNIPPETS[newLang])
    }
  }

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['coding-history', language],
    queryFn: async () => (await apiClient.get(`/coding/history?language=${language}`)).data,
  })

  const problemsMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/coding/problems', { topic, difficulty, language, count: 3 })).data,
    onSuccess: (data) => {
      setProblemsData(data)
      setHintStepByIdx({})
      setRevealedSolutions({})
    },
  })

  const reviewMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/coding/review', {
          language,
          problem_title: problemTitle,
          topic,
          difficulty,
          code,
        })
      ).data,
    onSuccess: (data) => {
      setReviewResult(data)
      setShowCorrectedCode(Boolean(data.passed))
      setExplainResult(null)
      queryClient.invalidateQueries({ queryKey: ['coding-history'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const explainMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/coding/explain', { language, code })).data,
    onSuccess: (data) => {
      setExplainResult(data)
      setReviewResult(null)
    },
  })

  const hintMutation = useMutation({
    mutationFn: async (lvl) =>
      (
        await apiClient.post('/coding/hint', {
          language,
          problem_title: problemTitle || topic,
          current_code: code,
          hint_level: lvl,
        })
      ).data,
    onSuccess: (data) => setTeacherHint(data),
  })

  const quizMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/coding/quiz', { language, topic, difficulty, num_questions: 5 })).data,
    onSuccess: (data) => {
      setQuiz(data)
      setQuizAnswers({})
      setQuizResult(null)
    },
  })

  const attemptMutation = useMutation({
    mutationFn: async ({ quiz_id, answers }) =>
      (await apiClient.post(`/learning/quiz/${quiz_id}/attempt`, { answers })).data,
    onSuccess: (data) => {
      setQuizResult(data)
      queryClient.invalidateQueries({ queryKey: ['progress'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  return (
    <div className="space-y-5">
      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-parchment-300 bg-parchment-50 p-1 shadow-sm gap-1">
          {[
            { id: 'problems', label: 'Practice Problems', icon: Code2 },
            { id: 'review', label: 'Review, Debug & Explain', icon: Cpu },
            { id: 'quiz', label: 'Coding Quiz', icon: HelpCircle },
            { id: 'history', label: 'History & Weaknesses', icon: History },
          ].map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                  tab === item.id ? 'bg-brand-600 text-white' : 'text-forest-800 hover:bg-parchment-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            )
          })}
        </div>
        <span className="text-[11px] font-semibold text-forest-700 bg-brand-100 border border-brand-200 rounded-full px-3 py-1">
          Static Analysis Teacher • Java, Python, JS & SQL
        </span>
      </div>

      {/* TAB 1: Practice Problems */}
      {tab === 'problems' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 min-w-0">
            <div className="parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-forest-800">Generate Guided Exercises</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Language</label>
                <select
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm capitalize"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Topic / Concept</label>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Loops, Recursion, SQL Joins, Promises..."
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                onClick={() => problemsMutation.mutate()}
                disabled={problemsMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {problemsMutation.isPending ? 'Preparing Exercises...' : 'Generate 3 Exercises'}
              </button>
              {problemsMutation.isError && (
                <ErrorState message={problemsMutation.error?.response?.data?.detail || 'Failed to generate problems.'} />
              )}
            </div>
          </div>

          <div className="lg:col-span-8 min-w-0 space-y-4">
            {!problemsData ? (
              <EmptyState
                title="Learn by solving step by step"
                description="Pick Java, Python, JavaScript, or SQL and a level. Hints appear before any full solution."
              />
            ) : (
              problemsData.problems.map((p, idx) => {
                const shownHints = hintStepByIdx[idx] || 0
                const solOpen = Boolean(revealedSolutions[idx])
                return (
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
                        Target: {p.expected_complexity}
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          onClick={() =>
                            setHintStepByIdx((prev) => ({
                              ...prev,
                              [idx]: Math.min((p.hints || []).length, (prev[idx] || 0) + 1),
                            }))
                          }
                          disabled={shownHints >= (p.hints || []).length}
                          className="inline-flex items-center gap-1 text-xs font-bold text-wood-700 hover:underline disabled:opacity-40"
                        >
                          <Lightbulb className="h-3.5 w-3.5" />
                          {shownHints === 0 ? 'Need a Hint?' : `Next Hint (${shownHints}/${(p.hints || []).length})`}
                        </button>
                        <button
                          onClick={() => {
                            setProblemTitle(p.title)
                            setCode(STARTER_SNIPPETS[language])
                            setReviewResult(null)
                            setExplainResult(null)
                            setTeacherHint(null)
                            setShowCorrectedCode(false)
                            setTab('review')
                          }}
                          className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-700"
                        >
                          Write &amp; Submit Solution
                        </button>
                        {p.solution_code && (
                          <button
                            onClick={() => setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                          >
                            {solOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            {solOpen ? 'Hide Solution' : 'Reveal Solution'}
                          </button>
                        )}
                      </div>
                    </div>

                    {shownHints > 0 && (
                      <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 bg-amber-50/80 rounded-xl p-3 border border-amber-200">
                        {p.hints.slice(0, shownHints).map((h, i) => (
                          <li key={i}><span className="font-bold">Hint {i + 1}:</span> {h}</li>
                        ))}
                      </ul>
                    )}

                    {solOpen && p.solution_code && (
                      <pre className="rounded-xl bg-slate-900 p-3 text-xs font-mono text-emerald-100 overflow-x-auto whitespace-pre">
                        {p.solution_code}
                      </pre>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Submit, Review, Debug & Line-by-Line Explain */}
      {tab === 'review' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 min-w-0">
            <div className="parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-forest-800">Code Editor (Static Teacher Review)</h2>
                <span className="text-[11px] text-slate-500">Analyzed safely — never executed</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={problemTitle}
                  onChange={(e) => setProblemTitle(e.target.value)}
                  placeholder="Problem name"
                  className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
                <select
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm capitalize"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={12}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                className="w-full rounded-xl border border-parchment-300 bg-slate-900 p-3 font-mono text-xs text-emerald-100 focus:outline-none leading-relaxed"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={() => reviewMutation.mutate()}
                  disabled={reviewMutation.isPending || code.trim().length < 5}
                  className="rounded-xl bg-forest-800 px-3 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
                >
                  {reviewMutation.isPending ? 'Evaluating...' : 'Evaluate & Debug'}
                </button>
                <button
                  onClick={() => explainMutation.mutate()}
                  disabled={explainMutation.isPending || code.trim().length < 3}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-brand-600 bg-brand-50 px-3 py-2.5 text-xs font-bold text-brand-700 hover:bg-brand-100 disabled:opacity-50"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {explainMutation.isPending ? 'Explaining...' : 'Explain Line-by-Line'}
                </button>
                <button
                  onClick={() => {
                    const nextLvl = teacherHint ? Math.min(3, hintLevel + 1) : 1
                    setHintLevel(nextLvl)
                    hintMutation.mutate(nextLvl)
                  }}
                  disabled={hintMutation.isPending}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {hintMutation.isPending ? 'Thinking...' : `Teacher Hint (${hintLevel}/3)`}
                </button>
              </div>

              {teacherHint && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-1.5 text-xs">
                  <p className="font-bold text-amber-900">Teacher Hint (Level {hintLevel}/3 — no spoiler!)</p>
                  <p className="text-slate-800">{teacherHint.hint}</p>
                  <p className="font-mono text-[11px] bg-white border border-amber-200 rounded-lg p-2 text-slate-700 whitespace-pre-wrap">
                    {teacherHint.mini_example}
                  </p>
                  <p className="italic text-amber-900">Think about: {teacherHint.guiding_question}</p>
                </div>
              )}

              {(reviewMutation.isError || explainMutation.isError || hintMutation.isError) && (
                <ErrorState message="Could not analyze code. Please try again." />
              )}
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0">
            {explainResult ? (
              <div className="parchment-card rounded-2xl p-5 space-y-4 max-h-[620px] overflow-y-auto">
                <h3 className="text-sm font-bold text-forest-800">Line-by-Line Explanation</h3>
                <p className="text-xs text-slate-700 bg-parchment-100 rounded-xl p-3 border border-parchment-300">
                  {explainResult.overview}
                </p>
                <div className="space-y-2">
                  {explainResult.line_by_line.map((line, i) => (
                    <div key={i} className="rounded-xl border border-parchment-300 bg-white p-2.5 text-xs space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-forest-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          L{line.line_number}
                        </span>
                        <code className="font-mono text-[11px] text-brand-700 truncate">{line.code_snippet}</code>
                      </div>
                      <p className="text-slate-700">{line.explanation}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-brand-50 border border-brand-200 p-3 text-xs text-forest-900">
                  <span className="font-bold">Example &amp; Expected Output:</span> {explainResult.example_walkthrough}
                </div>
              </div>
            ) : !reviewResult ? (
              <EmptyState
                title="Ready for teacher feedback"
                description="Click Evaluate & Debug for syntax/logical error diagnosis, line-by-line review, and corrected code — or ask for a Teacher Hint first."
              />
            ) : (
              <div className="parchment-card rounded-2xl p-5 space-y-4 max-h-[620px] overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-parchment-300 pb-3">
                  <div className="flex items-center gap-2">
                    {reviewResult.passed ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-600" />
                    )}
                    <span className="text-sm font-bold text-forest-800">
                      {reviewResult.passed ? 'Solution Accepted' : 'Needs Fixes'}
                    </span>
                  </div>
                  <span className="rounded-full bg-brand-100 px-3 py-0.5 text-xs font-extrabold text-brand-700">
                    Score: {reviewResult.score}/10
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
                    <p className="font-bold text-slate-500 uppercase">Time Complexity</p>
                    <p className="mt-1 font-mono font-bold text-forest-800">{reviewResult.time_complexity}</p>
                  </div>
                  <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3">
                    <p className="font-bold text-slate-500 uppercase">Space Complexity</p>
                    <p className="mt-1 font-mono font-bold text-forest-800">{reviewResult.space_complexity}</p>
                  </div>
                </div>

                {reviewResult.syntax_errors?.length > 0 && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-1.5 text-xs">
                    <p className="font-bold text-red-800">Syntax Errors &amp; Why They Occurred</p>
                    {reviewResult.syntax_errors.map((e, i) => (
                      <div key={i}>
                        <p className="font-semibold text-red-700">• {e.issue}</p>
                        <p className="text-slate-700 pl-3">Why: {e.why_it_occurred}</p>
                      </div>
                    ))}
                  </div>
                )}

                {reviewResult.logical_errors?.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1.5 text-xs">
                    <p className="font-bold text-amber-900">Logical Errors &amp; Why They Occurred</p>
                    {reviewResult.logical_errors.map((e, i) => (
                      <div key={i}>
                        <p className="font-semibold text-amber-800">• {e.issue}</p>
                        <p className="text-slate-700 pl-3">Why: {e.why_it_occurred}</p>
                      </div>
                    ))}
                  </div>
                )}

                {reviewResult.expected_output_trace && (
                  <div className="rounded-xl bg-brand-50 border border-brand-200 p-3 text-xs text-forest-900">
                    <span className="font-bold">Example &amp; Expected Output:</span> {reviewResult.expected_output_trace}
                  </div>
                )}

                {reviewResult.line_by_line?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-forest-800 mb-1.5">Line-by-Line Walkthrough</p>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {reviewResult.line_by_line.map((line, i) => (
                        <div key={i} className="rounded-lg border border-parchment-300 bg-white px-2.5 py-1.5 text-xs">
                          <span className="font-mono font-bold text-brand-700 mr-2">L{line.line_number}:</span>
                          <span className="text-slate-700">{line.explanation}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {reviewResult.repeated_mistakes?.length > 0 && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2 text-xs">
                    <p className="font-bold text-red-900">
                      Repeated Mistake Detected — Targeted Practice Generated
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {reviewResult.repeated_mistakes.map((rm, i) => (
                        <span key={i} className="rounded-full bg-white border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
                          {rm.weakness} ({rm.count}x)
                        </span>
                      ))}
                    </div>
                    {reviewResult.targeted_exercises?.map((ex, i) => (
                      <div key={i} className="rounded-lg bg-white border border-red-200 p-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-forest-800">{ex.title}</p>
                          <p className="text-[11px] text-slate-600">{ex.reason}</p>
                        </div>
                        <button
                          onClick={() => {
                            setTopic(ex.target_weakness)
                            setDifficulty(ex.difficulty)
                            setTab('problems')
                          }}
                          className="shrink-0 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Practice
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-bold text-forest-800">
                      {reviewResult.passed ? 'Suggested Refactored Code' : 'Try fixing with hints first'}
                    </p>
                    <button
                      onClick={() => setShowCorrectedCode((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline"
                    >
                      {showCorrectedCode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showCorrectedCode ? 'Hide Corrected Code' : 'Still Stuck? Reveal Corrected Code'}
                    </button>
                  </div>
                  {showCorrectedCode ? (
                    <pre className="rounded-xl bg-slate-900 p-3 text-xs font-mono text-emerald-100 overflow-x-auto whitespace-pre max-h-64">
                      {reviewResult.refactored_code}
                    </pre>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                      Your teacher hid the corrected code so you can try fixing it using the error explanation above or clicking <strong>Teacher Hint</strong>.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Coding Quiz */}
      {tab === 'quiz' && (
        <div className="parchment-card rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm capitalize"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Topic</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <button
              onClick={() => quizMutation.mutate()}
              disabled={quizMutation.isPending}
              className="rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
            >
              {quizMutation.isPending ? 'Generating Quiz...' : 'Generate 5-Question Quiz'}
            </button>
          </div>

          {!quiz ? (
            <EmptyState
              title="Test your programming concepts"
              description="Generate a 5-question quiz in Java, Python, JavaScript, or SQL to track mastery."
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-forest-800">{quiz.title}</h3>
                {quizResult && (
                  <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
                    Score: {quizResult.score}% ({quizResult.correct_count}/{quizResult.total_questions})
                  </span>
                )}
              </div>
              {quiz.questions.map((q, idx) => {
                const res = quizResult?.results?.find((r) => r.question_id === q.id)
                return (
                  <div key={q.id} className="rounded-xl border border-parchment-300 bg-white p-4">
                    <p className="text-sm font-semibold text-forest-900 mb-2">
                      {idx + 1}. {q.question}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => {
                        const selected = quizAnswers[String(q.id)] === optIdx
                        return (
                          <label
                            key={optIdx}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                              selected ? 'border-brand-500 bg-brand-50' : 'border-parchment-300 hover:bg-parchment-50'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`cq_${q.id}`}
                              checked={selected}
                              onChange={() => setQuizAnswers((p) => ({ ...p, [String(q.id)]: optIdx }))}
                              disabled={Boolean(quizResult)}
                            />
                            <span>{opt}</span>
                          </label>
                        )
                      })}
                    </div>
                    {res && (
                      <div
                        className={`mt-2.5 flex items-start gap-2 rounded-lg p-2 text-xs ${
                          res.is_correct ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
                        }`}
                      >
                        {res.is_correct ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0" />
                        )}
                        <span>{res.explanation}</span>
                      </div>
                    )}
                  </div>
                )
              })}
              {!quizResult && (
                <button
                  onClick={() => attemptMutation.mutate({ quiz_id: quiz.id, answers: quizAnswers })}
                  disabled={attemptMutation.isPending}
                  className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700"
                >
                  {attemptMutation.isPending ? 'Submitting...' : 'Submit Quiz'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Problem-Solving History & Weakness Recommendations */}
      {tab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 min-w-0 parchment-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-forest-800">Problem-Solving History</h2>
            {historyLoading ? (
              <LoadingState message="Loading submissions..." />
            ) : !historyData?.submissions?.length ? (
              <EmptyState
                title="No submissions yet"
                description="Submit a solution in the Review, Debug & Explain tab to track your scores and progress."
              />
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {historyData.submissions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-parchment-300 bg-white px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-forest-800 truncate">{s.problem_title}</p>
                      <p className="text-xs text-slate-500">
                        {s.language} • {s.difficulty} {s.weakness_tag ? `• Focus: ${s.weakness_tag}` : ''}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">{s.feedback_summary}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        s.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {s.score}/10
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 min-w-0 parchment-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-forest-800">Recommended Exercises for Weaknesses</h2>
            {historyData?.repeated_mistakes?.length > 0 && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 space-y-1">
                <p className="text-[11px] font-bold text-red-900">Repeated Mistakes Detected:</p>
                <div className="flex flex-wrap gap-1.5">
                  {historyData.repeated_mistakes.map((rm, i) => (
                    <span key={i} className="rounded-full bg-white border border-red-200 px-2 py-0.5 text-[11px] font-bold text-red-800">
                      {rm.weakness} ({rm.count}x)
                    </span>
                  ))}
                </div>
              </div>
            )}
            {historyData?.weaknesses?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {historyData.weaknesses.map((w, i) => (
                  <span key={i} className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
                    {w}
                  </span>
                ))}
              </div>
            )}
            {!historyData?.recommendations?.length ? (
              <EmptyState
                title="No tailored exercises yet"
                description="Once you submit code for review, exercises targeting your weak areas will appear here."
              />
            ) : (
              <div className="space-y-2.5">
                {historyData.recommendations.map((rec, i) => (
                  <div key={i} className="rounded-xl border border-parchment-300 bg-white p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-forest-800">{rec.title}</p>
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                        {rec.difficulty}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{rec.reason}</p>
                    <button
                      onClick={() => {
                        setTopic(rec.target_weakness)
                        setDifficulty(rec.difficulty)
                        setTab('problems')
                      }}
                      className="text-[11px] font-bold text-brand-600 hover:underline"
                    >
                      Practice {rec.target_weakness} →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
