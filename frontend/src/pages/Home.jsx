import { Link } from 'react-router-dom'

const FEATURES = [
  {
    title: 'Review results',
    text: 'See the full results of your latest batch, with a summary of the riskiest rows and a detail page for each transaction.',
    to: '/results',
    cta: 'View results',
  },
  {
    title: 'Screen a whole file',
    text: 'Upload a CSV of transactions and get risk scores for every row, then filter and download the results.',
    to: '/batch',
    cta: 'Upload a batch',
  },
  {
    title: 'See how the model behaves',
    text: 'Per-fold validation metrics, weighted vs. unweighted training, and the features that matter most — with honest limits.',
    to: '/performance',
    cta: 'View model performance',
  },
]

const STEPS = [
  { n: '1', title: 'Upload a batch', text: 'A CSV file of transactions — amount, product, card type, device and timing, the fields the IEEE-CIS dataset provides.' },
  { n: '2', title: 'Get risk scores', text: 'A risk score from 0 to 1 and a Low / Medium / High risk level for every row, with the top reasons behind it.' },
  { n: '3', title: 'Decide with a human in the loop', text: 'High-risk transactions go to manual review. The score is an indicator, never a verdict.' },
]

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-brand-900 px-6 py-12 text-white sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-300">
          Fraud detection · IEEE-CIS dataset
        </p>
        <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Spot risky transactions before they cost you — and understand why.
        </h1>
        <p className="mt-4 max-w-2xl text-base text-brand-100">
          FraudShield screens online transactions with a machine-learning model trained on the
          IEEE-CIS fraud dataset (590,540 transactions, 3.5% fraud). Every score comes with a
          plain-language explanation, so reviewers can act with confidence — not guesswork.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/batch" className="btn bg-white text-brand-800 hover:bg-brand-50">
            Score a batch
          </Link>
          <Link
            to="/results"
            className="btn border border-brand-300 bg-transparent text-white hover:bg-brand-800"
          >
            View results
          </Link>
          <Link to="/how-it-works" className="btn text-brand-100 hover:text-white">
            How it works →
          </Link>
        </div>
      </section>

      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="section-title text-xl">What you can do here</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="card flex flex-col">
              <h3 className="text-base font-semibold text-slate-900">{f.title}</h3>
              <p className="mt-2 flex-1 text-sm text-slate-600">{f.text}</p>
              <Link to={f.to} className="mt-4 text-sm font-semibold">
                {f.cta} →
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="section-title text-xl">How a batch check works</h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="card">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                {s.n}
              </span>
              <h3 className="mt-3 text-base font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card bg-amber-50 border-amber-200" aria-labelledby="honest-heading">
        <h2 id="honest-heading" className="section-title">An honest note</h2>
        <p className="mt-2 text-sm text-slate-700">
          FraudShield is a fraud-detection app for analysts. The model is validated with forward-chaining
          monthly folds (train on the past, test on the future), and only 3.5% of transactions in
          the data are fraud — so the model is tuned for catching fraud without drowning reviewers
          in false alarms. It is a decision-support tool: a high risk score means{' '}
          <em>look closer</em>, not <em>this is fraud</em>. Read the full{' '}
          <Link to="/limitations">limitations</Link>.
        </p>
      </section>
    </div>
  )
}
