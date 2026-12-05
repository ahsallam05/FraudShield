import { useMemo, useRef, useState } from 'react'
import { predictBatch } from '../lib/api.js'
import RiskBadge from '../components/RiskBadge.jsx'
import ReasonList from '../components/ReasonList.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MetricCard from '../components/MetricCard.jsx'

function toCsv(rows) {
  const header = ['row_index', 'score', 'risk_band', 'error', 'transaction']
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [header.join(',')]
  for (const r of rows) {
    lines.push([r.row_index, r.score ?? '', r.risk_band ?? '', r.error ?? '', JSON.stringify(r.transaction ?? {})].map(esc).join(','))
  }
  return lines.join('\n')
}

export default function BatchUpload() {
  const [file, setFile] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [data, setData] = useState(null)
  const [filterBand, setFilterBand] = useState('all')
  const [search, setSearch] = useState('')
  const [sortDir, setSortDir] = useState('desc')
  const [expanded, setExpanded] = useState(null)
  const inputRef = useRef(null)

  const results = data?.results || []

  const filtered = useMemo(() => {
    let rows = [...results]
    if (filterBand !== 'all') rows = rows.filter((r) => r.risk_band === filterBand)
    const q = search.trim().toLowerCase()
    if (q) {
      rows = rows.filter((r) => {
        const hay = JSON.stringify(r.transaction || {}).toLowerCase()
        return hay.includes(q) || String(r.row_index).includes(q)
      })
    }
    rows.sort((a, b) => {
      const sa = a.score ?? -1
      const sb = b.score ?? -1
      return sortDir === 'desc' ? sb - sa : sa - sb
    })
    return rows
  }, [results, filterBand, search, sortDir])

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
      setExpanded(null)
    } catch (e) {
      setError(e.message || 'Batch upload failed.')
    } finally {
      setUploading(false)
    }
  }

  function downloadCsv() {
    const blob = new Blob([toCsv(filtered)], { type: 'text/csv;charset=utf-8' })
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
          Up to 1,000 rows and 5 MB per file. Columns missing from the CSV are filled with
          typical default values, so scores for those rows are indicative.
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
          message="Upload a CSV file and press “Score batch”. Results will appear here with a summary, filters and a CSV download."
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
                {data.is_mock ? ' · Demo model' : ''}
              </p>
            )}
          </section>

          <section className="card" aria-labelledby="results-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="results-heading" className="section-title">Results ({filtered.length} of {results.length})</h2>
              <button type="button" className="btn-secondary" onClick={downloadCsv} disabled={filtered.length === 0}>
                Download results as CSV
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <div>
                <label htmlFor="band-filter" className="label">Filter by risk level</label>
                <select id="band-filter" value={filterBand} onChange={(e) => setFilterBand(e.target.value)} className="input w-auto">
                  <option value="all">All risk levels</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="min-w-52 flex-1">
                <label htmlFor="result-search" className="label">Search results</label>
                <input
                  id="result-search" type="search" placeholder="Search by row, amount, product code…"
                  value={search} onChange={(e) => setSearch(e.target.value)} className="input"
                />
              </div>
              <div>
                <label htmlFor="sort-order" className="label">Sort by score</label>
                <select id="sort-order" value={sortDir} onChange={(e) => setSortDir(e.target.value)} className="input w-auto">
                  <option value="desc">Highest first</option>
                  <option value="asc">Lowest first</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="mt-6">
                <EmptyState title="No rows match" message="Try a different filter or search term." />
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
                      <th scope="col" className="py-2 font-medium"><span className="sr-only">Details</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => {
                      const tx = r.transaction || {}
                      const isOpen = expanded === r.row_index
                      return (
                        <tr key={r.row_index} className="border-b border-slate-100 align-top hover:bg-slate-50">
                          <td className="py-2.5 pr-3">{r.row_index}</td>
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
        </>
      )}
    </div>
  )
}
