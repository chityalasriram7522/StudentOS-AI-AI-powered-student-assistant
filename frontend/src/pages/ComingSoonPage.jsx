import { Clock } from 'lucide-react'

export default function ComingSoonPage({ title, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Clock className="h-6 w-6" />
      </div>
      <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 mb-3">
        Coming Soon
      </span>
      <h2 className="text-xl font-bold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
        {description ||
          'This specialized agent is architected in the StudentOS agent registry and will be enabled in an upcoming release.'}
      </p>
    </div>
  )
}
