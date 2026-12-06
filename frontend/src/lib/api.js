// API helpers — all requests use the relative /api base so the Vite dev
// server proxies to the FastAPI backend (http://localhost:8000) and the
// production build is served by the backend itself on the same origin.

const BASE = '/api'
const TIMEOUT_MS = 180_000

async function handleResponse(res) {
  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    const detail = data?.detail
    const fieldErrors =
      Array.isArray(data?.errors) && data.errors.length
        ? data.errors
            .map((e) => `${e?.field ? `${e.field}: ` : ''}${e?.message || 'Invalid value'}`)
            .join('; ')
        : null
    const detailMessage = Array.isArray(detail)
      ? detail
          .map((item) => {
            const field = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : null
            return `${field ? `${field}: ` : ''}${item?.msg || 'Invalid value'}`
          })
          .join('; ')
      : typeof detail === 'string'
        ? detail
        : null
    // Vite's proxy returns an empty 5xx when the backend is unreachable;
    // a plain status code is not useful to the person using the app.
    const serverUnavailable = !data && res.status >= 500
    const message = serverUnavailable
      ? 'The server is unavailable. Try again in a moment.'
      : detailMessage || fieldErrors || data?.message || `Request failed with status ${res.status}`
    const err = new Error(message)
    err.status = res.status
    err.data = data
    err.network = serverUnavailable
    throw err
  }
  return data
}

async function request(path, options = {}) {
  let res
  try {
    const signal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(TIMEOUT_MS)
        : undefined
    res = await fetch(`${BASE}${path}`, { ...options, signal })
  } catch (cause) {
    const timedOut = cause?.name === 'TimeoutError' || cause?.name === 'AbortError'
    const err = new Error(
      timedOut
        ? 'The server took too long to respond. Try again.'
        : 'Could not reach the server. Check your connection and try again.',
    )
    err.network = true
    err.cause = cause
    throw err
  }
  return handleResponse(res)
}

export async function predictBatch(file) {
  const form = new FormData()
  form.append('file', file)
  return request('/predict/batch', { method: 'POST', body: form })
}

export async function predictBatchJson(records) {
  return request('/predict/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ records }),
  })
}

export async function getModelInfo() {
  return request('/model/info')
}
