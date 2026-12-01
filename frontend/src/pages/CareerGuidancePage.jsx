import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Compass, Sparkles } from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState } from '../components/States'

export default function CareerGuidancePage() {
  const [interests, setInterests] = useState('Backend Systems, Distributed AI')
  const [skills, setSkills] = useState('Java, Python, SQL, React')
  const [goalType, setGoalType] = useState('industry_job')
  const [roles, setRoles] = useState('Backend Engineer, AI/ML Engineer, Full-Stack Developer')
  const [result, setResult] = useState(null)

  const adviseMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/career/advise', {
          interests: interests.split(',').map((s) => s.trim()).filter(Boolean),
          current_skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
          goal_type: goalType,
          roles_to_compare: roles.split(',').map((s) => s.trim()).filter(Boolean),
        })
      ).data,
    onSuccess: (data) => setResult(data),
  })

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 min-w-0">
        <div className="parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-forest-800">
            <Compass className="h-4 w-4 text-brand-600" />
            <span>Career Path Advisor</span>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Your Interests</label>
            <input
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Current Skills</label>
            <input
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Primary Goal</label>
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            >
              <option value="industry_job">Industry Software / AI Job</option>
              <option value="higher_studies">Higher Studies (MS / MTech)</option>
              <option value="startup">Startup / Product Builder</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Roles to Compare</label>
            <input
              value={roles}
              onChange={(e) => setRoles(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() => adviseMutation.mutate()}
            disabled={adviseMutation.isPending}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {adviseMutation.isPending ? 'Evaluating Career Paths...' : 'Compare & Recommend'}
          </button>
          {adviseMutation.isError && (
            <ErrorState message={adviseMutation.error?.response?.data?.detail || 'Career guidance failed.'} />
          )}
        </div>
      </div>

      <div className="lg:col-span-8 min-w-0 space-y-4">
        {!result ? (
          <EmptyState
            title="Compare roles & plan your next 90 days"
            description="Enter your skills, interests, and target roles on the left to get an AI-backed career comparison."
          />
        ) : (
          <>
            <div className="parchment-card rounded-2xl p-5 space-y-2">
              <span className="inline-block rounded-full bg-brand-100 px-3 py-0.5 text-[11px] font-bold text-brand-700">
                Recommended Path
              </span>
              <h2 className="text-lg font-extrabold text-forest-800">{result.recommended_path}</h2>
              <p className="text-sm text-slate-700">{result.rationale}</p>
              <p className="text-xs text-forest-700 bg-parchment-100 border border-parchment-300 rounded-xl p-3 mt-2">
                <span className="font-bold">Higher Studies vs. Job Note:</span> {result.higher_studies_vs_job_note}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.role_comparisons.map((rc, i) => (
                <div key={i} className="parchment-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-forest-800">{rc.role}</h3>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800">
                      {rc.fit_score}% Fit
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {rc.key_skills_needed.map((s, idx) => (
                      <span key={idx} className="rounded-md bg-parchment-200 px-2 py-0.5 text-[11px] font-semibold text-forest-800">
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="text-xs space-y-1 text-slate-700">
                    <p><span className="font-bold text-brand-700">Pros:</span> {rc.pros.join('; ')}</p>
                    <p><span className="font-bold text-red-700">Challenges:</span> {rc.challenges.join('; ')}</p>
                    <p><span className="font-bold text-forest-800">Starter Projects:</span> {rc.entry_projects.join(', ')}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="parchment-card rounded-2xl p-5">
              <h3 className="text-sm font-bold text-forest-800 mb-2">90-Day Action Plan</h3>
              <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-700">
                {result.action_plan_90_days.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
