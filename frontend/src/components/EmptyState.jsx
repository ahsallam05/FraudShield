import { Link } from 'react-router-dom'

export default function EmptyState({
  title,
  message,
  actionLabel,
  actionTo,
  onAction,
  headingLevel = 3,
}) {
  const Heading = `h${headingLevel}`
  const headingClass =
    headingLevel === 1
      ? 'page-title'
      : headingLevel === 2
        ? 'section-title'
        : 'text-lg font-semibold text-slate-900 dark:text-slate-100'

  return (
    <div className="card mx-auto max-w-xl text-center">
      {title && <Heading className={headingClass}>{title}</Heading>}
      {message && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{message}</p>}
      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn-primary mt-5">
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && !actionTo && (
        <button type="button" className="btn-primary mt-5" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
