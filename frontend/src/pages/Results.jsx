import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { loadBatches, loadLatestBatch, setRowLabel, toCsv, toHistoryJson } from '../lib/batchStore.js'
import RiskBadge from '../components/RiskBadge.jsx'
import ReasonList from '../components/ReasonList.jsx'
import MetricCard from '../components/MetricCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MarkButtons from '../components/MarkButtons.jsx'

const BANDS = ['low', 'medium', 'high']

export default function Results() {
  const [filterBand, setFilterBand] = useState('all')
  const [expanded, setExpanded] = useState(null)
  const [batch, setBatch] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadLatestBatch()
      .then((b) => { if (!cancelled) { setBatch(b); setLoaded(true) } })
      .catch(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [])

  const results = batch?.results || []

  async function handleMark(rowIndex, label) {
    if (!batch) return
    const updated = await setRowLabel(batch.id, rowIndex, label)
    if (updated) setBatch(updated)
  }

  // Summary of the current batch: KPIs, charts and most-common reasons.
  const stats = useMemo(() => {
    const counts = { low: 0, medium: 0, high: 0 }
    let scored = 0
    let scoreSum = 0
    let markedFraud = 0
    let markedLegitimate = 0
    const reasonCounts = {}
    for (const r of results) {
      if (r.risk_band && counts[r.risk_band] !== undefined) counts[r.risk_band] += 1
      if (r.user_label === 'fraud') markedFraud += 1
      if (r.user_label === 'legitimate') markedLegitimate += 1
      if (typeof r.score === 'number') { scored += 1; scoreSum += r.score }
      for (const reason of r.top_reasons || []) {
        const label = reason.label || reason.feature
        if (label) reasonCounts[label] = (reasonCounts[label] || 0) + 1
      }
    }
    return {
      counts,
      markedFraud,
      markedLegitimate,
      meanScore: scored ? scoreSum / scored : null,
      fraudRate: results.length ? (counts.high / results.length) * 100 : 0,
      topReasons: Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]).slice(0, 5),
    }
  }, [results])

  const bandChart = BANDS.map((b) => ({ band: b, count: stats.counts[b] }))

  const histogram = useMemo(() => {
    const buckets = Array.from({ length: 10 }, (_, i) => ({ range: `${(i / 10).toFixed(1)}–${((i + 1) / 10).toFixed(1)}`, count: 0 }))
    for (const r of results) {
      if (typeof r.score === 'number') {
        buckets[Math.min(9, Math.floor(r.score * 10))].count += 1
      }
    }
    return buckets
  }, [results])

  const filtered = useMemo(() => {
    if (filterBand === 'all') return results
    return results.filter((r) => r.risk_band === filterBand)
  }, [results, filterBand])

  function downloadCsv() {
    const blob = new Blob([toCsv(filtered)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'fraudshield-batch-results.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function downloadHistoryJson() {
    const batches = await loadBatches()
    const blob = new Blob([toHistoryJson(batches)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'fraudshield-history.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!loaded) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Results</h1>
        <p className="text-sm text-slate-600">Loading saved results…</p>
      </div>
    )
  }

  if (!batch) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Results</h1>
        <EmptyState
          title="No batch results yet"
          message="Score a batch first — results are saved in this browser and shown here."
          actionLabel="Go to batch upload"
          actionTo="/batch"
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Results</h1>
        <p className="page-subtitle">
          {batch.filename} · scored {batch.scoredAt ? new Date(batch.scoredAt).toLocaleString() : ''} ·{' '}
          {results.length} rows. Saved in this browser only (IndexedDB) — the last 10 batches are kept.
        </p>
        <p className="mt-2 text-sm text-slate-600">
          You marked {stats.markedFraud} as fraud and {stats.markedLegitimate} as legitimate in this batch.
        </p>
        <p className="mt-2 text-sm text-slate-600">
          <Link to="/batch">Score another batch</Link>
        </p>
      </div>

      <section aria-labelledby="kpis-heading">
        <h2 id="kpis-heading" className="section-title">Summary</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard label="Total rows" value={results.length} />
          <MetricCard label="High risk" value={stats.counts.high} />
          <MetricCard label="Medium risk" value={stats.counts.medium} />
          <MetricCard label="Low risk" value={stats.counts.low} />
          <MetricCard
            label="Mean risk score"
            value={stats.meanScore !== null ? stats.meanScore.toFixed(3) : '—'}
            footnote={`High-risk share in this file: ${stats.fraudRate.toFixed(1)}%`}
          />
        </div>
      </section>

      <section className="card" aria-labelledby="bands-heading">
        <h2 id="bands-heading" className="section-title">Rows by risk band</h2>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bandChart} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="band" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Rows" fill="#4f46e5" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card" aria-labelledby="hist-heading">
        <h2 id="hist-heading" className="section-title">Score distribution</h2>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={histogram} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="range" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Rows" fill="#059669" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card" aria-labelledby="reasons-heading">
        <h2 id="reasons-heading" className="section-title">Most common reasons</h2>
        {stats.topReasons.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No reasons were returned for this batch.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm text-slate-700">
            {stats.topReasons.map(([label, count]) => (
              <li key={label}>{label} — {count} {count === 1 ? 'row' : 'rows'}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="results-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="results-heading" className="section-title">Results ({filtered.length} of {results.length})</h2>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-secondary" onClick={downloadCsv} disabled={filtered.length === 0}>
              Download results as CSV
            </button>
            <button type="button" className="btn-secondary" onClick={downloadHistoryJson}>
              Export all history (JSON)
            </button>
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="band-filter" className="label">Filter by risk level</label>
          <select id="band-filter" value={filterBand} onChange={(e) => setFilterBand(e.target.value)} className="input w-auto">
            <option value="all">All risk levels</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6">
            <EmptyState title="No rows match" message="Try a different risk level." />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th scope="col" className="py-2 pr-3 font-medium">Row</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Amount</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Product</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Card</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Risk score</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Risk level</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Your mark</th>
                  <th scope="col" className="py-2 font-medium"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const tx = r.transaction || {}
                  const isOpen = expanded === r.row_index
                  return (
                    <tr key={r.row_index} className="border-b border-slate-100 align-top hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <Link to={`/transaction/${r.row_index}`} className="font-semibold">{r.row_index}</Link>
                      </td>
                      <td className="py-2.5 pr-3">{tx.TransactionAmt != null ? `$${Number(tx.TransactionAmt).toLocaleString()}` : '—'}</td>
                      <td className="py-2.5 pr-3">{tx.ProductCD || '—'}</td>
                      <td className="py-2.5 pr-3">{[tx.card4, tx.card6].filter(Boolean).join(' ') || '—'}</td>
                      <td className="py-2.5 pr-3 font-semibold">{typeof r.score === 'number' ? r.score.toFixed(3) : '—'}</td>
                      <td className="py-2.5 pr-3">
                        {r.error ? (
                          <span className="text-xs font-semibold text-red-600">Error: {r.error}</span>
                        ) : (
                          <RiskBadge band={r.risk_band} />
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <MarkButtons value={r.user_label ?? null} onChange={(label) => handleMark(r.row_index, label)} />
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          className="text-sm font-semibold text-brand-700"
                          aria-expanded={isOpen}
                          onClick={() => setExpanded(isOpen ? null : r.row_index)}
                        >
                          {isOpen ? 'Hide reasons' : 'Reasons'}
                        </button>
                        {isOpen && (
                          <div className="mt-2 min-w-72 text-left">
                            <ReasonList reasons={r.top_reasons} />
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
