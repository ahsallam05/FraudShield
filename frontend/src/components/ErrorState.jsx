export default function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  showDevHint = false,
  headingLevel = 3,
}) {
  const Heading = `h${headingLevel}`
  const headingClass =
    headingLevel === 1
      ? 'text-2xl font-bold tracking-tight text-red-800 sm:text-3xl dark:text-red-400'
      : 'text-base font-semibold text-red-800 dark:text-red-400'

  return (
    <div className="card border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20" role="alert">
      <Heading className={headingClass}>{title}</Heading>
      {message && <p className="mt-1 text-sm text-red-700 dark:text-red-300">{message}</p>}
      {showDevHint && import.meta.env.DEV && (
        <p className="mt-2 text-sm text-red-700 dark:text-red-300">
          If this keeps happening, check that the backend is running — the dev server proxies{' '}
          <code>/api</code> to <code>http://localhost:8000</code>.
        </p>
      )}
      {onRetry && (
        <button type="button" className="btn-primary mt-4" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
