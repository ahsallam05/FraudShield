import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer,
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

function fmtMeanStd(mean, std, digits = 3) {
  if (typeof mean !== 'number') return '—'
  if (typeof std !== 'number') return fmt(mean, digits)
  return `${fmt(mean, digits)} ± ${fmt(std, digits)}`
}

function pick(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined
  for (const k of keys) if (obj[k] !== undefined && obj[k] !== null) return obj[k]
  return undefined
}

// Precision and recall are measured at the project's review budget: about 3.5%
// of transactions are sent to review (thresholds.json review_fraction).
const REVIEW_BUDGET = '~3.5%'

// variant_metrics entries in display order: key -> fallback label
const VARIANTS = [
  ['decision_tree_unweighted', 'Decision Tree (unweighted)'],
  ['decision_tree_weighted', 'Decision Tree (weighted)'],
  ['lightgbm_unweighted', 'LightGBM (unweighted)'],
  ['lightgbm_weighted', 'LightGBM (weighted)'],
]

const METRICS = [
  ['roc_auc', 'ROC-AUC', ['roc_auc', 'mean_roc_auc', 'rocAUC']],
  ['pr_auc', 'PR-AUC', ['pr_auc', 'mean_pr_auc', 'prAUC']],
  ['precision', 'Precision', ['precision', 'mean_precision']],
  ['recall', 'Recall', ['recall', 'mean_recall']],
  ['f1', 'F1', ['f1', 'mean_f1']],
]

