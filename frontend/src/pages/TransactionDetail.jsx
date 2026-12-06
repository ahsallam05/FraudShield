import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { loadLatestBatch, setRowLabel } from '../lib/batchStore.js'
import RiskBadge from '../components/RiskBadge.jsx'
import ReasonList from '../components/ReasonList.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MarkButtons from '../components/MarkButtons.jsx'

// One transaction from the latest batch saved in this browser (IndexedDB).
// Shows the predicted band, and the user's own mark (fraud / legitimate)
// when they have marked the row — a batch CSV usually has no isFraud column,
// so there is no true label to show. Only the fields the backend returned
// for the row are shown (about 20 fields); never all 433 dataset columns.
export default function TransactionDetail() {
  const { index } = useParams()
  const [batch, setBatch] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadLatestBatch()
      .then((b) => { if (!cancelled) { setBatch(b); setLoaded(true) } })
      .catch(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [])

  const row = batch?.results?.find((r) => String(r.row_index) === String(index))

  async function handleMark(label) {
    if (!batch || !row) return
    const updated = await setRowLabel(batch.id, row.row_index, label)
    if (updated) setBatch(updated)
  }

  if (!loaded) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Transaction</h1>
        <p className="text-sm text-slate-600">Loading saved results…</p>
      </div>
    )
  }

  if (!batch || !row) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Transaction</h1>
        <EmptyState
          title="Transaction not found"
          message="This row is not in the latest batch saved in this browser. Score a batch first."
          actionLabel="Go to batch upload"
          actionTo="/batch"
        />
      </div>
    )
  }

  const tx = row.transaction || {}
  const prev = batch.results.findIndex((r) => r.row_index === row.row_index)
  const markLabel = row.user_label === 'fraud' ? 'Fraud' : row.user_label === 'legitimate' ? 'Legitimate' : 'Not marked yet'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Transaction {row.row_index}</h1>
        <p className="page-subtitle">
          {batch.filename} · Model: {row.risk_band ? row.risk_band[0].toUpperCase() + row.risk_band.slice(1) : '—'} — You marked: {markLabel}
        </p>
        <p className="mt-2 text-sm text-slate-600">
          <Link to="/results">← Back to results</Link>
        </p>
      </div>

      <section className="card" aria-labelledby="score-heading">
        <h2 id="score-heading" className="section-title">Score</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <p className="text-3xl font-bold text-slate-900">
            {typeof row.score === 'number' ? row.score.toFixed(3) : '—'}
          </p>
          {row.error ? (
            <span className="text-sm font-semibold text-red-600">Error: {row.error}</span>
          ) : (
            <RiskBadge band={row.risk_band} size="lg" />
          )}
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Risk bands: High ≥ 0.161, Medium ≥ 0.048, otherwise Low. The score is a ranking of risk,
          not a probability of fraud.
        </p>
      </section>

      <section className="card" aria-labelledby="mark-heading">
        <h2 id="mark-heading" className="section-title">Your mark</h2>
        <p className="mt-2 text-sm text-slate-600">
          Model: <strong>{row.risk_band || '—'}</strong> — You marked: <strong>{markLabel}</strong>.
          The batch file has no true fraud label, so this is your own judgement: it is stored
          in this browser only, is never sent to the backend, and does not change the score.
        </p>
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
          <p className="mt-2 text-sm text-slate-500">No transaction fields were returned for this row.</p>
        ) : (
          <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {Object.entries(tx).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-slate-100 py-1.5 text-sm">
                <dt className="font-mono text-[13px] text-slate-500">{k}</dt>
                <dd className="font-medium text-slate-900">{String(v)}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Row {prev + 1} of {batch.results.length} in this batch.
        </p>
      </section>
    </div>
  )
}
