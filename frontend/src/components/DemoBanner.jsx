export default function DemoBanner({ isMock }) {
  if (!isMock) return null
  return (
    <div className="bg-amber-100 text-amber-900" role="status">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm sm:px-6 lg:px-8">
        <span className="inline-flex items-center rounded-full bg-amber-200 px-2 py-0.5 text-xs font-bold uppercase tracking-wide">
          Demo model
        </span>
        <span>
          This app is running a <strong>demonstration model</strong> — risk scores come from a
          placeholder predictor, not a trained production model. Scores are risk indicators, not
          verdicts.
        </span>
      </div>
    </div>
  )
}
