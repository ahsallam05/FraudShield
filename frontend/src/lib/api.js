// API helpers — all requests use the relative /api base so the Vite dev
// server proxies to the FastAPI backend (http://localhost:8000) and the
// production build is served by the backend itself on the same origin.

const BASE = '/api'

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
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d) => d?.msg || JSON.stringify(d)).join('; ')
          : fieldErrors || data?.message || `Request failed with status ${res.status}`
    const err = new Error(message)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

export async function getHealth() {
  const res = await fetch(`${BASE}/health`)
  return handleResponse(res)
}

export async function getSamples() {
  const res = await fetch(`${BASE}/samples`)
  return handleResponse(res)
}

export async function predictTransaction(transaction) {
  const res = await fetch(`${BASE}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(transaction),
  })
  return handleResponse(res)
}

export async function predictBatch(file) {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(`${BASE}/predict/batch`, {
    method: 'POST',
    body: form,
  })
  return handleResponse(res)
}

export async function getModelInfo() {
  const res = await fetch(`${BASE}/model/info`)
  return handleResponse(res)
}
