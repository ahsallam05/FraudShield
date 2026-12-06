const ENDPOINTS = [
  {
    method: 'GET', path: '/api/health', title: 'Health check',
    description: 'Returns service status and the model version.',
    request: null,
  },
  {
    method: 'POST', path: '/api/predict/batch', title: 'Score a batch (CSV upload)',
    description: 'Upload a CSV file as multipart form data with the file field named “file”. Each row needs TransactionAmt, ProductCD, card4 and card6; other fields are optional. Max 5 MB / 1,000 rows. Returns a summary plus one result per row.',
    request: `curl -X POST http://localhost:8000/api/predict/batch \\
  -F "file=@transactions.csv"`,
  },
  {
    method: 'POST', path: '/api/predict/batch/json', title: 'Score a batch (JSON records)',
    description: 'Send a JSON body with a "records" array (up to 1,000 transaction objects). Used by the Results page Re-score batch action. Returns the same summary and per-row result format as CSV upload.',
    request: `curl -X POST http://localhost:8000/api/predict/batch/json \\
  -H "Content-Type: application/json" \\
  -d '{"records":[{"TransactionAmt":100,"ProductCD":"W","card4":"visa","card6":"debit"}]}'`,
  },
  {
    method: 'GET', path: '/api/model/info', title: 'Model information',
    description: 'Returns details about the model: type, training period, per-fold metrics, the weighted vs. unweighted comparison, top feature importances and limitations. Fields are rendered defensively — the frontend handles missing fields gracefully.',
    request: null,
  },
]

const METHOD_COLORS = {
  GET: 'bg-green-100 text-green-800',
  POST: 'bg-blue-100 text-blue-800',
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
          <code>/api</code> base path. This page is the API documentation.
        </p>
      </div>

      <section aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="section-title text-xl">Transaction fields</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th scope="col" className="px-4 py-3 font-medium">Field</th>
                <th scope="col" className="px-4 py-3 font-medium">Type</th>
                <th scope="col" className="px-4 py-3 font-medium">Required</th>
                <th scope="col" className="px-4 py-3 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map((f) => (
                <tr key={f.name} className="border-b border-slate-100">
                  <td className="px-4 py-2.5 font-mono text-[13px]">{f.name}</td>
                  <td className="px-4 py-2.5 text-slate-700">{f.type}</td>
                  <td className="px-4 py-2.5 text-slate-700">{f.required}</td>
                  <td className="px-4 py-2.5 text-slate-700">{f.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-500">Extra fields are allowed and passed through.</p>
      </section>

      <section className="space-y-6" aria-labelledby="endpoints-heading">
        <h2 id="endpoints-heading" className="section-title text-xl">Endpoints</h2>
        {ENDPOINTS.map((e) => (
          <article key={e.path + e.method} className="card">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${METHOD_COLORS[e.method]}`}>{e.method}</span>
              <code className="text-sm font-semibold text-slate-900">{e.path}</code>
              <span className="text-sm text-slate-500">— {e.title}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700">{e.description}</p>
            {e.request && (
              <div className="mt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Example request</h3>
                <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{e.request}</pre>
              </div>
            )}
          </article>
        ))}
      </section>

      <section className="card" aria-labelledby="notes-heading">
        <h2 id="notes-heading" className="section-title">Notes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li><code>score</code> is a risk score from 0 to 1 — it is not a probability of fraud.</li>
          <li><code>risk_band</code> is one of <code>low</code>, <code>medium</code> or <code>high</code>.</li>
          <li>Malformed, empty or oversized CSVs return HTTP 400 with an <code>error</code> code and a <code>message</code>.</li>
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
