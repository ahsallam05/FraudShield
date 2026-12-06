import competitorData from '../data/competitors.json'

export default function Market() {
  const { comparison, disclaimer, lastUpdated } = competitorData
  const COMPARISON = comparison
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
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          Online fraud costs merchants chargebacks, lost goods and damaged trust — and reviewing
          every order is too slow and expensive. FraudShield scores a batch of transactions,
          explains each score and puts the riskiest rows first, so reviewers spend their time on
          the cases that need judgement instead of a queue of routine orders. Fewer fraudulent
          orders slip through, and fewer legitimate customers are blocked by guesswork.
        </p>
      </section>

      <section aria-labelledby="compare-heading">
        <h2 id="compare-heading" className="section-title text-xl">How FraudShield compares</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {disclaimer} (Data as of {lastUpdated})
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <th scope="col" className="px-4 py-3 font-medium">Area</th>
                <th scope="col" className="px-4 py-3 font-medium">FraudShield</th>
                <th scope="col" className="px-4 py-3 font-medium">Stripe Radar</th>
                <th scope="col" className="px-4 py-3 font-medium">Sift</th>
                <th scope="col" className="px-4 py-3 font-medium">Riskified</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.area} className="border-b border-slate-100 align-top dark:border-slate-800">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{row.area}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{row.us}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{row.radar}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{row.sift}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{row.riskified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          The gap FraudShield fills: none of the three offers batch screening with a fully open,
          inspectable model — Radar only works inside Stripe, and Sift and Riskified are
          quote-only enterprise products.
        </p>
      </section>

      <section className="card" aria-labelledby="business-heading">
        <h2 id="business-heading" className="section-title">Business idea</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          A natural next step is a hosted screening service for small and mid-sized online shops
          that cannot afford an enterprise fraud platform: a simple API and dashboard, priced per
          transaction screened, with the same explainable scores and human review queue. The
          differentiator would be transparency — merchants see <em>why</em> a transaction was
          flagged and can tune thresholds themselves, instead of trusting a black box.
        </p>
      </section>

      <section className="card" aria-labelledby="sustainability-heading">
        <h2 id="sustainability-heading" className="section-title">Sustainability idea</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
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
