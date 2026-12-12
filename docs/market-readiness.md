# Market & value

Why a fraud-screening tool like FraudShield matters — for merchants, for reviewers, and for the people whose transactions get flagged.

## The value proposition

Online fraud costs merchants chargebacks, lost goods and damaged trust — and reviewing every order is too slow and expensive. FraudShield scores a batch of transactions, explains each score and puts the riskiest rows first, so reviewers spend their time on the cases that need judgement instead of a queue of routine orders. Fewer fraudulent orders slip through, and fewer legitimate customers are blocked by guesswork.

## How FraudShield compares

Competitor facts are public, published prices as of December 2026 — check the vendor for a quote. Sift and Riskified publish no list price. (Data as of 2026-12)

| Area | FraudShield | Stripe Radar | Sift | Riskified |
|---|---|---|---|---|
| What it is | Batch fraud screening for analysts — upload a CSV, get a score and reasons per row. | Fraud screen built into Stripe; scores card payments as they are processed. | Fraud decisioning platform — scores sign-ups, logins and orders, with rules and a review queue. | Fraud prevention with a chargeback guarantee on orders it approves. |
| Price | Proposed: free for small shops, then per transaction screened. | Lite free on Stripe standard pricing; Standard $10/mo, then $0.05 per screened transaction. | Quote only — usage-based, per event; no public price. | Quote only — about 0.40–0.70% of approved GMV. |
| Chargeback guarantee | No — it scores risk; the merchant keeps the loss on approved fraud. | No — the merchant is responsible for chargebacks on allowed payments. | No — risk scoring only. | Yes — reimburses fraud chargebacks on approved orders (not item-not-received or not-as-described). |
| Explains every score | Yes — up to 3 reasons in plain language on every valid result. | Risk level on every payment; numeric score 0–99 on Plus and Pro plans. | Yes — its Review Agent explains each suggested decision in plain language. | Approve / decline decision; the reason is the guarantee, not a per-score explanation. |
| Batch screening (CSV upload) | Yes — score a whole file, filter, mark rows, download results. | No — screens payments live inside Stripe, not uploaded files. | No — scores events as they arrive through its API. | No — decisions are made live per order through its API. |
| Open methodology | Yes — model, metrics and time-based validation are published in the app. | No — proprietary model trained on Stripe's network. | No — proprietary model trained on its customer network. | No — proprietary model; performance is backed by the guarantee. |
| Best for | Small shops and analysts who want a cheap, inspectable screen before manual review. | Shops already taking card payments on Stripe. | Larger teams fighting account abuse as well as payment fraud. | High-volume merchants who want fraud liability transferred to the vendor. |

The gap FraudShield fills: none of the three offers batch screening with a fully open, inspectable model — Radar only works inside Stripe, and Sift and Riskified are quote-only enterprise products.

## Business idea

A natural next step is a hosted screening service for small and mid-sized online shops that cannot afford an enterprise fraud platform: a simple API and dashboard, priced per transaction screened, with the same explainable scores and human review queue. The differentiator would be transparency — merchants see *why* a transaction was flagged and can tune thresholds themselves, instead of trusting a black box.

## Sustainability idea

Fraud screening is also a sustainability lever: every fraudulent order that ships wastes packaging, transport and returns processing, and every wrongly blocked legitimate order wastes a customer's time and a support team's effort. By catching fraud before goods leave the warehouse — and by keeping false alarms low so fewer good orders are delayed or re-shipped — an explainable screening tool cuts wasted logistics. Running the service efficiently (a compact model, batch scoring, and reusing one deployed model for many merchants) keeps its own compute footprint small too.
