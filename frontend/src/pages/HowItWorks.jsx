import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getModelInfo } from '../lib/api.js'

const PIPELINE = [
  { n: '1', title: 'Collect', text: 'A transaction arrives with its amount, product code, card details, device and timing — the fields the IEEE-CIS dataset records.' },
  { n: '2', title: 'Prepare', text: 'Categorical fields are encoded and the anonymised V-features are used as-is. Missing values are handled the way the model was trained to expect.' },
  { n: '3', title: 'Score', text: 'The model outputs a risk score from 0 to 1. The score is turned into a Low / Medium / High risk level using the model thresholds (High ≥ 0.161, Medium ≥ 0.048).' },
  { n: '4', title: 'Explain', text: 'Up to three factors that raised the score are listed in plain language, so a reviewer can see what the model reacted to.' },
  { n: '5', title: 'Decide', text: 'A human reviewer decides: process, verify, or hold. The score is an indicator — the reviewer makes the call.' },
]

const FAQS = [
  {
    q: 'What does the score mean?',
    a: 'The score is a ranking of risk on a 0–1 scale: it orders transactions from least to most risky. It is not a probability of fraud — a score of 0.8 does not mean “80% likely to be fraud”.',
  },
  {
    q: 'What are the High, Medium and Low bands?',
    a: 'High is a score of 0.161 or above, Medium is 0.048 or above, otherwise Low. The bands come from the model’s thresholds, set from the month-5 validation scores.',
  },
  {
    q: 'Why was this transaction flagged?',
    a: 'Valid results list up to three reasons — the fields that pushed the score up most. A reason means that value of the field is associated with higher risk in the training data; it does not prove fraud.',
  },
  {
    q: 'Is my uploaded file stored?',
    a: 'No. The file is scored in memory and is not stored on the server. The results are kept in this browser’s storage (IndexedDB) only, and only the last 10 batches are kept.',
  },
  {
    q: 'Can I mark a transaction as fraud or legitimate?',
    a: 'Yes. On the Results page or a transaction’s detail page, use the Fraud / Legitimate buttons. Your mark is saved in this browser only, next to the model’s prediction — it is never sent to the backend, does not change the score, and does not retrain the model. You can export all saved batches, including your marks, as JSON from the Results page.',
  },
  {
    q: 'What file format does Batch need?',
    a: 'A CSV file, one transaction per row, with the same columns as the training data (TransactionAmt, ProductCD, card4, card6, email domains, DeviceType, hour, day_of_week, and the rest). Up to 1,000 rows and 5 MB per file.',
  },
  {
    q: 'Why don’t you use accuracy?',
    a: 'Only 3.5% of transactions are fraud, so a model that flagged nothing would still be “96.5% accurate” and completely useless. Accuracy is meaningless here, so we judge the model by PR-AUC, precision and recall instead.',
  },
  {
    q: 'What is PR-AUC?',
    a: 'PR-AUC is the area under the precision–recall curve. It summarises how well the model separates fraud from legitimate transactions when fraud is rare — a random model scores about 0.035, and our LightGBM scores 0.606 on the full run.',
  },
]

