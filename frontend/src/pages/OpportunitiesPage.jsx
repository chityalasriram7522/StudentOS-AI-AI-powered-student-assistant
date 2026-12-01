import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Briefcase, Search, Sparkles } from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState } from '../components/States'

export default function OpportunitiesPage() {
  const [category, setCategory] = useState('all')
  const [skills, setSkills] = useState('Python, Java, React, SQL')
  const [interests, setInterests] = useState('Software Engineering, AI Agents')
  const [location, setLocation] = useState('Remote or India/Global')
  const [data, setData] = useState(null)

  const matchMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/opportunities/match', {
          category,
          skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
          interests: interests.split(',').map((s) => s.trim()).filter(Boolean),
          location_preference: location,
        })
      ).data,
    onSuccess: (res) => setData(res),
  })

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 min-w-0">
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
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All (Internships, Hackathons, Scholarships)</option>
              <option value="internship">Internships</option>
              <option value="hackathon">Hackathons</option>
              <option value="scholarship">Scholarships & Fellowships</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Your Skills</label>
            <input
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Interests</label>
            <input
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Location Preference</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() => matchMutation.mutate()}
            disabled={matchMutation.isPending}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {matchMutation.isPending ? 'Finding Matches...' : 'Find Matching Opportunities'}
          </button>
          {matchMutation.isError && (
            <ErrorState message={matchMutation.error?.response?.data?.detail || 'Opportunity search failed.'} />
          )}
        </div>
      </div>

      <div className="lg:col-span-8 min-w-0 space-y-4">
        {!data ? (
          <EmptyState
            title="Discover curated student programs"
            description="Filter by internships, hackathons, or fellowships to get matched programs, timelines, and preparation checklists."
          />
        ) : (
          <>
            <div className="parchment-card rounded-2xl p-4 text-sm text-forest-800 font-medium">
              {data.summary}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.opportunities.map((op, i) => (
                <div key={i} className="parchment-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-full bg-brand-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-brand-700">
                        {op.category}
                      </span>
                      <h3 className="mt-1 text-sm font-bold text-forest-800">{op.title}</h3>
                      <p className="text-xs text-slate-500">{op.organization} • {op.typical_timeline}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800">
                      {op.fit_score}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{op.why_good_fit}</p>
                  <p className="text-[11px] text-slate-600">
                    <span className="font-bold">Eligibility:</span> {op.eligibility}
                  </p>
                  <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-2.5">
                    <p className="text-[11px] font-bold text-forest-800 mb-1">Prep Checklist:</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                      {op.prep_checklist.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-700">
                    <Search className="h-3 w-3" />
                    <span>Search: &ldquo;{op.search_keywords}&rdquo;</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
