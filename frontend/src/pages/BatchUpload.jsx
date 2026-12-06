import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { predictBatch } from '../lib/api.js'
import { saveBatch, toCsv } from '../lib/batchStore.js'
import RiskBadge from '../components/RiskBadge.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MetricCard from '../components/MetricCard.jsx'

export default function BatchUpload() {
  const [file, setFile] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [data, setData] = useState(null)
  const [filterBand, setFilterBand] = useState('all')
  const inputRef = useRef(null)

  const results = data?.results || []

  // Brief preview only: the first 10 rows after the band filter.
  // Full results live on the Results page.
  const preview = useMemo(() => {
    const rows = filterBand === 'all' ? results : results.filter((r) => r.risk_band === filterBand)
    return rows.slice(0, 10)
  }, [results, filterBand])

  function pickFile(f) {
    if (!f) return
    if (!/\.csv$/i.test(f.name) && f.type !== 'text/csv') {
      setError('Please choose a .csv file.')
      return
    }
    setFile(f)
    setError(null)
  }

  async function upload() {
    if (!file) {
      setError('Choose a CSV file first.')
      return
    }
    setUploading(true)
    setError(null)
    try {
      const res = await predictBatch(file)
      setData(res)
      // Save compact results in this browser (IndexedDB, last 10 batches).
      await saveBatch({ filename: file.name, summary: res.summary, model_version: res.model_version, results: res.results })
    } catch (e) {
      setError(e.message || 'Batch upload failed.')
    } finally {
      setUploading(false)
    }
  }

  function downloadCsv() {
    const rows = filterBand === 'all' ? results : results.filter((r) => r.risk_band === filterBand)
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'fraudshield-batch-results.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const summary = data?.summary

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Batch upload</h1>
        <p className="page-subtitle">
          Upload a CSV file with one transaction per row, using the same columns as a single
          transaction (TransactionAmt, ProductCD, card4, card6, P_emaildomain, R_emaildomain,
          DeviceType, hour, day_of_week). Each row is scored and returned with its risk level.
          Up to 1,000 rows and 5 MB per file. Columns missing from the CSV stay missing, so
          scores for those rows are based on the fields supplied.
        </p>
      </div>

      <section className="card" aria-labelledby="upload-heading">
        <h2 id="upload-heading" className="section-title">Upload a CSV file</h2>
        <div
          role="button"
          tabIndex={0}
          aria-label="Drop a CSV file here or press Enter to browse"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); pickFile(e.dataTransfer.files?.[0]) }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center ${
            dragOver ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-slate-50 hover:bg-slate-100'
          }`}
        >
          <p className="text-base font-medium text-slate-900">
            {file ? file.name : 'Drag and drop your CSV here'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {file
              ? `${(file.size / 1024).toFixed(1)} KB — click to choose a different file`
              : 'or click to browse your files'}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            aria-label="Choose a CSV file"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </div>
        {error && <div className="mt-4"><ErrorState title="Upload problem" message={error} /></div>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn-primary" onClick={upload} disabled={!file || uploading}>
            {uploading ? 'Scoring…' : 'Score batch'}
          </button>
          {file && (
            <button type="button" className="btn-secondary" onClick={() => { setFile(null); setData(null); setError(null) }} disabled={uploading}>
              Clear
            </button>
          )}
        </div>
        {uploading && <Loading message="Scoring transactions…" />}
      </section>

      {!data && !uploading && (
        <EmptyState
          title="No batch results yet"
          message="Upload a CSV file and press “Score batch”. A short summary will appear here, with a link to the full results."
        />
      )}

      {data && summary && (
        <>
          <section aria-labelledby="summary-heading">
            <h2 id="summary-heading" className="section-title">Summary</h2>
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <MetricCard label="Total rows" value={summary.total} />
              <MetricCard label="Low risk" value={summary.low} />
              <MetricCard label="Medium risk" value={summary.medium} />
              <MetricCard label="High risk" value={summary.high} />
              <MetricCard
                label="Mean risk score"
                value={typeof summary.mean_score === 'number' ? summary.mean_score.toFixed(3) : '—'}
                footnote="Average risk score across scored rows."
              />
            </div>
            {data.model_version && (
              <p className="mt-2 text-xs text-slate-500">
                Model version: <code>{data.model_version}</code>
              </p>
            )}
            <p className="mt-3">
              <Link to="/results" className="btn-primary">See full results →</Link>
            </p>
          </section>

          <section className="card" aria-labelledby="preview-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="preview-heading" className="section-title">Brief results (first 10)</h2>
              <button type="button" className="btn-secondary" onClick={downloadCsv} disabled={results.length === 0}>
                Download results as CSV
              </button>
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

            {preview.length === 0 ? (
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
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((r) => {
                      const tx = r.transaction || {}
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
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <p className="mt-3 text-sm text-slate-600">
                  <Link to="/results">See full results →</Link>
                </p>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
