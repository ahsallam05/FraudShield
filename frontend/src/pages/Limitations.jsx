const LIMITS = [
  {
    title: 'Anonymised features',
    text: 'Most of the dataset\u2019s predictive fields (the V-features) are anonymised: we know they matter to the model, but not what they mean in the real world. That limits how much a reviewer can learn from a reason that names one of them, and it means the model cannot be checked against domain knowledge the way a named field can.',
  },
  {
    title: 'No card or customer history',
    text: 'The model sees one transaction at a time. It has no view of a card\u2019s history, a customer\u2019s past behaviour, or velocity (many transactions in a short window). Real fraud systems lean heavily on that history; this project does not have it, so some fraud that only shows up as a pattern over time will be missed.',
  },
  {
    title: 'Drift: fraud changes',
    text: 'Fraudsters adapt. A model trained on one period will get worse as tactics change, new products appear, or the merchant mix shifts. Scores should be monitored over time and the model retrained on fresh data — a score that was well calibrated six months ago may not be today.',
  },
  {
    title: 'A risk indicator is not a verdict',
    text: 'The score ranks transactions by risk; it is not a probability of fraud and it is not proof. A high score can be a perfectly legitimate purchase (a large gift, a first order from a new device), and a low score can still be fraud. Blocking or accusing someone on the score alone would be wrong.',
  },
  {
    title: 'Human review is required',
    text: 'Every medium- and high-risk transaction should be reviewed by a person before any action is taken against the customer. The model is a triage tool that decides what a human looks at first — it does not replace the human.',
  },
  {
    title: 'The demo model is a placeholder',
    text: 'While the app runs the demonstration predictor, scores come from a deterministic rule-based mock, not from a trained model. Nothing shown under the demo banner should be treated as evidence about real fraud risk.',
  },
  {
    title: 'Data scope',
    text: 'The model was trained on the IEEE-CIS dataset — transactions from specific merchants and a specific period. Performance on other merchants, regions or time periods is not guaranteed, and the 3.5% fraud rate in the data may not match any real deployment.',
  },
]

export default function Limitations() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="page-title">Limitations</h1>
        <p className="page-subtitle">
          What FraudShield cannot do — and why a risk score should always be the start of a
          decision, never the decision itself.
        </p>
      </div>
      <div className="space-y-4">
        {LIMITS.map((l) => (
          <section key={l.title} className="card">
            <h2 className="section-title">{l.title}</h2>
            <p className="mt-2 text-sm text-slate-700">{l.text}</p>
          </section>
        ))}
      </div>
      <p className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
        <strong>Bottom line:</strong> use FraudShield to prioritise review, explain scores to
        reviewers, and catch more fraud with the same review effort — not to decide guilt.
      </p>
    </div>
  )
}