export default function HowItWorks() {
  const [limitations, setLimitations] = useState([])

  useEffect(() => {
    let cancelled = false
    getModelInfo()
      .then((info) => {
        if (!cancelled) setLimitations(Array.isArray(info?.limitations) ? info.limitations : [])
      })
      .catch(() => {
        // The limits section stays hidden if the backend is unreachable.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="page-title">How it works</h1>
        <p className="page-subtitle">
          From a raw transaction to a risk score a reviewer can act on — and how we made sure the
          numbers are honest.
        </p>
      </div>

      <section aria-labelledby="pipeline-heading">
        <h2 id="pipeline-heading" className="section-title text-xl">The pipeline</h2>
        <ol className="relative mt-6 space-y-6 border-l-2 border-brand-200 pl-6 dark:border-brand-800">
          {PIPELINE.map((s) => (
            <li key={s.n} className="relative">
              <span className="absolute -left-[37px] flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                {s.n}
              </span>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Partial rows are indicative.</strong> Columns missing from an uploaded CSV are
          filled from typical default values, so the score describes a hypothetical transaction
          close to the row — not a measurement of the exact transaction.
        </p>
      </section>

      <section className="card" aria-labelledby="time-heading">
        <h2 id="time-heading" className="section-title">Time-based validation: train on the past, test on the future</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          Fraud patterns change over time, so a random train/test split would flatter the model:
          it could memorise patterns from the same period it is tested on. Instead we use
          forward-chaining monthly folds — train on earlier months, test on the next month, then
          roll the window forward. The reported metrics therefore reflect how the model would have
          performed on transactions it had genuinely never seen, in the order they happened.
        </p>
      </section>

      <section className="card" aria-labelledby="imbalance-heading">
        <h2 id="imbalance-heading" className="section-title">Class imbalance: only 3.5% of transactions are fraud</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          With so few fraud cases, a model that flagged nothing would still be “96.5% accurate” —
          and completely useless. That is why accuracy is not the headline metric here. We report
          ROC-AUC and, more importantly, PR-AUC (precision–recall), which stays honest when the
          positive class is rare. Precision and recall are measured at a ~3.5% review budget: when
          about 3.5% of transactions are flagged for review, precision says how many of those flags
          are fraud and recall says how much of all fraud is caught. Class weighting during
          training also makes missing a fraud case cost more than a false alarm — it helped the
          Decision Tree but hurt LightGBM, which is why the shipped model is unweighted.
        </p>
      </section>

      <section className="card" aria-labelledby="reasons-heading">
        <h2 id="reasons-heading" className="section-title">How to read the reasons</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          Each valid result lists up to three factors that raised its score. Each reason names a
          field and says how strongly it pushed the score up. A reason that “increases” the score means that
          value of the field is associated with higher risk in the training data; it does not mean
          the field <em>caused</em> fraud. Use the reasons to focus a review — for example, an
          unusual amount combined with a new device deserves a closer look — not as a checklist that
          proves fraud.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
          <li><strong>↑ increases:</strong> this feature value pushed the risk score up.</li>
          <li><strong>Impact on the score:</strong> how strongly the feature moved the score for this transaction. It is a raw contribution, not a percentage or a probability.</li>
        </ul>
      </section>

      <section className="card" aria-labelledby="score-heading">
        <h2 id="score-heading" className="section-title">Risk bands</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          Scores are grouped into three bands — <strong>Low</strong>, <strong>Medium</strong> and{' '}
          <strong>High</strong> — using the model&apos;s thresholds: High at a score of 0.161 or
          above, Medium at 0.048 or above, otherwise Low. The score is a
          ranking of risk on a 0–1 scale: it orders transactions from least to most risky, and it is{' '}
          <strong>not</strong> a probability of fraud. A score of 0.8 does not mean “80% likely to
          be fraud”; it means the transaction ranks high on the model’s risk scale and should be
          reviewed.
        </p>
      </section>

      {limitations.length > 0 && (
        <section className="card" aria-labelledby="limits-heading">
          <h2 id="limits-heading" className="section-title">What this model cannot do</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
            {limitations.slice(0, 4).map((l, i) => <li key={i}>{typeof l === 'string' ? l : JSON.stringify(l)}</li>)}
          </ul>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            <Link to="/limitations">Read the full limitations</Link> before acting on a score.
          </p>
        </section>
      )}

      <section className="card" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="section-title">Frequently asked questions</h2>
        <dl className="mt-3 space-y-4">
          {FAQS.map((f) => (
            <div key={f.q}>
              <dt className="text-sm font-semibold text-slate-900 dark:text-slate-100">{f.q}</dt>
              <dd className="mt-1 text-sm text-slate-700 dark:text-slate-300">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
