export default function Loading({ message = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12" role="status" aria-live="polite">
      <span
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600 dark:border-brand-800 dark:border-t-brand-400"
      />
      <p className="text-sm text-slate-600 dark:text-slate-400">{message}</p>
    </div>
  )
}
