const BAND_STYLES = {
  low: 'badge-low',
  medium: 'badge-medium',
  high: 'badge-high',
}

const BAND_LABELS = {
  low: 'Low risk',
  medium: 'Medium risk',
  high: 'High risk',
}

export default function RiskBadge({ band, size = 'md' }) {
  const key = String(band || '').toLowerCase()
  const style = BAND_STYLES[key] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  const label = BAND_LABELS[key] || 'Unknown risk'
  const sizing = size === 'lg' ? 'px-4 py-1.5 text-base' : 'px-2.5 py-0.5 text-xs'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${style} ${sizing}`}>
      <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-current" />
      {label}
    </span>
  )
}
