import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { predictBatch } from '../lib/api.js'
import { saveBatch, toCsv } from '../lib/batchStore.js'
import { batchCsvFilename, downloadBlob } from '../lib/download.js'
import { formatRowError } from '../lib/errors.js'
import RiskBadge from '../components/RiskBadge.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MetricCard from '../components/MetricCard.jsx'
import StorageWarning from '../components/StorageWarning.jsx'
import { useToastHelpers } from '../components/Toast.jsx'

export default function BatchUpload() {
  const [file, setFile] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [error, setError] = useState(null) // { message, network? }
  const [data, setData] = useState(null)
  const [savedBatch, setSavedBatch] = useState(null)
  const [storageWarning, setStorageWarning] = useState(false)
  const [filterBand, setFilterBand] = useState('all')
  const inputRef = useRef(null)
  const { error: toastError, success: toastSuccess } = useToastHelpers()

  const results = data?.results || []

  // Brief preview only: the first 10 rows after the band filter.
  // Full results live on the Results page.
  const preview = useMemo(() => {
    const rows = filterBand === 'all' ? results : results.filter((r) => r.risk_band === filterBand)
    return rows.slice(0, 10)
  }, [results, filterBand])

  async function pickFile(f) {
    if (!f) return
    if (!/\.csv$/i.test(f.name) && f.type !== 'text/csv') {
      setError({ message: 'Please choose a .csv file.' })
      return
    }
    // Client-side CSV validation
    try {
      const text = await f.text()
      const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0)
      if (lines.length === 0) {
        setError({ message: 'CSV file is empty.' })
        return
      }
      if (lines.length > 1001) { // 1000 rows + header
        setError({ message: `CSV has ${lines.length - 1} rows, exceeding the limit of 1,000.` })
        return
      }
      // Check for TransactionAmt header (case-insensitive)
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/^"|"$/g, ''))
      if (!headers.includes('transactionamt')) {
        setError({ message: "CSV is missing the required 'TransactionAmt' column." })
        return
      }
    } catch (e) {
      setError({ message: `Could not read CSV: ${e.message}` })
      return
    }
    setFile(f)
    setData(null)
    setSavedBatch(null)
    setStorageWarning(false)
    setError(null)
  }

  async function upload() {
    if (!file) {
      setError({ message: 'Choose a CSV file first.' })
      return
    }
    setUploading(true)
    setUploadProgress(0)
    setError(null)
    try {
      // Use XMLHttpRequest to get real upload progress
      const res = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        const form = new FormData()
        form.append('file', file)
        
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100)
            setUploadProgress(percent)
          }
        })
        
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText)
              resolve(data)
            } catch {
              reject(new Error('Invalid server response'))
            }
          } else {
            let message = `Request failed with status ${xhr.status}`
            try {
              const data = JSON.parse(xhr.responseText)
              message = data?.message || data?.detail || message
            } catch {
              // ignore
            }
            const err = new Error(message)
            err.status = xhr.status
            reject(err)
          }
        })
        
        xhr.addEventListener('error', () => {
          reject(new Error('Could not reach the server. Check your connection and try again.'))
        })
        
        xhr.addEventListener('timeout', () => {
          reject(new Error('The server took too long to respond. Try again.'))
        })
        
        xhr.timeout = 180000 // 180 seconds
        xhr.open('POST', '/api/predict/batch')
        xhr.send(form)
      })
      
      setUploadProgress(100)
      // Save compact results in this browser (IndexedDB, last 10 batches).
      const saved = await saveBatch({
        filename: file.name,
        summary: res.summary,
        model_version: res.model_version,
        results: res.results,
      })
      setData(res)
      setSavedBatch(saved.batch)
      setStorageWarning(!saved.persisted)
      toastSuccess(`Batch scored: ${res.summary.total} transactions (${res.summary.low} low, ${res.summary.medium} medium, ${res.summary.high} high)`)
    } catch (e) {
      setError({ message: e.message || 'Batch upload failed.', network: Boolean(e.network) })
      if (e.network) {
        toastError(e.message || 'Could not reach the server. Check your connection and try again.')
      }
    } finally {
      setUploading(false)
    }
  }

  const batchQuery = savedBatch ? `?batch=${encodeURIComponent(savedBatch.id)}` : ''

  function downloadCsv() {
    const rows = filterBand === 'all' ? results : results.filter((r) => r.risk_band === filterBand)
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' })
    downloadBlob(batchCsvFilename(file?.name), blob)
  }

  const summary = data?.summary
  const invalidCount = results.filter((r) => r.error || typeof r.score !== 'number').length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Batch upload</h1>
        <p className="page-subtitle">
          Upload a CSV file with one transaction per row. Each row needs TransactionAmt,
          ProductCD, card4 and card6; other fields are optional. Missing optional fields are
          filled with typical defaults, so a partial row is scored as a nearby hypothetical
          transaction. Up to 1,000 rows and 5 MB per file.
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
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragOver
              ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-950/50'
              : 'border-slate-300 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
          }`}
        >
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            {file ? file.name : 'Drag and drop your CSV here'}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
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
        {error && (
          <div className="mt-4">
            <ErrorState
              title="Upload problem"
              message={error.message}
              showDevHint={error.network}
            />
          </div>
        )}
        {storageWarning && !error && (
          <div className="mt-4">
            <StorageWarning>
              This batch is available on this page until you reload. Open Results before
              refreshing if you need the full table, or free up browser storage and upload again.
            </StorageWarning>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn-primary" onClick={upload} disabled={!file || uploading}>
            {uploading ? 'Scoring…' : 'Score batch'}
          </button>
          {file && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setFile(null)
                setData(null)
                setSavedBatch(null)
                setStorageWarning(false)
                setError(null)
                if (inputRef.current) inputRef.current.value = ''
              }}
              disabled={uploading}
            >
              Clear
            </button>
          )}
        </div>
        {uploading && (
          <div className="mt-4" role="status" aria-live="polite">
            <Loading message="Scoring transactions…" />
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-label="Upload progress">
              <div
                className="h-full bg-brand-600 transition-all duration-300 ease-out dark:bg-brand-400"
                style={{ width: `${uploadProgress}%` }}
                role="progressbar"
                aria-valuenow={uploadProgress}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
            <p className="mt-1 text-center text-sm text-slate-600 dark:text-slate-400">
              {uploadProgress < 100 ? `Uploading… ${uploadProgress}%` : 'Processing on server…'}
            </p>
          </div>
        )}
      </section>

      {!data && !uploading && (
        <EmptyState
          title="No batch results yet"
          message="Upload a CSV file and press “Score batch”. A short summary will appear here."
        />
      )}

      {data && summary && (
        <>
          <section aria-labelledby="summary-heading">
            <h2 id="summary-heading" className="section-title">Summary</h2>
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <MetricCard label="Total rows" value={summary.total} />
              <MetricCard label="Low risk" value={summary.low} />
              <MetricCard label="Medium risk" value={summary.medium} />
              <MetricCard label="High risk" value={summary.high} />
              <MetricCard label="Invalid rows" value={invalidCount} />
              <MetricCard
                label="Mean risk score"
                value={typeof summary.mean_score === 'number' ? summary.mean_score.toFixed(3) : '—'}
                footnote="Average risk score across scored rows."
              />
            </div>
            {data.model_version && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Model version: <code>{data.model_version}</code>
              </p>
            )}
            <p className="mt-3">
              <Link to={`/results${batchQuery}`} className="btn-primary">See full results →</Link>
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
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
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
                      const rowError = r.error ? formatRowError(r.error) || 'Invalid row.' : null
                      return (
                        <tr key={r.row_index} className="border-b border-slate-100 align-top hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
                          <td className="py-2.5 pr-3">
                            <Link to={`/transaction/${r.row_index}${batchQuery}`} className="font-semibold">{r.row_index + 1}</Link>
                          </td>
                          <td className="py-2.5 pr-3">{tx.TransactionAmt != null ? `$${Number(tx.TransactionAmt).toLocaleString()}` : '—'}</td>
                          <td className="py-2.5 pr-3">{tx.ProductCD || '—'}</td>
                          <td className="py-2.5 pr-3">{[tx.card4, tx.card6].filter(Boolean).join(' ') || '—'}</td>
                          <td className="py-2.5 pr-3 font-semibold">{typeof r.score === 'number' ? r.score.toFixed(3) : '—'}</td>
                          <td className="py-2.5 pr-3">
                            {rowError ? (
                              <span className="block max-w-[16rem] text-xs font-semibold text-red-700 dark:text-red-400" title={rowError}>
                                {rowError}
                              </span>
                            ) : (
                              <RiskBadge band={r.risk_band} />
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                  <Link to={`/results${batchQuery}`}>See full results →</Link>
                </p>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
