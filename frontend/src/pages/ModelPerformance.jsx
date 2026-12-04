import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { getModelInfo } from '../lib/api.js'
import MetricCard from '../components/MetricCard.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'

function fmt(value, digits = 3) {
  if (typeof value !== 'number') return '—'
  // toFixed() can round 0.9175 down because of binary representation; round
  // half-up first so displayed notebook metrics match the published values.
  const factor = 10 ** digits
  return (Math.round((value + Number.EPSILON) * factor) / factor).toFixed(digits)
}

function pick(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined
  for (const k of keys) if (obj[k] !== undefined && obj[k] !== null) return obj[k]
  return undefined
}

// Each weighted/unweighted entry nests its model metrics, e.g.
// { lightgbm: {...}, decision_tree: {...}, is_mock: true }.
function approachMetrics(entry) {
  if (!entry || typeof entry !== 'object') return {}
  return entry.lightgbm || entry
}

export default function ModelPerformance() {
  const [info, setInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      setInfo(await getModelInfo())
    } catch (e) {
      setError(e.message || 'Could not load model information.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const folds = useMemo(() => {
    if (!info) return []
    // The API nests per-fold metrics under metrics.lightgbm; accept flat
    // shapes too so older/newer payloads keep working.
    const raw =
      info.metrics?.lightgbm?.per_fold ||
      info.folds ||
      info.per_fold ||
      info.fold_metrics ||
      info.metrics_per_fold
    if (!Array.isArray(raw)) return []
    return raw.map((f, i) => ({
      fold: f.month != null ? `Month ${f.month}` : f.fold ?? f.name ?? `Fold ${i + 1}`,
      roc_auc: pick(f, ['roc_auc', 'rocAUC', 'auc']),
      pr_auc: pick(f, ['pr_auc', 'prAUC', 'average_precision', 'ap']),
      recall_at_1pct: pick(f, ['recall_at_1pct', 'recall_at_1', 'recall@1%']),
    }))
  }, [info])

  const importances = useMemo(() => {
    if (!info) return []
    const raw = info.top_features || info.feature_importances || info.top_feature_importances
    if (!Array.isArray(raw)) return []
    return raw
      .map((f) => ({
        feature: typeof f === 'string' ? f : f.feature || f.name,
        importance: typeof f === 'number' ? f : pick(f, ['importance', 'value', 'gain']),
      }))
      .filter((f) => f.feature)
      .slice(0, 15)
  }, [info])

  const comparison = useMemo(() => {
    if (!info) return null
    return info.weighted_vs_unweighted || info.class_weight_comparison || info.weighting_comparison || null
  }, [info])

  const overall = info?.metrics?.lightgbm || info?.overall_metrics || info?.metrics || info || {}
  const rocAuc = pick(overall, ['mean_roc_auc', 'roc_auc', 'rocAUC', 'auc'])
  const prAuc = pick(overall, ['mean_pr_auc', 'pr_auc', 'prAUC', 'average_precision'])
  const recall = pick(overall, ['mean_recall_at_1pct', 'recall_at_1pct', 'recall_at_1', 'recall@1%'])

  if (loading) return <Loading message="Loading model performance…" />
  if (error) return <ErrorState title="Could not load model performance" message={error} onRetry={load} />
  if (!info) return <EmptyState title="No model information available" message="The backend returned no model details." actionLabel="Try again" actionTo="/performance" />

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Model performance</h1>
        <p className="page-subtitle">
          How the model was validated and how well it separates fraudulent from legitimate
          transactions. Scores are risk scores — not probabilities of fraud.
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Model type: <strong className="text-slate-700">{info.model_type || 'Not reported'}</strong>
          {' · '}Model version: <code>{info.model_version || 'Not reported'}</code>
          {info.is_mock ? ' · Demo model — figures come from the placeholder predictor' : ''}
          {info.training_period ? ` · Training period: ${info.training_period}` : ''}
        </p>
      </div>

      <section aria-labelledby="metrics-heading">
        <h2 id="metrics-heading" className="section-title">Headline metrics</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <MetricCard
            label="ROC-AUC"
            value={fmt(rocAuc)}
            hint="How well the model ranks fraud above legitimate transactions (1.0 is perfect)."
            footnote={folds.length ? `Mean across ${folds.length} folds.` : undefined}
          />
          <MetricCard
            label="PR-AUC"
            value={fmt(prAuc)}
            hint="Precision–recall area — the more informative metric when only 3.5% of transactions are fraud."
          />
          <MetricCard
            label="Recall @ 1% alert rate"
            value={fmt(recall)}
            hint="Share of fraud caught when only the riskiest 1% of transactions are flagged for review."
          />
        </div>
        {rocAuc === undefined && prAuc === undefined && recall === undefined && (
          <p className="mt-3 text-sm text-slate-500">
            The backend did not report headline metrics in a recognised field. Per-fold details
            below may still be available.
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="folds-heading">
        <h2 id="folds-heading" className="section-title">Per-fold validation (forward-chaining monthly folds)</h2>
        <p className="mt-1 text-sm text-slate-600">
          The model is trained on past months and tested on the following month, so the metrics
          reflect performance on genuinely future data — not on data it has already seen.
        </p>
        {folds.length === 0 ? (
          <div className="mt-4"><EmptyState title="No per-fold data" message="The backend did not return per-fold metrics." /></div>
        ) : (
          <>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={folds} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="fold" />
                  <YAxis domain={[0, 1]} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="roc_auc" name="ROC-AUC" stroke="#4f46e5" strokeWidth={2} dot />
                  <Line type="monotone" dataKey="pr_auc" name="PR-AUC" stroke="#059669" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th scope="col" className="py-2 pr-3 font-medium">Fold</th>
                    <th scope="col" className="py-2 pr-3 font-medium">ROC-AUC</th>
                    <th scope="col" className="py-2 pr-3 font-medium">PR-AUC</th>
                    <th scope="col" className="py-2 font-medium">Recall @ 1%</th>
                  </tr>
                </thead>
                <tbody>
                  {folds.map((f) => (
                    <tr key={String(f.fold)} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-medium">{f.fold}</td>
                      <td className="py-2 pr-3">{fmt(f.roc_auc)}</td>
                      <td className="py-2 pr-3">{fmt(f.pr_auc)}</td>
                      <td className="py-2">{fmt(f.recall_at_1pct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="card" aria-labelledby="weighting-heading">
        <h2 id="weighting-heading" className="section-title">Weighted vs. unweighted training</h2>
        <p className="mt-1 text-sm text-slate-600">
          Only 3.5% of transactions are fraud, so the model can look accurate by almost never
          flagging anything. Class weighting makes fraud errors cost more during training, so the
          model actually learns to catch fraud.
        </p>
        {comparison ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th scope="col" className="py-2 pr-3 font-medium">Approach</th>
                  <th scope="col" className="py-2 pr-3 font-medium">ROC-AUC</th>
                  <th scope="col" className="py-2 pr-3 font-medium">PR-AUC</th>
                  <th scope="col" className="py-2 font-medium">Recall @ 1%</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(comparison).map(([name, m]) => (
                  <tr key={name} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-medium capitalize">
                      {name.replace(/_/g, ' ')}
                      {m?.is_mock && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">
                          mock estimate
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3">{fmt(pick(approachMetrics(m), ['mean_roc_auc', 'roc_auc', 'rocAUC']))}</td>
                    <td className="py-2 pr-3">{fmt(pick(approachMetrics(m), ['mean_pr_auc', 'pr_auc', 'prAUC']))}</td>
                    <td className="py-2">{fmt(pick(approachMetrics(m), ['mean_recall_at_1pct', 'recall_at_1pct', 'recall_at_1']))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {Object.values(comparison).some((m) => m?.is_mock) && (
              <p className="mt-2 text-xs text-amber-800">
                Rows marked “mock estimate” are illustrative placeholders, not measured notebook
                results.
              </p>
            )}
          </div>
        ) : (
          <p className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
            <strong>Placeholder:</strong> the backend did not return a weighted vs. unweighted
            comparison, so no figures are shown here. Values will appear once the model team
            publishes them.
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="features-heading">
        <h2 id="features-heading" className="section-title">Most important features</h2>
        {importances.length === 0 ? (
          <div className="mt-4"><EmptyState title="No feature importances" message="The backend did not return feature importances." /></div>
        ) : (
          <div className="mt-4 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={importances} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis type="category" dataKey="feature" width={140} />
                <Tooltip />
                <Bar dataKey="importance" name="Importance" fill="#4f46e5" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="mt-3 text-sm text-slate-600">
          Importance shows which fields the model leans on most. It does not say <em>why</em> a
          field matters — for a single transaction, use the reasons on the{' '}
          <Link to="/result">result page</Link> instead.
        </p>
      </section>

      {Array.isArray(info.limitations) && info.limitations.length > 0 && (
        <section className="card" aria-labelledby="limits-heading">
          <h2 id="limits-heading" className="section-title">Model limitations</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {info.limitations.map((l, i) => <li key={i}>{typeof l === 'string' ? l : JSON.stringify(l)}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
