import { useEffect, useState } from 'react'
import { getModelInfo } from '../lib/api.js'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'

const NOTES = [
  {
    title: 'A ranking, not a probability',
    text: 'The score orders transactions from least to most risky. A score of 0.8 does not mean “80% likely to be fraud” — it means the transaction ranks high on the model’s risk scale and deserves a closer look.',
  },
  {
    title: 'Partial transactions are indicative',
    text: 'Fields you omit are filled from typical default values, so a score for a partial transaction describes a hypothetical transaction close to yours — not a measurement of your exact transaction.',
  },
]

export default function Limitations() {
  const [limits, setLimits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const info = await getModelInfo()
      setLimits(Array.isArray(info?.limitations) ? info.limitations : [])
    } catch (e) {
      setError({ message: e.message || 'Could not load the model limitations.', network: Boolean(e.network) })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  if (loading) return <Loading message="Loading limitations…" />
  if (error) {
    return (
      <ErrorState
        headingLevel={1}
        title="Could not load limitations"
        message={error.message}
        showDevHint={error.network}
        onRetry={load}
      />
    )
  }
  if (limits.length === 0) {
    return (
      <EmptyState
        headingLevel={1}
        title="No limitations reported"
        message="The backend returned no model limitations."
        actionLabel="Try again"
        onAction={load}
      />
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="page-title">Limitations</h1>
        <p className="page-subtitle">
          What FraudShield cannot do — and why a risk score should always be the start of a
          decision, never the decision itself.
        </p>
      </div>
      <div className="space-y-4">
        {limits.map((l, i) => (
          <section key={i} className="card">
            <p className="text-sm text-slate-700 dark:text-slate-300">{typeof l === 'string' ? l : JSON.stringify(l)}</p>
          </section>
        ))}
        {NOTES.map((n) => (
          <section key={n.title} className="card">
            <h2 className="section-title">{n.title}</h2>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{n.text}</p>
          </section>
        ))}
      </div>
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
        <strong>Bottom line:</strong> use FraudShield to prioritise review, explain scores to
        reviewers, and catch more fraud with the same review effort — not to decide guilt.
      </p>
    </div>
  )
}
