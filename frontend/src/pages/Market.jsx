const COMPARISON = [
  { area: 'Explains every score', us: 'Yes — top reasons in plain language on every result.', others: 'TODO verify with current sources' },
  { area: 'Batch screening (CSV upload)', us: 'Yes — score a whole file, filter and download results.', others: 'TODO verify with current sources' },
  { area: 'Open methodology', us: 'Yes — time-based validation and metrics published in the app.', others: 'TODO verify with current sources' },
  { area: 'Built for a course project', us: 'Yes — designed to be inspected, reproduced and improved.', others: 'TODO verify with current sources' },
  { area: 'Pricing', us: 'Free for the course project; no production pricing set.', others: 'TODO verify with current sources' },
]

export default function Market() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="page-title">Market &amp; value</h1>
        <p className="page-subtitle">
          Why a fraud-screening tool like FraudShield matters — for merchants, for reviewers, and
          for the people whose transactions get flagged.
        </p>
      </div>

      <section className="card" aria-labelledby="value-heading">
        <h2 id="value-heading" className="section-title">The value proposition</h2>
        <p className="mt-2 text-sm text-slate-700">
          Online fraud costs merchants chargebacks, lost goods and damaged trust — and manual review
          of every transaction is far too slow and expensive. FraudShield sits between the checkout
          and the review team: it scores each transaction in real time, explains the score, and
          sends only the riskiest slice to a human. That means fewer fraudulent orders slip through,
          fewer legitimate customers are blocked, and reviewers spend their time on the cases that
          actually need judgement instead of wading through a queue of routine orders.
        </p>
      </section>

      <section aria-labelledby="compare-heading">
        <h2 id="compare-heading" className="section-title text-xl">How FraudShield compares</h2>
        <p className="mt-2 text-sm text-slate-600">
          The comparison below is deliberately honest: our own side describes what this project
          does today, and competitor claims are marked as placeholders until they are checked
          against current sources. We do not invent competitor facts.
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th scope="col" className="px-4 py-3 font-medium">Area</th>
                <th scope="col" className="px-4 py-3 font-medium">FraudShield</th>
                <th scope="col" className="px-4 py-3 font-medium">Other solutions</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.area} className="border-b border-slate-100 align-top">
                  <td className="px-4 py-3 font-medium text-slate-900">{row.area}</td>
                  <td className="px-4 py-3 text-slate-700">{row.us}</td>
                  <td className="px-4 py-3 text-slate-500">
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      {row.others}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" aria-labelledby="business-heading">
        <h2 id="business-heading" className="section-title">Business idea</h2>
        <p className="mt-2 text-sm text-slate-700">
          A natural next step is a hosted screening service for small and mid-sized online shops
          that cannot afford an enterprise fraud platform: a simple API and dashboard, priced per
          transaction screened, with the same explainable scores and human review queue. The
          differentiator would be transparency — merchants see <em>why</em> a transaction was
          flagged and can tune thresholds themselves, instead of trusting a black box.
        </p>
      </section>

      <section className="card" aria-labelledby="sustainability-heading">
        <h2 id="sustainability-heading" className="section-title">Sustainability idea</h2>
        <p className="mt-2 text-sm text-slate-700">
          Fraud screening is also a sustainability lever: every fraudulent order that ships wastes
          packaging, transport and returns processing, and every wrongly blocked legitimate order
          wastes a customer’s time and a support team’s effort. By catching fraud before goods
          leave the warehouse — and by keeping false alarms low so fewer good orders are delayed or
          re-shipped — an explainable screening tool cuts wasted logistics. Running the service
          efficiently (a compact model, batch scoring, and reusing one deployed model for many
          merchants) keeps its own compute footprint small too.
        </p>
      </section>
    </div>
  )
}
