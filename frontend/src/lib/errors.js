// Batch rows carry Pydantic's multi-line `str(exc)` when validation fails.
// The raw string is useful in logs, but unreadable in a table. This module
// turns it into short field messages such as:
//   "TransactionAmt must be greater than 0; card4 is required"
// It is display-only; saved batches keep the original error text.

const FIELD_LINE = /^[A-Za-z_][A-Za-z0-9_]*$/

function formatLimit(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toLocaleString('en-US') : value
}

function humanise(message) {
  return message
    .replace(/^Field required$/, 'is required')
    .replace(/^Input should be a valid number.*$/i, 'must be a number')
    .replace(/^Input should be a valid integer.*$/i, 'must be a whole number')
    .replace(/^Input should be greater than or equal to (.+)$/, (_, v) => `must be at least ${formatLimit(v)}`)
    .replace(/^Input should be less than or equal to (.+)$/, (_, v) => `must be at most ${formatLimit(v)}`)
    .replace(/^Input should be greater than (.+)$/, (_, v) => `must be greater than ${formatLimit(v)}`)
    .replace(/^Input should be less than (.+)$/, (_, v) => `must be less than ${formatLimit(v)}`)
    .replace(/^String should have at most (\d+) characters$/, (_, v) => `must be at most ${v} characters`)
    .replace(/^String should have at least (\d+) characters$/, (_, v) => `must be at least ${v} characters`)
    .replace(/^String should match pattern.*$/i, 'has an invalid format')
    .replace(/^Input should be a valid string.*$/i, 'must be text')
}

/**
 * Convert one row's backend error into a short, human-readable sentence.
 * Unknown formats fall back to a cleaned-up version of the original text.
 */
export function formatRowError(error) {
  if (!error) return ''
  const text = String(error).trim()
  if (!text) return ''

  const messages = []
  let field = null

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (/^\d+ validation errors? for /.test(trimmed)) continue
    if (trimmed.startsWith('For further information')) continue

    if (FIELD_LINE.test(line)) {
      field = line
      continue
    }
    if (!field) continue

    const typeAt = trimmed.indexOf(' [type=')
    let message = (typeAt === -1 ? trimmed : trimmed.slice(0, typeAt))
      .replace(/^Value error,\s*/, '')
      .trim()
    if (!message) continue

    message = humanise(message)
    const lower = message.toLowerCase()
    const startsWithField = lower === field.toLowerCase() || lower.startsWith(`${field.toLowerCase()} `)
    messages.push(startsWithField ? message : `${field} ${message}`)
  }

  if (messages.length > 0) return messages.join('; ')

  // Whole-file or unexpected errors: strip Pydantic noise and URLs.
  return text
    .replace(/\d+ validation errors? for \w+/g, '')
    .replace(/For further information.*$/gm, '')
    .replace(/\s*\[type=[^\]]*\]/g, '')
    .replace(/Value error,\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}
