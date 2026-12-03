import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Award, CheckCircle2, Compass, FolderGit2, GraduationCap, Info, Sparkles } from 'lucide-react'
import apiClient from '../api/client'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

const CAREER_PATHS = [
  'Software Developer',
  'Java Developer',
  'Frontend Developer',
  'Full Stack Developer',
  'Data Analyst',
  'AI/ML Engineer',
  'Generative AI Developer',
  'Cloud Engineer',
]

export default function CareerGuidancePage() {
  const queryClient = useQueryClient()
  const [branch, setBranch] = useState('Computer Science')
  const [year, setYear] = useState('3rd Year')
  const [educationBg, setEducationBg] = useState('B.Tech CSE, completed DSA, DBMS, OS, and Web Basics')
  const [interests, setInterests] = useState('Backend Systems, Generative AI, Cloud')
  const [skills, setSkills] = useState('Java, Python, SQL, React')
  const [goalType, setGoalType] = useState('industry_job')
  const [selectedRoles, setSelectedRoles] = useState([
    'Software Developer',
    'Java Developer',
    'Full Stack Developer',
    'Generative AI Developer',
  ])

  const { data: plan, isLoading, isError, refetch } = useQuery({
    queryKey: ['career-plan'],
    queryFn: async () => (await apiClient.get('/career/plan')).data,
  })

  const adviseMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/career/advise', {
          branch,
          year,
          education_background: educationBg,
          interests: interests.split(',').map((s) => s.trim()).filter(Boolean),
          current_skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
          goal_type: goalType,
          roles_to_compare: selectedRoles.length > 0 ? selectedRoles : CAREER_PATHS.slice(0, 4),
        })
      ).data,
    onSuccess: (data) => {
      queryClient.setQueryData(['career-plan'], data)
      queryClient.invalidateQueries({ queryKey: ['skill-gaps'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const toggleStepMutation = useMutation({
    mutationFn: async ({ planId, stepIndex, done }) =>
      (await apiClient.patch(`/career/plan/${planId}/steps/${stepIndex}`, { done })).data,
    onSuccess: (data) => {
      queryClient.setQueryData(['career-plan'], data)
    },
  })

  const toggleRole = (role) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    )
  }

  if (isLoading) return <LoadingState message="Loading your career guidance plan..." />
  if (isError) return <ErrorState message="Could not load career guidance." onRetry={refetch} />

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Form */}
      <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-20 lg:self-start">
        <div className="parchment-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-forest-800">
            <Compass className="h-4 w-4 text-brand-600" />
            <span>Career Profile &amp; Path Finder</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Branch / Degree</label>
              <input
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Year</label>
              <input
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Educational Background &amp; Coursework</label>
            <textarea
              rows={2}
              value={educationBg}
              onChange={(e) => setEducationBg(e.target.value)}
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
            <label className="block text-xs font-semibold text-slate-600 mb-1">Current Skills</label>
            <input
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Primary Goal</label>
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value)}
              className="w-full rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs"
            >
              <option value="industry_job">Industry Tech Role</option>
              <option value="higher_studies">Higher Studies (MS / MTech)</option>
              <option value="startup">Startup / Product Builder</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Career Paths to Evaluate</label>
            <div className="flex flex-wrap gap-1.5">
              {CAREER_PATHS.map((role) => {
                const active = selectedRoles.includes(role)
                return (
                  <button
                    type="button"
                    key={role}
                    onClick={() => toggleRole(role)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-forest-800 border-parchment-300 hover:bg-parchment-100'
                    }`}
                  >
                    {role}
                  </button>
                )
              })}
            </div>
          </div>

          <button
            onClick={() => adviseMutation.mutate()}
            disabled={adviseMutation.isPending}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {adviseMutation.isPending ? 'Analyzing Career Fit...' : 'Analyze & Build Roadmap'}
          </button>
          {adviseMutation.isError && (
            <ErrorState message={adviseMutation.error?.response?.data?.detail || 'Career guidance failed.'} />
          )}
        </div>
      </div>

      {/* Right Results */}
      <div className="lg:col-span-8 min-w-0 space-y-4">
        {!plan ? (
          <EmptyState
            title="Discover your best-fit career path"
            description="Select from Software Developer, Java Developer, Frontend, Full Stack, Data Analyst, AI/ML Engineer, GenAI Developer, or Cloud Engineer to get a personalized roadmap, projects, and certifications."
          />
        ) : (
          <>
            {/* Recommended Path + Reasoning + Disclaimer */}
            <div className="parchment-card rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-block rounded-full bg-brand-100 px-3 py-0.5 text-[11px] font-bold text-brand-700">
                  Best-Fit Career Path
                </span>
                <span className="text-xs font-extrabold text-forest-800">
                  Prep Progress: {plan.progress_pct}%
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-forest-800">{plan.recommended_path}</h2>
              <p className="text-sm text-slate-700">
                <span className="font-bold text-forest-800">Why this fits you: </span>
                {plan.reasoning}
              </p>
              <div className="rounded-xl bg-parchment-100 border border-parchment-300 p-3 text-xs text-slate-700 flex items-start gap-2">
                <GraduationCap className="h-4 w-4 shrink-0 text-brand-600 mt-0.5" />
                <div>
                  <span className="font-bold text-forest-800">Educational Background Fit: </span>
                  {plan.background_analysis}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
                  <p className="font-bold text-emerald-900 mb-1">Your Strengths</p>
                  <div className="flex flex-wrap gap-1">
                    {plan.strengths.map((s, i) => (
                      <span key={i} className="rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[11px] text-emerald-800 font-semibold">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
                  <p className="font-bold text-amber-900 mb-1">Skill Gaps to Build</p>
                  <div className="flex flex-wrap gap-1">
                    {plan.skill_gaps.map((g, i) => (
                      <span key={i} className="rounded-full bg-white border border-amber-200 px-2 py-0.5 text-[11px] text-amber-900 font-semibold">
                        {g}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-[11px] text-slate-600 flex items-center gap-2">
                <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span>{plan.disclaimer}</span>
              </div>
            </div>

            {/* Interactive Career Prep Roadmap */}
            <div className="parchment-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-forest-800">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  <span>Personalized Learning Roadmap (Track Progress)</span>
                </div>
                <span className="text-xs font-bold text-brand-700">{plan.progress_pct}% complete</span>
              </div>
              <div className="h-2 w-full rounded-full bg-parchment-200 overflow-hidden">
                <div
                  className="h-full bg-brand-600 transition-all"
                  style={{ width: `${plan.progress_pct}%` }}
                />
              </div>
              <div className="space-y-2">
                {plan.roadmap_steps.map((step, idx) => (
                  <label
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-parchment-300 bg-white p-3 cursor-pointer hover:bg-parchment-50"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(step.done)}
                      onChange={() =>
                        toggleStepMutation.mutate({
                          planId: plan.id,
                          stepIndex: idx,
                          done: !step.done,
                        })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-parchment-300 text-brand-600"
                    />
                    <div className="min-w-0">
                      <p className={`text-xs font-bold ${step.done ? 'line-through text-slate-400' : 'text-forest-800'}`}>
                        {step.phase}: {step.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{step.details}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Role Comparisons */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plan.role_comparisons.map((rc, i) => (
                <div key={i} className="parchment-card rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-forest-800">{rc.role}</h3>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800">
                      {rc.fit_score}% Fit
                    </span>
                  </div>
                  {rc.reasoning && <p className="text-xs text-slate-700">{rc.reasoning}</p>}
                  <div className="flex flex-wrap gap-1">
                    {rc.key_skills_needed.map((s, idx) => (
                      <span key={idx} className="rounded-md bg-parchment-200 px-2 py-0.5 text-[11px] font-semibold text-forest-800">
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] space-y-0.5 text-slate-600">
                    {rc.pros.length > 0 && <p><span className="font-bold text-brand-700">Pros:</span> {rc.pros.join('; ')}</p>}
                    {rc.challenges.length > 0 && <p><span className="font-bold text-red-700">Challenges:</span> {rc.challenges.join('; ')}</p>}
                  </div>
                </div>
              ))}
            </div>

            {/* Projects & Certifications */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="parchment-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-forest-800">
                  <FolderGit2 className="h-4 w-4 text-brand-600" />
                  <span>Recommended Skill Projects</span>
                </div>
                {plan.recommended_projects.map((proj, i) => (
                  <div key={i} className="rounded-xl bg-white border border-parchment-300 p-3 space-y-1">
                    <p className="text-xs font-bold text-forest-800">{proj.title}</p>
                    <p className="text-[11px] text-slate-600">{proj.description}</p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {proj.skills_practiced.map((sk, idx) => (
                        <span key={idx} className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="parchment-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-forest-800">
                  <Award className="h-4 w-4 text-amber-600" />
                  <span>Relevant Certifications</span>
                </div>
                {plan.recommended_certifications.map((cert, i) => (
                  <div key={i} className="rounded-xl bg-white border border-parchment-300 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-forest-800">{cert.name}</p>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {cert.level}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-brand-700">{cert.provider}</p>
                    <p className="text-[11px] text-slate-600">{cert.why_relevant}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
