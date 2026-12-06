import { Link } from "react-router-dom";
import Logo from "../components/Logo.jsx";

const FEATURES = [
  {
    title: "Review saved results",
    text: "Compare saved batches, search and sort every row, and open any transaction for its score and reasons.",
    to: "/results",
    cta: "View results",
  },
  {
    title: "Screen a whole file",
    text: "Upload a CSV and get a risk score for every row. Filter, mark and download the results.",
    to: "/batch",
    cta: "Upload a batch",
  },
  {
    title: "See how the model behaves",
    text: "Per-month validation metrics, the weighted vs. unweighted comparison, top features and honest limits.",
    to: "/performance",
    cta: "View model performance",
  },
];

const STEPS = [
  {
    n: "1",
    title: "Upload a batch",
    text: "A CSV file of transactions",
  },
  {
    n: "2",
    title: "Get risk scores",
    text: "Risk score, risk level and reasons.",
  },
  {
    n: "3",
    title: "Manual review",
    text: "The score is an indicator, never a verdict.",
  },
];

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="relative overflow-hidden rounded-2xl bg-brand-900 px-6 py-12 text-white sm:px-10 dark:border dark:border-brand-800/70">
        <Logo className="pointer-events-none absolute -right-12 -top-16 h-72 w-72 opacity-10" />
        <div className="relative max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-300">
            Batch fraud screening
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Catch risky transactions before they cost you — and see why.
          </h1>
          <p className="mt-4 text-base text-brand-100">
            FraudShield scores batches of online transactions and explains each
            risk score in plain language, so reviewers can focus on the cases
            that need judgement.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/batch"
              className="btn bg-white text-brand-800 hover:bg-brand-50 hover:text-brand-900 w-full sm:w-auto min-w-[140px] text-center"
            >
              Score a batch
            </Link>
            <Link
              to="/results"
              className="btn border border-brand-300 bg-transparent text-white hover:bg-brand-800 hover:text-brand-100 w-full sm:w-auto min-w-[140px] text-center"
            >
              View results
            </Link>
            <Link
              to="/how-it-works"
              className="btn text-brand-100 hover:text-white w-full sm:w-auto min-w-[140px] text-center"
            >
              How it works →
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="section-title text-xl">
          What you can do here
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="card flex flex-col">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {f.title}
              </h3>
              <p className="mt-2 flex-1 text-sm text-slate-600 dark:text-slate-400">{f.text}</p>
              <Link to={f.to} className="mt-4 text-sm font-semibold">
                {f.cta} →
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="section-title text-xl">
          How a batch check works
        </h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="card">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
                {s.n}
              </span>
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                {s.title}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
