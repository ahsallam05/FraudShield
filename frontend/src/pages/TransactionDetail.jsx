import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { loadBatches, setRowLabel, storageIsPersistent } from '../lib/batchStore.js'
import { formatRowError } from '../lib/errors.js'
import RiskBadge from '../components/RiskBadge.jsx'
import ReasonList from '../components/ReasonList.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MarkButtons from '../components/MarkButtons.jsx'
import StorageWarning from '../components/StorageWarning.jsx'

// One transaction from a saved batch in this browser (IndexedDB). The batch is
// selected with ?batch=<id> so links keep working after other batches are
// saved; without that parameter the newest batch is used.
//
// Shows the predicted band, and the user's own mark (fraud / legitimate) when
// they have marked the row — a batch CSV usually has no isFraud column, so
// there is no true label to show. Only the fields the backend returned for the
// row are shown (about 20 fields); never all 435 dataset columns.
export default function TransactionDetail() {
  const { index } = useParams()
  const [searchParams] = useSearchParams()
  const requestedBatch = searchParams.get('batch')

  const [batch, setBatch] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [persistent, setPersistent] = useState(true)
  const [markError, setMarkError] = useState(null)

  useEffect(() => {
    let cancelled = false
    loadBatches()
      .then((list) => {
        if (cancelled) return
        const next = requestedBatch
          ? list.find((b) => String(b.id) === requestedBatch) || null
          : list[0] || null
        setBatch(next)
        setPersistent(storageIsPersistent())
        setLoaded(true)
      })
      .catch(() => {
        if (cancelled) return
        setBatch(null)
        setPersistent(storageIsPersistent())
        setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [requestedBatch])

  const row = batch?.results?.find((r) => String(r.row_index) === String(index))
  const detailQuery = batch ? `?batch=${encodeURIComponent(batch.id)}` : ''

  async function handleMark(label) {
    if (!batch || !row) return
    const updated = await setRowLabel(batch.id, row.row_index, label)
    if (updated) {
      setBatch(updated)
      setMarkError(null)
    } else {
      setMarkError('Could not save your mark. Browser storage is unavailable.')
    }
    setPersistent(storageIsPersistent())
  }

  if (!loaded) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Transaction</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Loading saved results…</p>
      </div>
    )
  }

  if (!batch) {
    return (
      <div className="space-y-6">
        <EmptyState
          headingLevel={1}
          title="Batch not found"
          message="This saved batch is no longer in this browser. Choose another batch from Results."
          actionLabel="Go to results"
          actionTo="/results"
        />
      </div>
    )
  }

  if (!row) {
    return (
      <div className="space-y-6">
        <EmptyState
          headingLevel={1}
          title="Transaction not found"
          message="This row is not in the selected batch."
          actionLabel="Back to results"
          actionTo={`/results${detailQuery}`}
        />
      </div>
    )
  }

  const tx = row.transaction || {}
  const position = batch.results.findIndex((r) => String(r.row_index) === String(row.row_index))
  const previous = position > 0 ? batch.results[position - 1] : null
  const next = position >= 0 && position < batch.results.length - 1 ? batch.results[position + 1] : null
  const bandLabel = row.risk_band ? row.risk_band[0].toUpperCase() + row.risk_band.slice(1) : '—'
  const markLabel = row.user_label === 'fraud' ? 'Fraud' : row.user_label === 'legitimate' ? 'Legitimate' : null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Transaction {row.row_index + 1}</h1>
        <p className="page-subtitle">
          {batch.filename} · Risk level: {bandLabel}
          {markLabel ? ` · You marked: ${markLabel}` : ''}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <Link to={`/results${detailQuery}`}>← Back to results</Link>
          <nav aria-label="Transaction navigation" className="flex flex-wrap items-center gap-3 text-sm">
            {previous ? (
              <Link
                to={`/transaction/${previous.row_index}${detailQuery}`}
                className="font-semibold"
              >
                ← Previous row
              </Link>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">← Previous row</span>
            )}
            <span className="text-slate-600 dark:text-slate-400">Row {position + 1} of {batch.results.length}</span>
            {next ? (
              <Link
                to={`/transaction/${next.row_index}${detailQuery}`}
                className="font-semibold"
              >
                Next row →
              </Link>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">Next row →</span>
            )}
          </nav>
        </div>
      </div>

      {!persistent && (
        <StorageWarning>
          This batch and any marks will be lost when you reload. Free up browser storage and try
          again to save permanently.
        </StorageWarning>
      )}

      <section className="card" aria-labelledby="score-heading">
        <h2 id="score-heading" className="section-title">Score</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <p className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {typeof row.score === 'number' ? row.score.toFixed(3) : '—'}
          </p>
          {row.error ? (
            <span className="text-sm font-semibold text-red-700 dark:text-red-400">{formatRowError(row.error)}</span>
          ) : (
            <RiskBadge band={row.risk_band} size="lg" />
          )}
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Risk bands: High ≥ 0.161, Medium ≥ 0.048, otherwise Low. The score is a ranking of risk,
          not a probability of fraud.
        </p>
      </section>

      <section className="card" aria-labelledby="mark-heading">
        <h2 id="mark-heading" className="section-title">Your mark</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          The batch file has no true fraud label, so this is your own judgement. It is stored
          in this browser only, is never sent to the backend, and does not change the score.
        </p>
        {markError && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-200">
            {markError}
          </p>
        )}
        <div className="mt-3">
          <MarkButtons value={row.user_label ?? null} onChange={handleMark} />
        </div>
      </section>

      <section className="card" aria-labelledby="reasons-heading">
        <h2 id="reasons-heading" className="section-title">Top reasons</h2>
        <div className="mt-3">
          <ReasonList reasons={row.top_reasons} />
        </div>
      </section>

      <section className="card" aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="section-title">Transaction fields</h2>
        {Object.keys(tx).length === 0 ? (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No transaction fields were returned for this row.</p>
        ) : (
          <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {Object.entries(tx).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-slate-100 py-1.5 text-sm dark:border-slate-800">
                <dt className="font-mono text-[13px] text-slate-500 dark:text-slate-400">{k}</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">{String(v)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  )
}
