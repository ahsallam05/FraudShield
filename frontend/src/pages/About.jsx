const DATASET_STATS = [
  { label: 'Transactions', value: '590,540' },
  { label: 'Fraud', value: '3.50%', note: '20,663 fraudulent transactions' },
  { label: 'Columns', value: '433' },
  { label: 'Time span', value: '6 months', note: 'Six 30-day blocks, months 0–5' },
]

const DATASET_GROUPS = [
  { name: 'Amount', text: 'TransactionAmt and its log transform — how much was spent.' },
  { name: 'Product', text: 'ProductCD (W, C, H, R, S) — what kind of product was bought.' },
  { name: 'Card', text: 'card1–card6 — card type, issuing bank and related card details.' },
  { name: 'Address', text: 'addr1, addr2 and distance fields — billing and shipping address signals.' },
  { name: 'Device', text: 'DeviceType, DeviceInfo and id_30 / id_31 — device and browser / operating system.' },
  { name: 'Email', text: 'P_emaildomain and R_emaildomain — purchaser and recipient email domains.' },
  { name: 'Anonymised V1–V28', text: 'Vesta Corporation engineered features. Their exact meaning is not published, so they are used as-is and cannot be given a business explanation.' },
  { name: 'Identity', text: 'id_01–id_38 and the identity table (144,233 rows) — device and account signals, available for only some transactions.' },
]

const TEAM = [
  { role: 'ML teammate', text: 'Owns the model: feature work, training and validation on the IEEE-CIS dataset, and the exported LightGBM model the app scores with.' },
  { role: 'App developer', text: 'Owns this web app: the FastAPI backend, the React frontend, the API contract between them, and deployment.' },
  { role: 'Methodology reviewer', text: 'Reviews the methodology — validation design, metric choice and honest reporting of limits.' },
]

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="page-title">About FraudShield</h1>
        <p className="page-subtitle">
          A fraud-detection web app for analysts, built on the
          IEEE-CIS dataset.
        </p>
      </div>

      <section className="card" aria-labelledby="project-heading">
        <h2 id="project-heading" className="section-title">The project</h2>
        <p className="mt-2 text-sm text-slate-700">
          FraudShield screens online transactions for fraud risk. The model is trained on the
          IEEE-CIS fraud-detection dataset — 590,540 transactions, of which 3.5% are fraud — and
          validated with forward-chaining monthly folds so the metrics reflect performance on
          future data. The app is built with a FastAPI backend and a React frontend, and the model
          is built around a clean predictor interface, with the trained LightGBM model
          scoring transactions behind it.
        </p>
        <p className="mt-2 text-sm text-slate-700">
          The goal is not just a working app, but a defensible one: honest metrics, explainable
          scores, and limitations stated up front.
        </p>
      </section>

      <section aria-labelledby="team-heading">
        <h2 id="team-heading" className="section-title text-xl">Team</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {TEAM.map((m) => (
            <article key={m.role} className="card">
              <h3 className="text-base font-semibold text-slate-900">{m.role}</h3>
              <p className="mt-2 text-sm text-slate-600">{m.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="card" aria-labelledby="data-heading">
        <h2 id="data-heading" className="section-title">Data &amp; tools</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>Dataset: IEEE-CIS Fraud Detection (Kaggle), 590,540 rows, 435 columns, 3.5% fraud.</li>
          <li>Model: unweighted LightGBM gradient boosting (class weighting hurt PR-AUC).</li>
          <li>Backend: FastAPI + Pydantic v2, one Docker container serving the API and the frontend.</li>
          <li>Frontend: React + Vite + Tailwind CSS + Recharts, React Router for navigation.</li>
        </ul>
      </section>

      <section aria-labelledby="dataset-heading">
        <h2 id="dataset-heading" className="section-title text-xl">Dataset</h2>
        <p className="mt-2 text-sm text-slate-700">
          The data behind the model: the IEEE-CIS Fraud Detection dataset, real card-not-present
          e-commerce transactions provided by Vesta Corporation.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {DATASET_STATS.map((s) => (
            <div key={s.label} className="card">
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{s.value}</p>
              {s.note && <p className="mt-1 text-sm text-slate-600">{s.note}</p>}
            </div>
          ))}
        </div>

        <div className="card mt-4">
          <h3 className="text-base font-semibold text-slate-900">Column groups</h3>
          <ul className="mt-3 space-y-3 text-sm text-slate-700">
            {DATASET_GROUPS.map((g) => (
              <li key={g.name}>
                <strong className="text-slate-900">{g.name}:</strong> {g.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="card mt-4">
          <h3 className="text-base font-semibold text-slate-900">Why the split is by month, not random</h3>
          <p className="mt-2 text-sm text-slate-700">
            Fraud patterns change over time, so a random train/test split would flatter the model:
            it could memorise patterns from the same period it is tested on. Instead the data is cut
            into six 30-day blocks and validated with forward chaining — train on earlier months,
            test on the next month, then roll the window forward. The reported metrics therefore
            reflect how the model would have performed on transactions it had genuinely never seen,
            in the order they happened.
          </p>
        </div>

        <div className="card mt-4">
          <h3 className="text-base font-semibold text-slate-900">Privacy</h3>
          <p className="mt-2 text-sm text-slate-700">
            The dataset contains no names and no real card numbers. Card details are reduced to
            coarse fields such as card type, and the V1–V28 features are anonymised. Uploaded batch
            files are scored in memory and are not stored on the server.
          </p>
        </div>
      </section>
    </div>
  )
}
