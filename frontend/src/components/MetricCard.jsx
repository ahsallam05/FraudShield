export default function MetricCard({ label, value, hint, footnote }) {
  return (
    <div className="card">
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{value ?? '—'}</p>
      {hint && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{hint}</p>}
      {footnote && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{footnote}</p>}
    </div>
  )
}
