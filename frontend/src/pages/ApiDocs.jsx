const ENDPOINTS = [
  {
    method: 'GET', path: '/api/health', title: 'Health check',
    description: 'Returns service status, active predictor, and the loaded model version.',
    request: `curl http://localhost:8000/api/health`,
    response: `{
  "status": "ok",
  "model_version": "v1.0.0",
  "is_mock": false,
  "predictor": "real"
}`,
  },
  {
    method: 'POST', path: '/api/predict/batch', title: 'Score a batch (CSV upload)',
    description: 'Upload a CSV file as multipart form data with the file field named “file”. Must include a TransactionAmt column (case-insensitive); ProductCD, card4 and card6 are required per row, and other IEEE-CIS columns are optional. Max 5 MB / 1,000 rows. Whole-file errors (empty_file, file_too_large, invalid_csv, missing_column, too_many_rows) return HTTP 400.',
    request: `curl -X POST http://localhost:8000/api/predict/batch \\
  -F "file=@transactions.csv"`,
    response: `{
  "model_version": "v1.0.0",
  "is_mock": false,
  "summary": { "total": 2, "low": 1, "medium": 0, "high": 1, "mean_score": 0.3671 },
  "results": [
    {
      "row_index": 0,
      "score": 0.0226,
      "risk_band": "low",
      "top_reasons": [
        { "feature": "TransactionAmt", "label": "Transaction amount", "direction": "increases", "impact": 0.142 }
      ],
      "transaction": { "TransactionAmt": 249.99, "ProductCD": "W", "card4": "visa", "card6": "credit" },
      "error": null
    }
  ]
}`,
  },
  {
    method: 'POST', path: '/api/predict/batch/json', title: 'Score a batch (JSON records)',
    description: 'Send a JSON body with a "records" array (up to 1,000 transaction objects). Used by the Results page Re-score batch action. Returns the same summary and per-row result format as CSV upload. Empty arrays (empty_records) or >1,000 records (too_many_rows) return HTTP 400.',
    request: `curl -X POST http://localhost:8000/api/predict/batch/json \\
  -H "Content-Type: application/json" \\
  -d '{"records":[{"TransactionAmt":100,"ProductCD":"W","card4":"visa","card6":"debit"}]}'`,
    response: `{
  "model_version": "v1.0.0",
  "is_mock": false,
  "summary": { "total": 1, "low": 1, "medium": 0, "high": 0, "mean_score": 0.0184 },
  "results": [
    {
      "row_index": 0,
      "score": 0.0184,
      "risk_band": "low",
      "top_reasons": [...],
      "transaction": { "TransactionAmt": 100, "ProductCD": "W", "card4": "visa", "card6": "debit" },
      "error": null
    }
  ]
}`,
  },
  {
    method: 'GET', path: '/api/model/info', title: 'Model information',
    description: 'Returns details about the model: type, dataset summary, per-fold validation metrics, the weighted vs. unweighted comparison, top feature importances and limitations.',
    request: `curl http://localhost:8000/api/model/info`,
    response: `{
  "model_type": "LightGBM (unweighted)",
  "model_version": "v1.0.0",
  "is_mock": false,
  "metrics": { "lightgbm": { "mean_roc_auc": 0.9175, "mean_pr_auc": 0.6056, ... } },
  "variant_metrics": { ... },
  "top_features": [ ... ],
  "limitations": [ ... ]
}`,
  },
]

const METHOD_COLORS = {
  GET: 'bg-green-100 text-green-800 dark:bg-green-950/70 dark:text-green-300',
  POST: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
}

const FIELDS = [
  { name: 'TransactionAmt', type: 'number', required: 'Yes', notes: 'Greater than 0, at most 1,000,000.' },
  { name: 'ProductCD', type: 'string', required: 'Yes', notes: 'One of W, C, H, R, S.' },
  { name: 'card4', type: 'string', required: 'Yes', notes: 'visa, mastercard, american express, discover.' },
  { name: 'card6', type: 'string', required: 'Yes', notes: 'debit, credit or charge card.' },
  { name: 'P_emaildomain', type: 'string', required: 'No', notes: 'Purchaser email domain, e.g. gmail.com.' },
  { name: 'R_emaildomain', type: 'string', required: 'No', notes: 'Recipient email domain.' },
  { name: 'DeviceType', type: 'string', required: 'No', notes: 'desktop or mobile.' },
  { name: 'hour', type: 'integer', required: 'No', notes: '0–23.' },
  { name: 'day_of_week', type: 'integer', required: 'No', notes: '0–6 (0 = Monday).' },
]

export default function ApiDocs() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="page-title">API documentation</h1>
        <p className="page-subtitle">
          The FraudShield backend is a FastAPI service. All endpoints live under the relative{' '}
          <code>/api</code> base path, and interactive OpenAPI docs are served at{' '}
          <a href="/docs" className="font-medium underline">/docs</a>.
        </p>
      </div>

      <section aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="section-title text-xl">Transaction fields</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <th scope="col" className="px-4 py-3 font-medium">Field</th>
                <th scope="col" className="px-4 py-3 font-medium">Type</th>
                <th scope="col" className="px-4 py-3 font-medium">Required</th>
                <th scope="col" className="px-4 py-3 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map((f) => (
                <tr key={f.name} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="px-4 py-2.5 font-mono text-[13px] text-slate-900 dark:text-slate-100">{f.name}</td>
                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{f.type}</td>
                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{f.required}</td>
                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{f.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Extra fields are allowed and passed through.</p>
      </section>

      <section className="space-y-6" aria-labelledby="endpoints-heading">
        <h2 id="endpoints-heading" className="section-title text-xl">Endpoints</h2>
        {ENDPOINTS.map((e) => (
          <article key={e.path + e.method} className="card">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${METHOD_COLORS[e.method]}`}>{e.method}</span>
              <code className="text-sm font-semibold text-slate-900 dark:text-slate-100">{e.path}</code>
              <span className="text-sm text-slate-500 dark:text-slate-400">— {e.title}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{e.description}</p>
            {e.request && (
              <div className="mt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Example request</h3>
                <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs text-slate-100 dark:border-slate-700 dark:bg-slate-950">{e.request}</pre>
              </div>
            )}
            {e.response && (
              <div className="mt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Example response (200)</h3>
                <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs text-slate-100 dark:border-slate-700 dark:bg-slate-950">{e.response}</pre>
              </div>
            )}
          </article>
        ))}
      </section>

      <section className="card" aria-labelledby="notes-heading">
        <h2 id="notes-heading" className="section-title">Notes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
          <li><code>score</code> is a risk score from 0 to 1 — it is not a probability of fraud.</li>
          <li><code>risk_band</code> is one of <code>low</code> (&lt; 0.048), <code>medium</code> (0.048–&lt; 0.161), or <code>high</code> (≥ 0.161).</li>
          <li>Malformed, empty, missing-column, or oversized batch requests return HTTP 400 with an <code>error</code> code and a <code>message</code>; invalid JSON payloads return HTTP 422 with an <code>errors</code> list.</li>
          <li>
            Invalid rows do not fail the batch: they appear in <code>results</code> with{' '}
            <code>score: null</code> and an <code>error</code> string, and are excluded from the
            risk counts.
          </li>
        </ul>
      </section>
    </div>
  )
}