function buildComparison(info) {
  const variants = info?.variant_metrics
  if (variants && typeof variants === 'object') {
    return VARIANTS.filter(([key]) => variants[key]).map(([key, fallback]) => ({
      key,
      label: variants[key].label || fallback,
      mean: variants[key].mean || {},
      std: variants[key].std || {},
    }))
  }
  // Older payloads nest the comparison under weighted_vs_unweighted.
  const raw = info?.weighted_vs_unweighted
  if (!raw || typeof raw !== 'object') return []
  const rows = []
  for (const group of ['unweighted', 'weighted']) {
    const entry = raw[group]
    if (!entry || typeof entry !== 'object') continue
    for (const [model, label] of [['decision_tree', 'Decision Tree'], ['lightgbm', 'LightGBM']]) {
      const m = entry[model]
      if (!m || typeof m !== 'object') continue
      rows.push({
        key: `${model}_${group}`,
        label: `${label} (${group})`,
        mean: m,
        std: { roc_auc: m.std_roc_auc, pr_auc: m.std_pr_auc },
      })
    }
  }
  return rows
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
      setError({ message: e.message || 'Could not load model information.', network: Boolean(e.network) })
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
    }))
  }, [info])

  const comparison = useMemo(() => buildComparison(info), [info])

  const topFeatures = useMemo(() => {
    if (!Array.isArray(info?.top_features)) return []
    return info.top_features
      .filter((f) => f && typeof f.feature === 'string' && typeof f.importance === 'number')
      .slice(0, 10)
  }, [info])

  const featureMax = topFeatures.reduce((max, f) => Math.max(max, f.importance), 0)

  const overall = info?.metrics?.lightgbm || info?.overall_metrics || info?.metrics || info || {}
  const spread = info?.variant_metrics?.lightgbm_unweighted?.std || {}
  const rocAuc = pick(overall, ['mean_roc_auc', 'roc_auc', 'rocAUC', 'auc'])
  const prAuc = pick(overall, ['mean_pr_auc', 'pr_auc', 'prAUC', 'average_precision'])
  const precision = pick(overall, ['mean_precision', 'precision'])
  const recall = pick(overall, ['mean_recall', 'recall'])
  const f1 = pick(overall, ['mean_f1', 'f1'])
  const foldCount = folds.length

  if (loading) return <Loading message="Loading model performance…" />
  if (error) {
    return (
      <ErrorState
        headingLevel={1}
        title="Could not load model performance"
        message={error.message}
        showDevHint={error.network}
        onRetry={load}
      />
    )
  }
  if (!info) {
    return (
      <EmptyState
        headingLevel={1}
        title="No model information available"
        message="The backend returned no model details."
        actionLabel="Try again"
        onAction={load}
      />
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Model performance</h1>
        <p className="page-subtitle">
          How the model was validated and how well it separates fraudulent from legitimate
          transactions. Scores are risk scores — not probabilities of fraud.
        </p>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Model type: <strong className="text-slate-700 dark:text-slate-200">{info.model_type || 'Not reported'}</strong>
          {' · '}Model version: <code>{info.model_version || 'Not reported'}</code>
          {info.training_period ? ` · Training period: ${info.training_period}` : ''}
        </p>
      </div>

      <section aria-labelledby="metrics-heading">
        <h2 id="metrics-heading" className="section-title">Headline metrics</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard
            label="ROC-AUC"
            value={fmt(rocAuc)}
            hint="How well the model ranks fraud above legitimate transactions (1.0 is perfect)."
            footnote={foldCount ? `${fmt(spread.roc_auc)} std across ${foldCount} folds.` : undefined}
          />
          <MetricCard
            label="PR-AUC"
            value={fmt(prAuc)}
            hint="Precision–recall area — the more informative metric when only 3.5% of transactions are fraud."
            footnote={foldCount ? `${fmt(spread.pr_auc)} std across ${foldCount} folds.` : undefined}
          />
          <MetricCard
            label={`Precision @ ${REVIEW_BUDGET} review budget`}
            value={fmt(precision)}
            hint="Of the transactions flagged for review, the share that are actually fraud."
          />
          <MetricCard
            label={`Recall @ ${REVIEW_BUDGET} review budget`}
            value={fmt(recall)}
            hint="Of all fraud, the share caught when only the riskiest transactions go to review."
          />
          <MetricCard
            label={`F1 @ ${REVIEW_BUDGET} review budget`}
            value={fmt(f1)}
            hint="Harmonic mean of precision and recall at the review budget."
          />
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Precision and recall are measured at the project&apos;s review budget: roughly 3.5% of
          transactions are flagged for review, not 1% or 50%. At that capacity, precision is the
          share of flagged transactions that are fraud and recall is the share of all fraud that is
          caught — so the numbers describe a realistic review queue rather than an idealised one.
        </p>
      </section>

      <section className="card" aria-labelledby="folds-heading">
        <h2 id="folds-heading" className="section-title">Per-fold validation (forward-chaining monthly folds)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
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
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="fold"
                    tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--chart-grid)' }}
                  />
                  <YAxis
                    domain={[0, 1]}
                    width={36}
                    tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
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
                  <Line type="monotone" dataKey="roc_auc" name="ROC-AUC" stroke="var(--brand-600)" strokeWidth={2} dot />
                  <Line
                    type="monotone"
                    dataKey="pr_auc"
                    name="PR-AUC"
                    stroke="var(--chart-secondary)"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    dot
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <th scope="col" className="py-2 pr-3 font-medium">Fold</th>
                    <th scope="col" className="py-2 pr-3 font-medium">ROC-AUC</th>
                    <th scope="col" className="py-2 font-medium">PR-AUC</th>
                  </tr>
                </thead>
                <tbody>
                  {folds.map((f) => (
                    <tr key={String(f.fold)} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2 pr-3 font-medium">{f.fold}</td>
                      <td className="py-2 pr-3">{fmt(f.roc_auc)}</td>
                      <td className="py-2">{fmt(f.pr_auc)}</td>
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
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Only 3.5% of transactions are fraud, so class weighting makes each fraud case count more
          during training. It helped the Decision Tree but hurt LightGBM — so the app ships the
          unweighted model.
        </p>
        {comparison.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th scope="col" className="py-2 pr-3 font-medium">Approach</th>
                  {METRICS.map(([key, label]) => (
                    <th key={key} scope="col" className="py-2 pr-3 font-medium">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.key} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-3 font-medium">
                      {row.label}
                    </td>
                    {METRICS.map(([key, , aliases]) => (
                      <td key={key} className="py-2 pr-3">
                        {fmtMeanStd(pick(row.mean, aliases), row.std?.[key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Mean ± standard deviation across the five forward-chaining validation months.
            </p>
          </div>
        ) : (
          <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            The backend did not return a weighted vs. unweighted comparison, so no figures are shown here.
          </p>
        )}
        <div className="mt-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
          <p>
            Class weighting improved the Decision Tree&apos;s PR-AUC in 4 of 5 months (0.388 vs
            0.379 unweighted), but it lowered LightGBM&apos;s in all 5 months (0.572 vs 0.606
            unweighted), so the shipped model is the unweighted LightGBM.
          </p>
          <p>
            Weighting tells the model to treat a missed fraud as costlier than a false alarm, which
            helps a single tree focus on the rare class. For a boosted ensemble it distorts the
            probabilities each round is fitted on, so the model ends up worse at ranking fraud —
            weighting is not a free win.
          </p>
        </div>
      </section>

      {topFeatures.length > 0 && (
        <section className="card" aria-labelledby="features-heading">
          <h2 id="features-heading" className="section-title">Top features</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Gain-based importance from the shipped LightGBM: each feature&apos;s share of total
            split gain. A high value means the model relies on the feature more — not that the
            feature causes fraud.
          </p>
          <ol className="mt-4 space-y-3">
            {topFeatures.map((f) => (
              <li key={f.feature}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-mono text-[13px] font-medium text-slate-900 dark:text-slate-100">{f.feature}</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{(f.importance * 100).toFixed(1)}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-brand-600 dark:bg-brand-400"
                    style={{ width: `${featureMax ? (f.importance / featureMax) * 100 : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            V-features are anonymised Vesta features, so they cannot be given a business meaning.
            C1–C14 are counting features, card1–card6 are card details, D2 is a time-delta feature,
            and TransactionAmt is the transaction amount.
          </p>
        </section>
      )}

      {Array.isArray(info.limitations) && info.limitations.length > 0 && (
        <section className="card" aria-labelledby="limits-heading">
          <h2 id="limits-heading" className="section-title">Model limitations</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
            {info.limitations.map((l, i) => <li key={i}>{typeof l === 'string' ? l : JSON.stringify(l)}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
