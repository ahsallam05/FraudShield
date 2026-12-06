import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  deleteBatch,
  loadBatches,
  setRowLabel,
  storageIsPersistent,
  toCsv,
  toHistoryJson,
  batchToRecords,
} from '../lib/batchStore.js'
import { batchCsvFilename, downloadBlob } from '../lib/download.js'
import { formatRowError } from '../lib/errors.js'
import { predictBatchJson } from '../lib/api.js'
import { useToast } from '../components/Toast.jsx'
import RiskBadge from '../components/RiskBadge.jsx'
import ReasonList from '../components/ReasonList.jsx'
import MetricCard from '../components/MetricCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MarkButtons from '../components/MarkButtons.jsx'
import StorageWarning from '../components/StorageWarning.jsx'

const BANDS = ['low', 'medium', 'high']
const BAND_RANK = { low: 1, medium: 2, high: 3 }
const PAGE_SIZES = [25, 50, 100]
const DEFAULT_DIRECTION = { row: 'asc', amount: 'desc', score: 'desc', band: 'desc' }

function formatScoredAt(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'date unknown'
}

function rowAmount(row) {
  const value = row.transaction?.TransactionAmt
  if (value == null || value === '') return null
  const number = Number(value)
  return Number.isNaN(number) ? null : number
}

function rowScore(row) {
  return typeof row.score === 'number' && Number.isFinite(row.score) ? row.score : null
}

function rowBandRank(row) {
  return BAND_RANK[String(row.risk_band || '').toLowerCase()] ?? null
}

// Missing values always sort last, whichever direction is active.
function compareNullable(a, b, direction) {
  const aMissing = a == null
  const bMissing = b == null
  if (aMissing && bMissing) return 0
  if (aMissing) return 1
  if (bMissing) return -1
  if (a === b) return 0
  return (a < b ? -1 : 1) * direction
}

function SortHeader({ label, sortKey, sort, onSort }) {
  const active = sort.key === sortKey
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
      className="py-2 pr-3 font-medium"
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      >
        {label}
        <span aria-hidden="true" className={active ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}>
          {active ? (sort.direction === 'asc' ? '↑' : '↓') : '↕'}
        </span>
      </button>
    </th>
  )
}

