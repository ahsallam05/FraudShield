const PIPELINE = [
  { n: '1', title: 'Collect', text: 'A transaction arrives with its amount, product code, card details, device and timing — the fields the IEEE-CIS dataset records.' },
  { n: '2', title: 'Prepare', text: 'Categorical fields are encoded and the anonymised V-features are used as-is. Missing values are handled the way the model was trained to expect.' },
  { n: '3', title: 'Score', text: 'The model outputs a risk score from 0 to 1. The score is turned into a Low / Medium / High risk level using thresholds from the project config.' },
  { n: '4', title: 'Explain', text: 'The top features pushing the score up or down are listed in plain language, so a reviewer can see what the model reacted to.' },
  { n: '5', title: 'Decide', text: 'A human reviewer decides: process, verify, or hold. The score is an indicator — the reviewer makes the call.' },
]

export default function HowItWorks() {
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
        <ol className="relative mt-6 space-y-6 border-l-2 border-brand-200 pl-6">
          {PIPELINE.map((s) => (
            <li key={s.n} className="relative">
              <span className="absolute -left-[37px] flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                {s.n}
              </span>
              <h3 className="text-base font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card" aria-labelledby="time-heading">
        <h2 id="time-heading" className="section-title">Time-based validation: train on the past, test on the future</h2>
        <p className="mt-2 text-sm text-slate-700">
          Fraud patterns change over time, so a random train/test split would flatter the model:
          it could memorise patterns from the same period it is tested on. Instead we use
          forward-chaining monthly folds — train on earlier months, test on the next month, then
          roll the window forward. The reported metrics therefore reflect how the model would have
          performed on transactions it had genuinely never seen, in the order they happened.
        </p>
      </section>

      <section className="card" aria-labelledby="imbalance-heading">
        <h2 id="imbalance-heading" className="section-title">Class imbalance: only 3.5% of transactions are fraud</h2>
        <p className="mt-2 text-sm text-slate-700">
          With so few fraud cases, a model that flagged nothing would still be “96.5% accurate” —
          and completely useless. That is why accuracy is not the headline metric here. We report
          ROC-AUC and, more importantly, PR-AUC (precision–recall), which stays honest when the
          positive class is rare, plus recall at a 1% alert rate: how much fraud we catch when only
          the riskiest 1% of transactions go to manual review. Class weighting during training also
          makes missing a fraud case cost more than a false alarm, so the model learns to look for
          fraud instead of ignoring it.
        </p>
      </section>

      <section className="card" aria-labelledby="reasons-heading">
        <h2 id="reasons-heading" className="section-title">How to read the reasons</h2>
        <p className="mt-2 text-sm text-slate-700">
          Every result lists the top reasons behind the score. Each reason names a field, says
          whether it pushed the score up or down, and gives an impact value. A reason that
          “increases” the score means that value of the field is associated with higher risk in the
          training data; it does not mean the field <em>caused</em> fraud. Use the reasons to focus
          a review — for example, an unusual amount combined with a new device deserves a closer
          look — not as a checklist that proves fraud.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li><strong>↑ increases:</strong> this feature value pushed the risk score up.</li>
          <li><strong>↓ decreases:</strong> this feature value pushed the risk score down.</li>
          <li><strong>Impact:</strong> how strongly the feature moved the score for this transaction.</li>
        </ul>
      </section>

      <section className="card" aria-labelledby="score-heading">
        <h2 id="score-heading" className="section-title">Risk bands</h2>
        <p className="mt-2 text-sm text-slate-700">
          Scores are grouped into three bands — <strong>Low</strong>, <strong>Medium</strong> and{' '}
          <strong>High</strong> — using thresholds set in the project configuration. The score is a
          risk score on a 0–1 scale. It is <strong>not</strong> a probability of fraud: a score of
          0.8 does not mean “80% likely to be fraud”. It means the transaction ranks high on the
          model’s risk scale and should be reviewed.
        </p>
      </section>
    </div>
  )
}
