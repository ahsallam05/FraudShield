// Competitor facts are public, published prices as of Dec 2026 — check the
// vendor for a quote. Sift and Riskified publish no list price.
const COMPARISON = [
  {
    area: 'What it is',
    us: 'Batch fraud screening for analysts — upload a CSV, get a score and reasons per row.',
    radar: 'Fraud screen built into Stripe; scores card payments as they are processed.',
    sift: 'Fraud decisioning platform — scores sign-ups, logins and orders, with rules and a review queue.',
    riskified: 'Fraud prevention with a chargeback guarantee on orders it approves.',
  },
  {
    area: 'Price',
    us: 'Proposed: free for small shops, then per transaction screened.',
    radar: 'Lite free on Stripe standard pricing; Standard $10/mo, then $0.05 per screened transaction.',
    sift: 'Quote only — usage-based, per event; no public price.',
    riskified: 'Quote only — about 0.40–0.70% of approved GMV.',
  },
  {
    area: 'Chargeback guarantee',
    us: 'No — it scores risk; the merchant keeps the loss on approved fraud.',
    radar: 'No — the merchant is responsible for chargebacks on allowed payments.',
    sift: 'No — risk scoring only.',
    riskified: 'Yes — reimburses fraud chargebacks on approved orders (not item-not-received or not-as-described).',
  },
  {
    area: 'Explains every score',
    us: 'Yes — top 3 reasons in plain language on every result.',
    radar: 'Risk level on every payment; numeric score 0–99 on Plus and Pro plans.',
    sift: 'Yes — its Review Agent explains each suggested decision in plain language.',
    riskified: 'Approve / decline decision; the reason is the guarantee, not a per-score explanation.',
  },
  {
    area: 'Batch screening (CSV upload)',
    us: 'Yes — score a whole file, filter, mark rows, download results.',
    radar: 'No — screens payments live inside Stripe, not uploaded files.',
    sift: 'No — scores events as they arrive through its API.',
    riskified: 'No — decisions are made live per order through its API.',
  },
  {
    area: 'Open methodology',
    us: 'Yes — model, metrics and time-based validation are published in the app.',
    radar: 'No — proprietary model trained on Stripe’s network.',
    sift: 'No — proprietary model trained on its customer network.',
    riskified: 'No — proprietary model; performance is backed by the guarantee.',
  },
  {
    area: 'Best for',
    us: 'Small shops and analysts who want a cheap, inspectable screen before manual review.',
    radar: 'Shops already taking card payments on Stripe.',
    sift: 'Larger teams fighting account abuse as well as payment fraud.',
    riskified: 'High-volume merchants who want fraud liability transferred to the vendor.',
  },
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
          Competitor prices are public, published figures as of December 2026 — Sift and
          Riskified publish no list price, so check the vendor for a quote.
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th scope="col" className="px-4 py-3 font-medium">Area</th>
                <th scope="col" className="px-4 py-3 font-medium">FraudShield</th>
                <th scope="col" className="px-4 py-3 font-medium">Stripe Radar</th>
                <th scope="col" className="px-4 py-3 font-medium">Sift</th>
                <th scope="col" className="px-4 py-3 font-medium">Riskified</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.area} className="border-b border-slate-100 align-top">
                  <td className="px-4 py-3 font-medium text-slate-900">{row.area}</td>
                  <td className="px-4 py-3 text-slate-700">{row.us}</td>
                  <td className="px-4 py-3 text-slate-700">{row.radar}</td>
                  <td className="px-4 py-3 text-slate-700">{row.sift}</td>
                  <td className="px-4 py-3 text-slate-700">{row.riskified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          The gap FraudShield fills: none of the three offers cheap batch screening with a
          fully open, inspectable model — Radar only works inside Stripe, Sift and Riskified
          are quote-only enterprise products.
        </p>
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
