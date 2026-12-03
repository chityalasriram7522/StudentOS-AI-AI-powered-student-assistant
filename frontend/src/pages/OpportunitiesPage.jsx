import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bookmark,
  BookmarkCheck,
  Briefcase,
  ExternalLink,
  Info,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

export default function OpportunitiesPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('discover') // discover | saved
  const [statusFilter, setStatusFilter] = useState('all')

  const [category, setCategory] = useState('all')
  const [qualifications, setQualifications] = useState('B.Tech Computer Science, 3rd Year')
  const [skills, setSkills] = useState('Python, Java, React, SQL')
  const [interests, setInterests] = useState('Software Engineering, AI Agents')
  const [location, setLocation] = useState('Remote or India/Global')
  const [data, setData] = useState(null)

  const { data: saved = [], isLoading: savedLoading } = useQuery({
    queryKey: ['saved-opportunities'],
    queryFn: async () => (await apiClient.get('/opportunities/saved')).data,
  })

  const matchMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/opportunities/match', {
          category,
          qualifications,
          skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
          interests: interests.split(',').map((s) => s.trim()).filter(Boolean),
          location_preference: location,
        })
      ).data,
    onSuccess: (res) => setData(res),
  })

  const saveMutation = useMutation({
    mutationFn: async (payload) => (await apiClient.post('/opportunities/saved', payload)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-opportunities'] }),
  })

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }) =>
      (await apiClient.patch(`/opportunities/saved/${id}`, { status })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-opportunities'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id) => await apiClient.delete(`/opportunities/saved/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-opportunities'] }),
  })

  const savedTitles = new Set(saved.map((s) => s.title))
  const filteredSaved = statusFilter === 'all' ? saved : saved.filter((s) => s.status === statusFilter)

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-parchment-300 bg-parchment-50 p-1 shadow-sm gap-1">
          <button
            onClick={() => setTab('discover')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'discover' ? 'bg-brand-600 text-white' : 'text-forest-800 hover:bg-parchment-200'
            }`}
          >
            <Search className="h-3.5 w-3.5" /> Discover Opportunities
          </button>
          <button
            onClick={() => setTab('saved')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'saved' ? 'bg-brand-600 text-white' : 'text-forest-800 hover:bg-parchment-200'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" /> Saved Tracker ({saved.length})
          </button>
        </div>
      </div>

      {tab === 'discover' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-20 lg:self-start">
            <div className="parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-forest-800">
                <Briefcase className="h-4 w-4 text-brand-600" />
                <span>Opportunity Matcher</span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="all">All (Internships, Hackathons, Scholarships)</option>
                  <option value="internship">Internships &amp; Fellowships</option>
                  <option value="hackathon">Hackathons</option>
                  <option value="scholarship">Scholarships</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Qualifications &amp; Degree</label>
                <input
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Your Skills</label>
                <input
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Interests</label>
                <input
                  value={interests}
                  onChange={(e) => setInterests(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Location Preference</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <button
                onClick={() => matchMutation.mutate()}
                disabled={matchMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {matchMutation.isPending ? 'Searching Verified Portals...' : 'Find Matching Opportunities'}
              </button>
              {matchMutation.isError && (
                <ErrorState message={matchMutation.error?.response?.data?.detail || 'Opportunity search failed.'} />
              )}
            </div>
          </div>

          <div className="lg:col-span-8 min-w-0 space-y-5">
            {!data ? (
              <EmptyState
                title="Discover verified student opportunities"
                description="Verified official portals & live listings are always shown separately from AI-generated search recommendations — with zero fabricated deadlines."
              />
            ) : (
              <>
                {/* Live Search Status / Limitation Notice */}
                {data.limitation_notice && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
                    <Info className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                    <div>
                      <p className="font-bold">Live Search Notice</p>
                      <p className="mt-0.5">{data.limitation_notice}</p>
                    </div>
                  </div>
                )}

                {/* Verified Opportunities Section */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span>Verified Official Portals &amp; Sources ({data.verified_opportunities.length})</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.verified_opportunities.map((op, i) => {
                      const isSaved = savedTitles.has(op.title)
                      return (
                        <div key={i} className="parchment-card rounded-2xl p-4 space-y-2.5 flex flex-col justify-between">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    {op.verification_status === 'verified_live' ? 'Verified Live' : 'Verified Official Portal'}
                                  </span>
                                  <span className="rounded-full bg-parchment-200 px-2 py-0.5 text-[10px] font-bold uppercase text-forest-800">
                                    {op.category}
                                  </span>
                                </div>
                                <h3 className="mt-1.5 text-sm font-bold text-forest-800">{op.title}</h3>
                                <p className="text-xs text-slate-500">{op.organization}</p>
                              </div>
                              <span className="shrink-0 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-extrabold text-brand-700">
                                {op.fit_score}%
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-700">
                              <span className="font-bold">Deadline:</span> {op.deadline}
                            </p>
                            <p className="text-[11px] text-slate-700">
                              <span className="font-bold">Eligibility:</span> {op.eligibility}
                            </p>
                            <p className="text-[11px] text-brand-700 font-medium">{op.eligibility_match_summary}</p>

                            <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-2.5">
                              <p className="text-[11px] font-bold text-forest-800 mb-1">Application Checklist:</p>
                              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                                {op.application_checklist.map((step, idx) => (
                                  <li key={idx}>{step}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-parchment-200">
                            {op.source_url && (
                              <a
                                href={op.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline"
                              >
                                Official Source <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <button
                              onClick={() =>
                                saveMutation.mutate({
                                  title: op.title,
                                  category: op.category,
                                  organization: op.organization,
                                  source_url: op.source_url,
                                  verification_status: op.verification_status,
                                  deadline: op.deadline,
                                  eligibility: op.eligibility,
                                  checklist: op.application_checklist,
                                  status: 'pending',
                                })
                              }
                              disabled={isSaved || saveMutation.isPending}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                                isSaved
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-forest-800 text-white hover:bg-forest-700'
                              }`}
                            >
                              {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                              {isSaved ? 'Saved' : 'Save & Track'}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* AI Search Recommendations (Explicitly Labeled) */}
                {data.ai_recommendations?.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-forest-800">
                      <Sparkles className="h-4 w-4 text-amber-600" />
                      <span>AI-Generated Search Recommendations (Verify Live Openings Yourself)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {data.ai_recommendations.map((rec, i) => (
                        <div key={i} className="parchment-card rounded-2xl p-4 space-y-2 border-amber-200">
                          <span className="inline-block rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            AI Recommendation
                          </span>
                          <h4 className="text-xs font-bold text-forest-800">{rec.title}</h4>
                          <p className="text-[11px] text-slate-600">{rec.why_good_fit}</p>
                          <p className="text-[11px] text-slate-700">
                            <span className="font-bold">Targets:</span> {rec.target_organizations}
                          </p>
                          <div className="rounded-lg bg-parchment-100 border border-parchment-300 p-2 text-[11px] font-mono text-brand-700">
                            Query: &ldquo;{rec.search_query}&rdquo;
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                            {rec.prep_checklist.map((step, idx) => (
                              <li key={idx}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        /* Saved Opportunities Tracker */
        <div className="parchment-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-forest-800">Saved Applications Tracker</h2>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'pending', 'applied', 'rejected'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3 py-1 text-xs font-bold capitalize border ${
                    statusFilter === st
                      ? 'bg-forest-800 text-white border-forest-800'
                      : 'bg-white text-forest-800 border-parchment-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {savedLoading ? (
            <LoadingState message="Loading saved applications..." />
          ) : filteredSaved.length === 0 ? (
            <EmptyState
              title="No saved opportunities"
              description="Discover verified opportunities and click 'Save & Track' to track pending, applied, or rejected applications."
            />
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredSaved.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-parchment-300 bg-white p-4 flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {item.verification_status === 'verified_live' ? 'Verified Live' : 'Verified Portal'}
                      </span>
                      <span className="text-xs font-bold uppercase text-slate-500">{item.category}</span>
                    </div>
                    <h3 className="text-sm font-bold text-forest-800">{item.title}</h3>
                    <p className="text-xs text-slate-600">
                      {item.organization} • Deadline: {item.deadline}
                    </p>
                    {item.source_url && (
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline"
                      >
                        Open Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={item.status}
                      onChange={(e) => statusMutation.mutate({ id: item.id, status: e.target.value })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                        item.status === 'applied'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : item.status === 'rejected'
                          ? 'bg-red-50 border-red-300 text-red-800'
                          : 'bg-amber-50 border-amber-300 text-amber-800'
                      }`}
                    >
                      <option value="pending">Pending</option>
                      <option value="applied">Applied</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <button
                      onClick={() => deleteMutation.mutate(item.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
