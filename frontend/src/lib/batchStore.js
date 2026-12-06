// Compact batch results saved in this browser's IndexedDB — no database,
// no backend change. A batch result from /api/predict/batch already carries
// only the validated transaction fields (~9), a score, a band and the top 3
// reasons, so a compact row is about 20 fields. We never store all 433
// dataset columns. Only the last 10 batches are kept, this browser only.
//
// IndexedDB is async, so save/load are async. If IndexedDB is unavailable
// (or a write fails), results fall back to in-memory only for this page —
// they are never silently written back to localStorage. Batches saved by
// the older localStorage version are migrated into IndexedDB once, then
// the localStorage key is deleted so there is never a second copy.

const DB_NAME = 'fraudshield'
const DB_VERSION = 1
const STORE_NAME = 'batches'
const LEGACY_KEY = 'fraudshield.batches'
export const MAX_BATCHES = 10

const TX_FIELDS = [
  'TransactionAmt', 'ProductCD', 'card4', 'card6',
  'P_emaildomain', 'R_emaildomain', 'DeviceType', 'hour', 'day_of_week',
]

// In-memory fallback when IndexedDB is unavailable: this page only.
let memoryBatches = null
let idbAvailable = true
let migrationDone = false

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('IndexedDB open was blocked'))
  })
}

async function migrateLegacyBatches(db) {
  if (migrationDone) return
  migrationDone = true
  try {
    const raw = localStorage.getItem(LEGACY_KEY)
    if (!raw) return
    const legacy = JSON.parse(raw)
    if (!Array.isArray(legacy) || legacy.length === 0) {
      localStorage.removeItem(LEGACY_KEY)
      return
    }
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    for (const batch of legacy.slice(0, MAX_BATCHES)) {
      if (batch && batch.id != null) {
        store.put({
          ...batch,
          results: (batch.results || []).map((r) => ({ ...r, user_label: r.user_label ?? null })),
        })
      }
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    // Migration is best-effort: the old batches stay where they are and
    // nothing is lost from IndexedDB.
  }
}

async function readAllFromDb() {
  const db = await openDb()
  try {
    await migrateLegacyBatches(db)
    const batches = await requestToPromise(db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll())
    return Array.isArray(batches) ? batches : []
  } finally {
    db.close()
  }
}

function sortNewestFirst(batches) {
  return [...batches].sort((a, b) => (b.id || 0) - (a.id || 0))
}

export function compactRow(r) {
  const tx = {}
  for (const f of TX_FIELDS) {
    if (r.transaction && r.transaction[f] !== undefined && r.transaction[f] !== null) {
      tx[f] = r.transaction[f]
    }
  }
  // Keep any other fields the backend returned for this row, but nothing else.
  if (r.transaction) {
    for (const [k, v] of Object.entries(r.transaction)) {
      if (!(k in tx) && v !== undefined && v !== null) tx[k] = v
    }
  }
  return {
    row_index: r.row_index,
    score: r.score,
    risk_band: r.risk_band,
    error: r.error || null,
    top_reasons: Array.isArray(r.top_reasons) ? r.top_reasons.slice(0, 3) : [],
    // The user's own judgement, not the model: null until they mark the row.
    user_label: r.user_label ?? null,
    transaction: tx,
  }
}

export async function saveBatch({ filename, summary, model_version, results }) {
  const batch = {
    id: Date.now(),
    filename: filename || 'batch.csv',
    scoredAt: new Date().toISOString(),
    summary: summary || null,
    model_version: model_version || null,
    results: (results || []).map(compactRow),
  }
  if (!idbAvailable) {
    memoryBatches = [batch, ...(memoryBatches || [])].slice(0, MAX_BATCHES)
    return batch
  }
  try {
    const db = await openDb()
    try {
      await migrateLegacyBatches(db)
      const existing = await requestToPromise(db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll())
      const all = sortNewestFirst([batch, ...(Array.isArray(existing) ? existing : [])]).slice(0, MAX_BATCHES)
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      store.clear()
      for (const b of all) store.put(b)
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
    return batch
  } catch {
    // Storage full or unavailable: keep only the latest batch, in memory
    // if IndexedDB itself failed.
    idbAvailable = false
    memoryBatches = [batch]
    return batch
  }
}

export async function loadBatches() {
  if (!idbAvailable) return memoryBatches ? [...memoryBatches] : []
  try {
    return sortNewestFirst(await readAllFromDb())
  } catch {
    idbAvailable = false
    if (!memoryBatches) memoryBatches = []
    return [...memoryBatches]
  }
}

export async function loadLatestBatch() {
  return (await loadBatches())[0] || null
}

// Mark one row in a saved batch: label is 'fraud', 'legitimate' or null
// (null clears the mark). The label is the user's judgement only — it is
// never sent to the backend, never changes the score or band, and never
// retrains the model. Returns the updated batch, or null if not found.
export async function setRowLabel(batchId, rowIndex, label) {
  if (label !== null && label !== 'fraud' && label !== 'legitimate') {
    throw new Error("user_label must be 'fraud', 'legitimate' or null")
  }
  if (!idbAvailable) {
    const batch = (memoryBatches || []).find((b) => b.id === batchId)
    if (!batch) return null
    const row = (batch.results || []).find((r) => String(r.row_index) === String(rowIndex))
    if (!row) return null
    row.user_label = label
    return batch
  }
  try {
    const db = await openDb()
    try {
      const batch = await requestToPromise(db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(batchId))
      if (!batch) return null
      const row = (batch.results || []).find((r) => String(r.row_index) === String(rowIndex))
      if (!row) return null
      row.user_label = label
      await requestToPromise(db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(batch))
      return batch
    } finally {
      db.close()
    }
  } catch {
    idbAvailable = false
    return null
  }
}

export function toCsv(rows) {
  const header = ['row_index', 'score', 'risk_band', 'user_label', 'error', 'transaction']
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [header.join(',')]
  for (const r of rows) {
    lines.push([r.row_index, r.score ?? '', r.risk_band ?? '', r.user_label ?? '', r.error ?? '', JSON.stringify(r.transaction ?? {})].map(esc).join(','))
  }
  return lines.join('\n')
}

// One JSON file with every saved batch, for export. Every row carries
// user_label (null until the user marks it), score, band, top reasons
// and its transaction fields.
export function toHistoryJson(batches) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      batchCount: (batches || []).length,
      batches: (batches || []).map((b) => ({
        ...b,
        results: (b.results || []).map((r) => ({ ...r, user_label: r.user_label ?? null })),
      })),
    },
    null,
    2,
  )
}
