# Market & value

Why an explainable batch fraud screen matters to banks and financial companies: to the fraud and risk teams reviewing cases, to the institutions carrying the losses, and to the customers whose transactions get held.

## The value proposition

Fraud is rare (about 3.5% of transactions), costly, and impossible to review by hand at volume. Reviewing everything is wasteful; reviewing nothing is worse. FraudShield changes the order of the work rather than replacing the reviewer.

1. **Upload a batch.** An analyst uploads one CSV of transactions.
2. **Score and explain.** Every row gets a risk score, a risk band and up to three plain-language reasons.
3. **Review the riskiest first.** Judgement goes to the cases that need it, not to a queue of routine transactions.

The score prioritises review. It never decides guilt.

## How FraudShield compares

Competitor facts are public, with published prices as of December 2026; check each vendor for a quote. Sift and Riskified publish no list price.

| Area | FraudShield | Stripe Radar | Sift | Riskified |
|---|---|---|---|---|
| What it is | Batch fraud screening for analysts: upload a CSV, get a score, a band and reasons per row | Fraud screen built into Stripe; scores card payments as they are processed | Fraud decisioning platform; scores sign-ups, logins and orders with rules and a review queue | Fraud prevention with a chargeback guarantee on orders it approves |
| Price | Proposed: a one-time purchase, run in-house, no per-transaction fee | Lite free on Stripe standard pricing; Standard $10/mo, then $0.05 per screened transaction | Quote only, usage-based per event | Quote only, about 0.40-0.70% of approved GMV |
| Deployment and data | Internal system: runs on the institution's own servers, data stays in-house | Hosted service, inside Stripe | Hosted service, events sent through its API | Hosted service, per-order API calls |
| Explains each score | Yes, up to three plain-language reasons per row | Risk level on every payment; numeric 0-99 score on Plus and Pro | Yes, through its Review Agent | Approve or decline only |
| Batch CSV screening | Yes: score, filter, mark, download | No, screens live payments inside Stripe | No, scores events as they arrive | No, decisions are live per order |
| Open methodology | Yes: model, metrics and time-based validation published | No, proprietary | No, proprietary | No, proprietary |
| Best for | Banks and financial companies that want an in-house, inspectable screen | Shops already taking card payments on Stripe | Larger teams fighting account abuse as well as payment fraud | High-volume merchants who want liability transferred to the vendor |

**The gap:** none of the three offers batch screening with a fully open, inspectable model that an institution can own and run in-house. Radar only works inside Stripe; Sift and Riskified are quote-only hosted products. FraudShield is also honest about what it is not: there is no chargeback guarantee, unlike Riskified, and no cross-institution network data.

## Business model: one-time purchase, run in-house

Sold once to a bank or financial company and installed as an internal system: a perpetual licence per institution, running on the client's own servers, with no subscription and no per-transaction fee. Price is set by deployment scope and is not yet fixed.

- **Customer segments:** banks; payment, fintech and lending companies. Buyers are the fraud, risk and compliance teams.
- **Value propositions:** score, band and up to three plain-language reasons per row; riskiest cases reviewed first; runs inside the institution so data stays in-house; published validation for model-risk review; pay once, no per-transaction fees.
- **Channels:** direct sales to fraud and risk teams, and a pilot on the client's own data.
- **Customer relationships:** onboarding and analyst training, documentation and handover.
- **Key activities:** train and validate models; install and integrate on site.
- **Key resources:** the open, validated LightGBM pipeline, and the app, API and Docker package.
- **Key partners:** core-banking and case-management vendors, implementation partners, model-risk and audit advisers.
- **Cost structure:** model development and validation, mostly upfront; per-client deployment, integration and onboarding; security and compliance documentation; sales.
- **Revenue streams:** a one-time perpetual licence per institution, running on the client's own servers.

## What a buyer needs before launch

The current build is a working prototype, not yet a product a bank can buy. Before a first client can run it:

- Accounts, roles and shared review queues (results are browser-only today).
- Integration with the institution's own systems, and a batch cap above 1,000 rows / 5 MB.
- Retraining on the client's data, and calibrated scores with a cost-based threshold.
- Security review and audit logging.

## Sustainability

Fraud caught before goods or money move means fewer losses and less recovery work. Fewer false blocks means fewer genuine customers declined, called or re-shipped. And the footprint is small: one compact model, batch scoring, running on servers the institution already operates rather than on a separate hosted platform.

## Limitations

The model's own list lives in [`backend/model/model_info.json`](../backend/model/model_info.json) and is shown on the app's Limitations page. The ones that matter for a buyer:

- Historical e-commerce data with no calendar dates, so patterns may have drifted.
- Five forward-chaining test rounds, a single seed (42) and no hyperparameter tuning, a deliberate choice for a fair comparison.
- Most features are anonymised (V and C columns), so reasons cannot always get a business explanation.
- Scores are rankings, not calibrated probabilities of fraud.
- Month-to-month fraud rate varies (3.5-4.0%) and recall is about 0.5: roughly half of fraud is still missed at a review budget of 3.5%.
- No live integration and no cross-institution network data; trained on e-commerce data, so each client must retrain on its own.
