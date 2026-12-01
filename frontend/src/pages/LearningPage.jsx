import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  CheckCircle2,
  FileText,
  HelpCircle,
  Layers,
  Lightbulb,
  MessageSquare,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

const TABS = [
  { id: 'summary', label: 'Summary', icon: FileText },
  { id: 'notes', label: 'Notes', icon: BookOpen },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'explain', label: 'Explain Topic', icon: Lightbulb },
  { id: 'ask', label: 'Ask (RAG)', icon: MessageSquare },
]

export default function LearningPage() {
  const queryClient = useQueryClient()
  const [selectedDocId, setSelectedDocId] = useState(null)
  const [activeTab, setActiveTab] = useState('summary')
  const [uploadError, setUploadError] = useState('')

  // Summary chapter filter & Explain state
  const [chapterFocus, setChapterFocus] = useState('')
  const [explainTopic, setExplainTopic] = useState('')
  const [explainLevel, setExplainLevel] = useState('beginner')
  const [explainResult, setExplainResult] = useState(null)

  // Ask state
  const [question, setQuestion] = useState('')
  const [askHistory, setAskHistory] = useState([])

  // Quiz state
  const [quiz, setQuiz] = useState(null)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizResult, setQuizResult] = useState(null)

  // Flashcards state
  const [flashcards, setFlashcards] = useState([])
  const [flippedIds, setFlippedIds] = useState({})

  const { data: docs = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => (await apiClient.get('/learning/documents')).data,
  })

  const selectedDoc = docs.find((d) => d.id === selectedDocId) || docs[0] || null

  const uploadMutation = useMutation({
    mutationFn: async (file) => {
      const formData = new FormData()
      formData.append('file', file)
      const { data } = await apiClient.post('/learning/documents', formData)
      return data
    },
    onSuccess: (doc) => {
      setUploadError('')
      setSelectedDocId(doc.id)
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
    onError: (err) => {
      setUploadError(err.response?.data?.detail || 'Failed to upload PDF.')
    },
  })

  const summaryMutation = useMutation({
    mutationFn: async ({ document_id, mode, chapter }) =>
      (await apiClient.post('/learning/summary', { document_id, mode, chapter: chapter || null })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents'] }),
  })

  const explainMutation = useMutation({
    mutationFn: async ({ topic, document_id, level }) =>
      (await apiClient.post('/learning/explain', { topic, document_id, level })).data,
    onSuccess: (data) => setExplainResult(data),
  })

  const quizMutation = useMutation({
    mutationFn: async ({ document_id }) =>
      (await apiClient.post('/learning/quiz', { document_id, num_questions: 5 })).data,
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

  const flashcardsMutation = useMutation({
    mutationFn: async ({ document_id }) =>
      (await apiClient.post('/learning/flashcards', { document_id, count: 8 })).data,
    onSuccess: (data) => {
      setFlashcards(data)
      setFlippedIds({})
    },
  })

  const askMutation = useMutation({
    mutationFn: async ({ question, document_id }) =>
      (await apiClient.post('/learning/ask', { question, document_id, top_k: 4 })).data,
    onSuccess: (data, vars) => {
      setAskHistory((prev) => [...prev, { question: vars.question, ...data }])
      setQuestion('')
    },
  })

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const lower = file.name.toLowerCase()
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx') && !lower.endsWith('.txt')) {
      setUploadError('Please select a valid PDF, DOCX, or TXT file.')
      return
    }
    uploadMutation.mutate(file)
  }

  if (isLoading) return <LoadingState message="Loading your study materials..." />
  if (isError) return <ErrorState message="Could not load documents." onRetry={refetch} />

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left column: Upload & Document List */}
      <div className="lg:col-span-4 min-w-0 space-y-4">
        <div className="parchment-card rounded-2xl p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Upload Study Material (PDF, DOCX, TXT)</h2>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 hover:border-brand-500 hover:bg-brand-50/30 transition-colors">
            <Upload className="h-6 w-6 text-brand-600 mb-2" />
            <span className="text-xs font-medium text-slate-700 text-center">
              {uploadMutation.isPending ? 'Extracting, chunking & indexing...' : 'Click to upload PDF, DOCX, or TXT (max 10MB)'}
            </span>
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="hidden"
              disabled={uploadMutation.isPending}
            />
          </label>
          {uploadError && <p className="mt-2 text-xs text-red-600">{uploadError}</p>}
        </div>

        <div className="parchment-card rounded-2xl p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Your Documents ({docs.length})</h2>
          {docs.length === 0 ? (
            <EmptyState title="No PDFs yet" description="Upload lecture slides or notes to generate summaries, quizzes, and RAG answers." />
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {docs.map((doc) => {
                const active = selectedDoc?.id === doc.id
                return (
                  <button
                    key={doc.id}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors ${
                      active
                        ? 'border-brand-500 bg-brand-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-medium text-slate-900 truncate">{doc.filename}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {doc.page_count} pages • {doc.chunk_count} chunks
                    </p>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right column: Workspace Tabs */}
      <div className="lg:col-span-8 min-w-0">
        {!selectedDoc ? (
          <EmptyState
            title="Select or upload a document"
            description="Choose a PDF from the left panel to summarize, study flashcards, take quizzes, or ask cited questions."
          />
        ) : (
          <div className="parchment-card rounded-2xl overflow-hidden">
            <div className="border-b border-parchment-300 px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">{selectedDoc.filename}</h2>
                <p className="text-xs text-slate-500">
                  {selectedDoc.page_count} pages • Indexed in ChromaDB
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {TABS.map((t) => {
                  const Icon = t.icon
                  const active = activeTab === t.id
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        active ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {t.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="p-5">
              {(activeTab === 'summary' || activeTab === 'notes') && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h3 className="text-sm font-semibold text-slate-800">
                      {activeTab === 'summary' ? 'Chapter / Document Summary' : 'Structured Study Notes'}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={chapterFocus}
                        onChange={(e) => setChapterFocus(e.target.value)}
                        placeholder="Optional chapter/topic focus"
                        className="rounded-lg border border-parchment-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        onClick={() =>
                          summaryMutation.mutate({
                            document_id: selectedDoc.id,
                            mode: 'both',
                            chapter: chapterFocus.trim(),
                          })
                        }
                        disabled={summaryMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {summaryMutation.isPending ? 'Generating...' : 'Generate Summary & Notes'}
                      </button>
                    </div>
                  </div>
                  {summaryMutation.isError && (
                    <ErrorState message={summaryMutation.error?.response?.data?.detail || 'Generation failed.'} />
                  )}
                  {activeTab === 'summary' ? (
                    selectedDoc.summary ? (
                      <div className="prose prose-sm max-w-none whitespace-pre-wrap text-slate-700">
                        {selectedDoc.summary}
                      </div>
                    ) : (
                      <EmptyState title="No summary yet" description="Click Generate Summary & Notes above." />
                    )
                  ) : selectedDoc.notes ? (
                    <div className="prose prose-sm max-w-none whitespace-pre-wrap text-slate-700">
                      {selectedDoc.notes}
                    </div>
                  ) : (
                    <EmptyState title="No study notes yet" description="Click Generate Summary & Notes above." />
                  )}
                </div>
              )}

              {activeTab === 'quiz' && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-slate-800">Practice Quiz</h3>
                    <button
                      onClick={() => quizMutation.mutate({ document_id: selectedDoc.id })}
                      disabled={quizMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {quizMutation.isPending ? 'Creating Quiz...' : 'Generate 5-Question Quiz'}
                    </button>
                  </div>

                  {!quiz ? (
                    <EmptyState title="No active quiz" description="Generate a multiple-choice quiz from this PDF." />
                  ) : (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-slate-900">{quiz.title}</h4>
                        {quizResult && (
                          <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
                            Score: {quizResult.score}% ({quizResult.correct_count}/{quizResult.total_questions})
                          </span>
                        )}
                      </div>
                      {quiz.questions.map((q, idx) => {
                        const res = quizResult?.results?.find((r) => r.question_id === q.id)
                        return (
                          <div key={q.id} className="rounded-lg border border-slate-200 p-4">
                            <p className="text-sm font-medium text-slate-900 mb-3">
                              {idx + 1}. {q.question}
                            </p>
                            <div className="space-y-2">
                              {q.options.map((opt, optIdx) => {
                                const selected = quizAnswers[String(q.id)] === optIdx
                                return (
                                  <label
                                    key={optIdx}
                                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm cursor-pointer ${
                                      selected ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`q_${q.id}`}
                                      checked={selected}
                                      onChange={() =>
                                        setQuizAnswers((prev) => ({ ...prev, [String(q.id)]: optIdx }))
                                      }
                                      disabled={Boolean(quizResult)}
                                    />
                                    <span>{opt}</span>
                                  </label>
                                )
                              })}
                            </div>
                            {res && (
                              <div
                                className={`mt-3 flex items-start gap-2 rounded-lg p-2.5 text-xs ${
                                  res.is_correct ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
                                }`}
                              >
                                {res.is_correct ? (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                                ) : (
                                  <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                )}
                                <div>
                                  <span className="font-semibold">
                                    {res.is_correct ? 'Correct!' : `Incorrect (Correct option #${res.correct_option + 1})`}
                                  </span>{' '}
                                  {res.explanation}
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                      {!quizResult && (
                        <button
                          onClick={() => attemptMutation.mutate({ quiz_id: quiz.id, answers: quizAnswers })}
                          disabled={attemptMutation.isPending}
                          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                        >
                          {attemptMutation.isPending ? 'Submitting...' : 'Submit Answers'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'flashcards' && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-slate-800">Flip Flashcards</h3>
                    <button
                      onClick={() => flashcardsMutation.mutate({ document_id: selectedDoc.id })}
                      disabled={flashcardsMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {flashcardsMutation.isPending ? 'Generating...' : 'Generate Flashcards'}
                    </button>
                  </div>
                  {flashcards.length === 0 ? (
                    <EmptyState title="No flashcards yet" description="Click Generate Flashcards to create interactive flip cards." />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {flashcards.map((card) => {
                        const flipped = Boolean(flippedIds[card.id])
                        return (
                          <button
                            key={card.id}
                            onClick={() => setFlippedIds((p) => ({ ...p, [card.id]: !p[card.id] }))}
                            className={`text-left rounded-xl border p-4 min-h-[130px] transition-all ${
                              flipped
                                ? 'border-brand-500 bg-brand-50/70'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              {flipped ? 'Answer (click to flip)' : 'Question (click to flip)'}
                            </span>
                            <p className="mt-2 text-sm font-medium text-slate-800">
                              {flipped ? card.back : card.front}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'explain' && (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (!explainTopic.trim()) return
                      explainMutation.mutate({
                        topic: explainTopic.trim(),
                        document_id: selectedDoc.id,
                        level: explainLevel,
                      })
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      value={explainTopic}
                      onChange={(e) => setExplainTopic(e.target.value)}
                      placeholder="Enter a difficult topic (e.g. QuickSort, Deadlocks, Normalization)..."
                      className="flex-1 rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                    />
                    <select
                      value={explainLevel}
                      onChange={(e) => setExplainLevel(e.target.value)}
                      className="rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm capitalize"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                    </select>
                    <button
                      type="submit"
                      disabled={explainMutation.isPending}
                      className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {explainMutation.isPending ? 'Explaining...' : 'Explain Simply'}
                    </button>
                  </form>

                  {!explainResult ? (
                    <EmptyState
                      title="Beginner-friendly concept explainer"
                      description="Breaks down tough topics with simple analogies and examples, grounded in your document when available."
                    />
                  ) : (
                    <div className="rounded-xl border border-parchment-300 bg-white p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-forest-800">{explainResult.topic}</h4>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            explainResult.grounded_in_document
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {explainResult.grounded_in_document ? 'Grounded in Material' : 'General Beginner Guide'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap">{explainResult.explanation}</p>
                      {explainResult.citations?.length > 0 && (
                        <div className="pt-2 border-t border-parchment-200 flex flex-wrap gap-2">
                          {explainResult.citations.map((c, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center rounded-md bg-parchment-100 border border-parchment-300 px-2 py-1 text-[11px] text-forest-800"
                            >
                              {c.filename} • {c.section || `p.${c.page}`}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'ask' && (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (!question.trim()) return
                      askMutation.mutate({ question: question.trim(), document_id: selectedDoc.id })
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ask a question grounded in this PDF, DOCX, or TXT..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={askMutation.isPending}
                      className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {askMutation.isPending ? 'Searching...' : 'Ask'}
                    </button>
                  </form>

                  {askHistory.length === 0 ? (
                    <EmptyState
                      title="Ask your study material"
                      description="Answers include page/section citations, or state 'not found in your materials' if absent."
                    />
                  ) : (
                    <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                      {askHistory.map((item, i) => (
                        <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-500">Q: {item.question}</p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                item.found ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.found ? 'Grounded in Material' : 'Not in Material'}
                            </span>
                          </div>
                          <p className="text-sm text-slate-800 whitespace-pre-wrap">{item.answer}</p>
                          {item.citations?.length > 0 && (
                            <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
                              {item.citations.map((c, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center rounded-md bg-white border border-slate-200 px-2 py-1 text-[11px] text-slate-600"
                                >
                                  {c.filename} • {c.section || `p.${c.page}`} (chunk {c.chunk_index}, sim {c.score})
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
