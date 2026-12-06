// File downloads shared by the upload and results pages.

/**
 * Trigger a browser download for a Blob.
 *
 * The anchor must be in the document for some browsers, and the object URL
 * must not be revoked in the same tick as the click — doing that can cancel
 * the download before it starts.
 */
export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Build a stable, filesystem-safe CSV name from the uploaded filename. */
export function batchCsvFilename(filename) {
  const date = new Date().toISOString().slice(0, 10)
  const base = String(filename || 'batch')
    .replace(/\.csv$/i, '')
    .replace(/[^a-z0-9._-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'batch'
  return `fraudshield-${base}-${date}.csv`
}
