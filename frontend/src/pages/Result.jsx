import { Link, useLocation } from 'react-router-dom'
import RiskBadge from '../components/RiskBadge.jsx'
import ReasonList from '../components/ReasonList.jsx'
import EmptyState from '../components/EmptyState.jsx'

function fmtScore(score) {
  if (typeof score !== 'number') return '—'
  return score.toFixed(3)
}

function fmtScoreText(score) {
  if (typeof score !== 'number') return '—'
  return `Score ${fmtScore(score)}`
}

const NEXT_STEPS = {
  low: {
    heading: 'What this means',
    text: 'This transaction looks typical of legitimate transactions in the data. No special action is needed — process it as normal, and keep the usual monitoring in place.',
    actions: ['Process the transaction normally.', 'No manual review is required for this risk level.', 'If new information arrives (for example a customer dispute), re-score the transaction.'],
  },
  medium: {
    heading: 'What this means',
    text: 'This transaction has some features associated with higher risk, but not enough to block it outright. It is worth a closer look before you decide.',
    actions: ['Send the transaction for manual review.', 'Check the reasons below against the customer\u2019s history and the order details.', 'Consider step-up verification (for example 3-D Secure or a confirmation message) before completing the order.'],
  },
  high: {
    heading: 'What this means',
    text: 'Several factors raised this transaction\u2019s score. Treat that as a strong signal to investigate — but remember it is still a risk indicator, not proof of fraud.',
    actions: ['Hold the transaction and send it for manual review.', 'Contact the customer through a trusted channel to confirm the order.', 'Do not accuse the customer of fraud — the model can be wrong, and a high score alone is not evidence.'],
  },
}

export default function Result() {
  const location = useLocation()
  const result = location.state?.result || null

  if (!result) {
    return (
      <div className="py-8">
        <EmptyState
          title="No result to show yet"
          message="You arrived here directly, so there is no scored transaction to display. Score a transaction first and you will be taken to its result."
          actionLabel="Check a transaction"
          actionTo="/check"
        />
      </div>
    )
  }

  const band = String(result.risk_band || '').toLowerCase()
  const guide = NEXT_STEPS[band] || NEXT_STEPS.low
  const tx = result.transaction || {}

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="page-title">Transaction result</h1>
        <p className="page-subtitle">
          Risk level and score on a 0–1 scale. The score is a ranking, not a probability of
          fraud.
        </p>
      </div>

      <section className="card" aria-labelledby="verdict-heading">
        <h2 id="verdict-heading" className="sr-only">Risk level</h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <RiskBadge band={band} size="lg" />
          <div className="text-right">
            <p className="text-4xl font-bold tracking-tight text-slate-900" aria-label={`Risk score ${fmtScore(result.score)} out of 1`}>
              {fmtScoreText(result.score)}
            </p>
            <p className="mt-1 text-xs text-slate-500">A ranking, not a probability of fraud.</p>
          </div>
        </div>
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`Risk score ${fmtScore(result.score)} out of 1`}>
          <div
            className={`h-full rounded-full ${band === 'high' ? 'bg-red-500' : band === 'medium' ? 'bg-amber-500' : 'bg-green-500'}`}
            style={{ width: `${Math.max(0, Math.min(100, (result.score ?? 0) * 100))}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">0 = lowest risk score · 1 = highest risk score</p>
        {result.model_version && (
          <p className="mt-3 text-xs text-slate-500">
            Model version: <code>{result.model_version}</code>
            {result.is_mock ? ' · Demo model' : ''}
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="reasons-heading">
        <h2 id="reasons-heading" className="section-title">Main factors that raised this score</h2>
        <p className="mt-1 text-sm text-slate-600">
          These are the fields whose values are most associated with higher risk in the training
          data — they raised this score, but they are not proof of fraud.
        </p>
        <div className="mt-4">
          <ReasonList reasons={result.top_reasons} />
        </div>
      </section>

      <section className="card" aria-labelledby="next-heading">
        <h2 id="next-heading" className="section-title">{guide.heading}</h2>
        <p className="mt-2 text-sm text-slate-700">{guide.text}</p>
        <h3 className="mt-4 text-sm font-semibold text-slate-900">What to do next</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {guide.actions.map((a) => <li key={a}>{a}</li>)}
        </ul>
      </section>

      {Object.keys(tx).length > 0 && (
        <section className="card" aria-labelledby="tx-heading">
          <h2 id="tx-heading" className="section-title">Transaction scored</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            {Object.entries(tx).map(([k, v]) => (
              <div key={k}>
                <dt className="font-medium text-slate-500">{k}</dt>
                <dd className="text-slate-900">{String(v)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <p className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
        <strong>Disclaimer:</strong> this is a risk indicator from the trained model, not a
        verdict and not a probability of fraud. A human reviewer should make the final decision,
        especially for medium- and high-risk transactions.
      </p>

      <div className="flex flex-wrap gap-3">
        <Link to="/check" className="btn-primary">Check another transaction</Link>
        <Link to="/batch" className="btn-secondary">Score a batch instead</Link>
      </div>
    </div>
  )
}