export default function Results() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedId = searchParams.get('batch')
  const { addToast } = useToast()

  // Initialize state from URL params
  const initialFilterBand = searchParams.get('band') || 'all'
  const initialQuery = searchParams.get('q') || ''
  const initialSortKey = searchParams.get('sort') || 'band'
  const initialSortDir = searchParams.get('dir') || 'desc'
  const initialPage = parseInt(searchParams.get('page') || '1', 10)
  const initialPageSize = parseInt(searchParams.get('size') || '25', 10)

  const [batches, setBatches] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [persistent, setPersistent] = useState(true)
  const [filterBand, setFilterBand] = useState(initialFilterBand)
  const [query, setQuery] = useState(initialQuery)
  const [sort, setSort] = useState({ key: initialSortKey, direction: initialSortDir })
  const [page, setPage] = useState(Math.max(1, initialPage))
  const [pageSize, setPageSize] = useState(PAGE_SIZES.includes(initialPageSize) ? initialPageSize : 25)
  const [expanded, setExpanded] = useState(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [rescoring, setRescoring] = useState(false)

  const titleRef = useRef(null)
  const batchSelectRef = useRef(null)
  const deleteButtonRef = useRef(null)
  const cancelDeleteRef = useRef(null)
  const focusAfterDeleteRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    loadBatches()
      .then((list) => {
        if (cancelled) return
        setBatches(list)
        setPersistent(storageIsPersistent())
        setLoaded(true)
      })
      .catch(() => {
        if (cancelled) return
        setBatches([])
        setPersistent(storageIsPersistent())
        setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // The URL is the source of truth for which saved batch is open. If it is
  // missing or no longer exists, fall back to the newest batch.
  const batch = useMemo(() => {
    if (!batches || batches.length === 0) return null
    return batches.find((b) => String(b.id) === requestedId) || batches[0]
  }, [batches, requestedId])

  useEffect(() => {
    if (!batches) return
    if (batches.length === 0) {
      if (requestedId) setSearchParams({}, { replace: true })
      return
    }
    if (!batches.some((b) => String(b.id) === requestedId)) {
      setSearchParams({ batch: String(batches[0].id) }, { replace: true })
    }
  }, [batches, requestedId, setSearchParams])

  useEffect(() => {
    if (confirmingDelete) cancelDeleteRef.current?.focus()
  }, [confirmingDelete])

  useEffect(() => {
    if (!focusAfterDeleteRef.current) return
    focusAfterDeleteRef.current = false
    if (batches && batches.length > 0) batchSelectRef.current?.focus()
    else titleRef.current?.focus()
  }, [batches])

  // Changing batch (with the selector or the browser Back button) starts the
  // table fresh so a search from the previous file cannot hide every row.
  useEffect(() => {
    setQuery('')
    setFilterBand('all')
    setSort({ key: 'band', direction: 'desc' })
    setPage(1)
    setExpanded(null)
    setConfirmingDelete(false)
  }, [batch?.id])

  const results = batch?.results || []
  const batchQuery = batch ? `?batch=${encodeURIComponent(batch.id)}` : ''

  async function handleMark(rowIndex, label) {
    if (!batch) return
    const updated = await setRowLabel(batch.id, rowIndex, label)
    if (updated) {
      setBatches((current) => (current || []).map((b) => (b.id === updated.id ? updated : b)))
      setActionError(null)
    } else {
      setActionError('Could not save your mark. Browser storage is unavailable.')
    }
    setPersistent(storageIsPersistent())
  }

  async function handleDeleteBatch() {
    if (!batch) return
    setDeleteError(null)
    const deleted = await deleteBatch(batch.id)
    if (!deleted) {
      setConfirmingDelete(false)
      setPersistent(storageIsPersistent())
      setDeleteError('Could not delete this batch. Browser storage is unavailable.')
      window.setTimeout(() => deleteButtonRef.current?.focus(), 0)
      return
    }
    const remaining = (batches || []).filter((b) => b.id !== batch.id)
    focusAfterDeleteRef.current = true
    setBatches(remaining)
    setConfirmingDelete(false)
    setExpanded(null)
    setPage(1)
    setSort({ key: 'band', direction: 'desc' })
    setQuery('')
    setFilterBand('all')
    setSearchParams(remaining.length ? { batch: String(remaining[0].id) } : {}, { replace: true })
  }

  async function handleRescore() {
    if (!batch || rescoring) return
    setRescoring(true)
    setActionError(null)
    try {
      const records = batchToRecords(batch)
      const response = await predictBatchJson(records)
      // Save the new results as a new batch
      const { saveBatch } = await import('../lib/batchStore.js')
      await saveBatch({
        filename: `rescored-${batch.filename}`,
        summary: response.summary,
        model_version: response.model_version,
        results: response.results,
      })
      // Reload batches and select the new one
      const freshBatches = await loadBatches()
      setBatches(freshBatches)
      const newBatch = freshBatches[0]
      if (newBatch) {
        setSearchParams({ batch: String(newBatch.id) }, { replace: true })
        addToast(`Re-scored ${batch.filename} — ${newBatch.results.length} rows`, 'success')
      }
    } catch (err) {
      addToast(err.message || 'Re-scoring failed', 'error')
    } finally {
      setRescoring(false)
    }
  }

  function selectBatch(id) {
    const params = new URLSearchParams(searchParams)
    params.set('batch', id)
    params.delete('band')
    params.delete('q')
    params.delete('sort')
    params.delete('dir')
    params.delete('page')
    params.delete('size')
    setSearchParams(params, { replace: true })
    setDeleteError(null)
    setActionError(null)
  }

  function handleSort(key) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: DEFAULT_DIRECTION[key] || 'asc' },
    )
    setExpanded(null)
    setPage(1)
    syncToUrl()
  }

  function syncToUrl() {
    const params = new URLSearchParams()
    if (batch) params.set('batch', String(batch.id))
    if (filterBand !== 'all') params.set('band', filterBand)
    if (query.trim()) params.set('q', query.trim())
    if (sort.key !== 'band') params.set('sort', sort.key)
    if (sort.direction !== 'desc') params.set('dir', sort.direction)
    if (page !== 1) params.set('page', String(page))
    if (pageSize !== 25) params.set('size', String(pageSize))
    setSearchParams(params, { replace: true })
  }

  function clearFilters() {
    setQuery('')
    setFilterBand('all')
    setExpanded(null)
    setPage(1)
    syncToUrl()
  }

  // Summary of the current batch: KPIs, charts and most-common reasons.
  const stats = useMemo(() => {
    const counts = { low: 0, medium: 0, high: 0 }
    let scored = 0
    let invalid = 0
    let scoreSum = 0
    let markedFraud = 0
    let markedLegitimate = 0
    const reasonCounts = {}
    for (const r of results) {
      if (r.error || typeof r.score !== 'number') {
        invalid += 1
      } else {
        scored += 1
        scoreSum += r.score
      }
      if (r.risk_band && counts[r.risk_band] !== undefined) counts[r.risk_band] += 1
      if (r.user_label === 'fraud') markedFraud += 1
      if (r.user_label === 'legitimate') markedLegitimate += 1
      for (const reason of r.top_reasons || []) {
        const label = reason.label || reason.feature
        if (label) reasonCounts[label] = (reasonCounts[label] || 0) + 1
      }
    }
    return {
      counts,
      invalid,
      scored,
      markedFraud,
      markedLegitimate,
      meanScore: scored ? scoreSum / scored : null,
      fraudRate: scored ? (counts.high / scored) * 100 : 0,
      topReasons: Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]).slice(0, 5),
    }
  }, [results])

  const bandChart = BANDS.map((b) => ({ band: b, count: stats.counts[b] }))

  // Stacked by risk band so each segment keeps its semantic colour; a bucket
  // can span two bands, and colouring the whole bar by the bucket would lie.
  const histogram = useMemo(() => {
    const buckets = Array.from({ length: 10 }, (_, i) => ({
      range: `${(i / 10).toFixed(1)}–${((i + 1) / 10).toFixed(1)}`,
      low: 0,
      medium: 0,
      high: 0,
    }))
    for (const r of results) {
      if (typeof r.score !== 'number') continue
      const band = r.risk_band || (r.score >= 0.161 ? 'high' : r.score >= 0.048 ? 'medium' : 'low')
      const index = Math.min(9, Math.max(0, Math.floor(r.score * 10)))
      buckets[index][band] += 1
    }
    return buckets
  }, [results])

  const narrowing = query.trim() !== '' || filterBand !== 'all'

  const matching = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return results.filter((r) => {
      if (filterBand !== 'all' && r.risk_band !== filterBand) return false
      if (!needle) return true
      const searchable = [
        r.row_index + 1,
        r.risk_band || '',
        r.user_label || '',
        r.error ? formatRowError(r.error) : '',
        ...Object.values(r.transaction || {}),
      ]
        .filter((value) => value != null && value !== '')
        .join(' ')
        .toLowerCase()
      return searchable.includes(needle)
    })
  }, [results, filterBand, query])

  const sorted = useMemo(() => {
    const direction = sort.direction === 'asc' ? 1 : -1
    return [...matching].sort((a, b) => {
      let compare = 0
      if (sort.key === 'row') {
        compare = ((a.row_index ?? 0) - (b.row_index ?? 0)) * direction
      } else if (sort.key === 'amount') {
        compare = compareNullable(rowAmount(a), rowAmount(b), direction)
      } else if (sort.key === 'score') {
        compare = compareNullable(rowScore(a), rowScore(b), direction)
      } else if (sort.key === 'band') {
        compare = compareNullable(rowBandRank(a), rowBandRank(b), direction)
      }
      // Tiebreaker: for band sort, use score so "Risk level" aligns with "Risk score".
      // For other sorts, keep original file order.
      if (compare === 0) {
        if (sort.key === 'band') {
          return compareNullable(rowScore(a), rowScore(b), direction)
        }
        return (a.row_index ?? 0) - (b.row_index ?? 0)
      }
      return compare
    })
  }, [matching, sort])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const pageRows = sorted.slice(startIndex, startIndex + pageSize)
  const rangeStart = sorted.length > 0 ? startIndex + 1 : 0
  const rangeEnd = Math.min(startIndex + pageSize, sorted.length)

  const rangeSummary = sorted.length === 0
    ? `No rows match the current search and filters (${results.length} total).`
    : `Showing ${rangeStart}–${rangeEnd} of ${sorted.length}${
        narrowing ? ` matching rows (${results.length} total)` : ' rows'
      }.`

  function downloadCsv() {
    const blob = new Blob([toCsv(sorted)], { type: 'text/csv;charset=utf-8' })
    downloadBlob(batchCsvFilename(batch.filename), blob)
  }

  async function downloadHistoryJson() {
    const allBatches = await loadBatches()
    setPersistent(storageIsPersistent())
    const blob = new Blob([toHistoryJson(allBatches)], { type: 'application/json;charset=utf-8' })
    downloadBlob('fraudshield-history.json', blob)
  }

  if (!loaded) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Results</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Loading saved results…</p>
      </div>
    )
  }

  if (!batch) {
    return (
      <div className="space-y-6">
        <h1 ref={titleRef} tabIndex={-1} className="page-title">Results</h1>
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
        <h1 ref={titleRef} tabIndex={-1} className="page-title">Results</h1>
        <p className="page-subtitle">
          Batch history is saved in this browser only. The last 10 batches are kept — choose one
          below to review it, or score another batch.
        </p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          <Link to="/batch">Score another batch</Link>
        </p>
      </div>

      {!persistent && (
        <StorageWarning>
          Batches and marks in this tab will be lost when you reload. Free up browser storage and
          try again to save permanently.
        </StorageWarning>
      )}

      {(deleteError || actionError) && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-200">
          {deleteError || actionError}
        </p>
      )}

      <section className="card" aria-labelledby="history-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 id="history-heading" className="section-title">Saved batch</h2>
            <label htmlFor="batch-select" className="label mt-3">Choose a batch</label>
            <select
              ref={batchSelectRef}
              id="batch-select"
              value={String(batch.id)}
              onChange={(e) => selectBatch(e.target.value)}
              className="input max-w-xl"
            >
              {batches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.filename} — {formatScoredAt(b.scoredAt)} — {(b.results || []).length} rows
                </option>
              ))}
            </select>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {batch.filename} · {results.length} rows · scored {formatScoredAt(batch.scoredAt)}
              {batch.model_version ? <> · model <code>{batch.model_version}</code></> : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:pt-8">
            <button type="button" className="btn-secondary" onClick={downloadHistoryJson}>
              Export all history (JSON)
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleRescore}
              disabled={rescoring}
            >
              {rescoring ? 'Re-scoring…' : 'Re-score batch'}
            </button>
            <button
              ref={deleteButtonRef}
              type="button"
              className="btn-danger"
              onClick={() => {
                setDeleteError(null)
                setConfirmingDelete(true)
              }}
            >
              Delete batch
            </button>
          </div>
        </div>

        {confirmingDelete && (
          <div
            role="alertdialog"
            aria-labelledby="delete-batch-heading"
            aria-describedby="delete-batch-description"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setConfirmingDelete(false)
                deleteButtonRef.current?.focus()
              }
            }}
            className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800/60 dark:bg-red-950/50"
          >
            <h3 id="delete-batch-heading" className="break-words text-base font-semibold text-red-800 dark:text-red-300">
              Delete “{batch.filename}”?
            </h3>
            <p id="delete-batch-description" className="mt-1 text-sm text-red-800 dark:text-red-200">
              This removes the batch and your marks from this browser. It cannot be undone.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-danger" onClick={handleDeleteBatch}>
                Delete batch
              </button>
              <button
                ref={cancelDeleteRef}
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setConfirmingDelete(false)
                  deleteButtonRef.current?.focus()
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="kpis-heading">
        <h2 id="kpis-heading" className="section-title">Summary</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <MetricCard label="Total rows" value={results.length} />
          <MetricCard label="High risk" value={stats.counts.high} />
          <MetricCard label="Medium risk" value={stats.counts.medium} />
          <MetricCard label="Low risk" value={stats.counts.low} />
          <MetricCard
            label="Invalid rows"
            value={stats.invalid}
            hint={stats.invalid ? 'Could not be scored — see the table.' : undefined}
          />
          <MetricCard
            label="Mean risk score"
            value={stats.meanScore !== null ? stats.meanScore.toFixed(3) : '—'}
            footnote={`High-risk share of scored rows: ${stats.fraudRate.toFixed(1)}%`}
          />
        </div>
        {(stats.markedFraud > 0 || stats.markedLegitimate > 0) && (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            You marked {stats.markedFraud} as fraud and {stats.markedLegitimate} as legitimate in
            this batch.
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card" aria-labelledby="bands-heading">
          <h2 id="bands-heading" className="section-title">Rows by risk band</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-risk-low dark:text-green-400">Low {stats.counts.low}</span>
            {' · '}
            <span className="font-semibold text-risk-medium dark:text-amber-400">Medium {stats.counts.medium}</span>
            {' · '}
            <span className="font-semibold text-risk-high dark:text-red-400">High {stats.counts.high}</span>
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bandChart} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="band"
                  tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                  tickFormatter={(value) => value[0].toUpperCase() + value.slice(1)}
                />
                <YAxis
                  allowDecimals={false}
                  width={32}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--chart-cursor)' }}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: 'var(--chart-grid)',
                    backgroundColor: 'var(--chart-tooltip-bg)',
                    color: 'var(--chart-tooltip-text)',
                    fontSize: 12,
                  }}
                  labelStyle={{ color: 'var(--chart-tooltip-text)' }}
                  labelFormatter={(value) => `${value[0].toUpperCase()}${value.slice(1)} risk`}
                />
                <Bar dataKey="count" name="Rows" radius={[4, 4, 0, 0]}>
                  {bandChart.map((entry) => (
                    <Cell key={entry.band} fill={`var(--risk-${entry.band})`} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Bands: Low &lt; 0.048 · Medium 0.048–&lt;0.161 · High ≥ 0.161.
          </p>
        </section>

        <section className="card" aria-labelledby="hist-heading">
          <h2 id="hist-heading" className="section-title">Score distribution</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Valid rows in each 0.1-wide score bucket, split by risk band.
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogram} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="range"
                  tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                />
                <YAxis
                  allowDecimals={false}
                  width={32}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--chart-cursor)' }}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: 'var(--chart-grid)',
                    backgroundColor: 'var(--chart-tooltip-bg)',
                    color: 'var(--chart-tooltip-text)',
                    fontSize: 12,
                  }}
                  labelStyle={{ color: 'var(--chart-tooltip-text)' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="low" name="Low" stackId="scores" fill="var(--risk-low)" />
                <Bar dataKey="medium" name="Medium" stackId="scores" fill="var(--risk-medium)" />
                <Bar dataKey="high" name="High" stackId="scores" fill="var(--risk-high)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Invalid rows are excluded. The score is a ranking, not a probability.
          </p>
        </section>
      </div>

      <section className="card" aria-labelledby="reasons-heading">
        <h2 id="reasons-heading" className="section-title">Most common reasons</h2>
        {stats.topReasons.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No reasons were returned for this batch.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm text-slate-700 dark:text-slate-300">
            {stats.topReasons.map(([label, count]) => (
              <li key={label}>{label} — {count} {count === 1 ? 'row' : 'rows'}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="results-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="results-heading" className="section-title">Results</h2>
          <button
            type="button"
            className="btn-secondary"
            onClick={downloadCsv}
            disabled={sorted.length === 0}
            title="Includes all rows matching the current search and filters."
          >
            Download results as CSV
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <label htmlFor="row-search" className="label">Search rows</label>
            <input
              id="row-search"
              type="search"
              className="input"
              placeholder="Amount, product, card, email or device…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setExpanded(null)
                setPage(1)
                syncToUrl()
              }}
            />
          </div>
          <div>
            <label htmlFor="band-filter" className="label">Risk level</label>
            <select
              id="band-filter"
              value={filterBand}
              onChange={(e) => {
                setFilterBand(e.target.value)
                setExpanded(null)
                setPage(1)
                syncToUrl()
              }}
              className="input"
            >
              <option value="all">All risk levels</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label htmlFor="page-size" className="label">Rows per page</label>
            <select
              id="page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setExpanded(null)
                setPage(1)
                syncToUrl()
              }}
              className="input"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p id="results-summary" className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
            {rangeSummary}
          </p>
          {narrowing && (
            <button
              type="button"
              className="text-sm font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
              onClick={clearFilters}
            >
              Clear search and filters
            </button>
          )}
        </div>

        {pageRows.length === 0 ? (
          <div className="mt-6">
            {results.length === 0 ? (
              <EmptyState title="This batch has no rows" message="Try uploading a different CSV file." />
            ) : (
              <EmptyState
                title="No rows match"
                message="Try a different search or risk level."
                actionLabel="Clear search and filters"
                onAction={clearFilters}
              />
            )}
          </div>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm" aria-describedby="results-summary">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <SortHeader label="Row" sortKey="row" sort={sort} onSort={handleSort} />
                    <SortHeader label="Amount" sortKey="amount" sort={sort} onSort={handleSort} />
                    <th scope="col" className="py-2 pr-3 font-medium">Product</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Card</th>
                    <SortHeader label="Risk score" sortKey="score" sort={sort} onSort={handleSort} />
                    <SortHeader label="Risk level" sortKey="band" sort={sort} onSort={handleSort} />
                    <th scope="col" className="py-2 pr-3 font-medium">Your mark</th>
                    <th scope="col" className="py-2 font-medium"><span className="sr-only">Reasons</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => {
                    const tx = r.transaction || {}
                    const isOpen = expanded === r.row_index
                    const rowError = r.error ? formatRowError(r.error) || 'Invalid row.' : null
                    const reasonsId = `reasons-${r.row_index}`
                    return (
                      <Fragment key={r.row_index}>
                        <tr className="border-b border-slate-100 align-top hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
                          <td className="py-2.5 pr-3">
                            <Link to={`/transaction/${r.row_index}${batchQuery}`} className="font-semibold">
                              {r.row_index + 1}
                            </Link>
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
                          <td className="py-2.5 pr-3">
                            <MarkButtons value={r.user_label ?? null} onChange={(label) => handleMark(r.row_index, label)} />
                          </td>
                          <td className="py-2.5 text-right">
                            {(r.top_reasons || []).length > 0 ? (
                              <button
                                type="button"
                                className="whitespace-nowrap text-sm font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
                                aria-expanded={isOpen}
                                aria-controls={isOpen ? reasonsId : undefined}
                                onClick={() => setExpanded(isOpen ? null : r.row_index)}
                              >
                                {isOpen ? 'Hide reasons' : 'Reasons'}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500 dark:text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr id={reasonsId} className="border-b border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/40">
                            <td colSpan={8} className="pb-4 pt-1">
                              <ReasonList reasons={r.top_reasons} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <p className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
                  Page {currentPage} of {totalPages}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setPage(Math.max(1, currentPage - 1))
                      setExpanded(null)
                      syncToUrl()
                    }}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setPage(Math.min(totalPages, currentPage + 1))
                      setExpanded(null)
                      syncToUrl()
                    }}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
