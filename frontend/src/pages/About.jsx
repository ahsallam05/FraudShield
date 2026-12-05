const TEAM = [
  { role: 'ML teammate', text: 'Owns the model: feature work, training and validation on the IEEE-CIS dataset, and the exported LightGBM model the app scores with.' },
  { role: 'App developer', text: 'Owns this web app: the FastAPI backend, the React frontend, the API contract between them, and deployment.' },
  { role: 'Course supervisor', text: 'Sets the project brief and reviews the methodology — validation design, metric choice and honest reporting of limits.' },
]

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="page-title">About FraudShield</h1>
        <p className="page-subtitle">
          A university machine-learning course project: a fraud-detection web app built on the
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
          is deliberately swappable: the trained LightGBM model drops in behind the same
          interface, with a deterministic demo predictor available for development.
        </p>
        <p className="mt-2 text-sm text-slate-700">
          The goal is not just a working demo, but a defensible one: honest metrics, explainable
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
    </div>
  )
}
