export default function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="card border-red-200 bg-red-50" role="alert">
      <h3 className="text-base font-semibold text-red-800">{title}</h3>
      {message && <p className="mt-1 text-sm text-red-700">{message}</p>}
      <p className="mt-2 text-sm text-red-700">
        If the problem persists, check that the backend is running (the dev server proxies{' '}
        <code>/api</code> to <code>http://localhost:8000</code>) and try again.
      </p>
      {onRetry && (
        <button type="button" className="btn-primary mt-4" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
