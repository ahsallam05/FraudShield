export default function ReasonList({ reasons }) {
  if (!reasons || reasons.length === 0) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">No specific reasons were returned for this transaction.</p>
  }
  return (
    <ul className="space-y-3">
      {reasons.map((r, i) => {
        const increases = r.direction === 'increases'
        const impact = typeof r.impact === 'number' ? r.impact : null
        return (
          <li key={`${r.feature}-${i}`} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800">
            <span
              aria-hidden="true"
              className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                increases
                  ? 'bg-risk-highbg text-risk-high dark:bg-red-950/70 dark:text-red-300'
                  : 'bg-risk-lowbg text-risk-low dark:bg-green-950/70 dark:text-green-300'
              }`}
            >
              {increases ? '↑' : '↓'}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {r.label || r.feature}
                <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                  {increases ? 'pushes the risk score up' : 'pushes the risk score down'}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Field: <code className="rounded bg-white px-1 py-0.5 ring-1 ring-slate-200 dark:bg-slate-700 dark:ring-slate-600">{r.feature}</code>
                {impact !== null && (
                  <> · Impact: <span className="font-semibold text-slate-700 dark:text-slate-300">{impact.toFixed(3)}</span></>
                )}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
