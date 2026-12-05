# FraudShield user guide

## What FraudShield is

FraudShield screens e-commerce transactions and gives each one a
**risk level** — Low, Medium or High — plus plain-language reasons.
It is a university course project built on the IEEE-CIS dataset
(590,540 transactions, 3.5% fraud).

> **Risk score, not probability.** The app runs the trained LightGBM
> model. Scores are risk scores — a ranking of risk, **not**
> probabilities of fraud — and a High risk level is not proof of fraud.
> A human reviewer should always make the final decision.

## Check a single transaction

1. Go to **Check a Transaction**.
2. Fill in the amount, product type, card type, and (optionally) email
   domain, device, hour and day of week. Or press **Load sample** to
   fill the form with a demo transaction.
3. Press **Score this transaction**. The Result page shows the risk level, the
   risk score, the top reasons (e.g. "High transaction amount
   increases risk"), what the level means, and what to do next.

## Screen many transactions at once

1. Go to **Batch Upload**.
2. Drop a CSV file (or choose one). It needs a `TransactionAmt`
   column; the other columns from the dataset are optional.
   Limits: 5 MB, 1,000 rows.
3. The results table shows one row per transaction with its risk
   level and score. Filter by risk level, search, or sort by score.
   Click a row to see its reasons. Press **Download results as CSV**
   to save the scored file.
4. Rows that fail validation are shown with an error instead of a
   score; the rest of the file is still scored.

## Read the model performance

**Model Performance** shows the metrics from the notebook: LightGBM
(unweighted) ROC-AUC 0.917, PR-AUC 0.606, precision 0.634, recall 0.529
and F1 0.571, against a Decision Tree baseline, with a per-month chart
for the five validation months and the most important features.

- Precision and recall are measured at a ~3.5% review budget: if about
  3.5% of transactions go to review, precision is the share of those
  flagged that are fraud and recall is the share of all fraud caught.
- Weighting helped the Decision Tree but hurt LightGBM (PR-AUC 0.572 vs
  0.606 unweighted), so the shipped model is unweighted. The table shows
  mean ± standard deviation across the five folds.

## How it works

See **How It Works and Explainability** in the app: the pipeline,
time-based validation (train on past months, test on the next month,
so the model never peeks at the future), how the 3.5% fraud rate is
handled, and how to read the reasons.

## What it cannot do

Read **Limitations and Responsible Use** before acting on a score:
features are largely anonymised, there is no card history, fraud
patterns drift over time, and the score is a risk indicator, not a
verdict. Never block or accuse a customer on the score alone.

## API

Developers: the same checks are available as a JSON API — see
**API Docs** in the app, `/docs` in the browser, or `docs/api.md`.
