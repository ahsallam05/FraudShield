# FraudShield user guide

## What FraudShield is

FraudShield screens e-commerce transactions and gives each one a **risk level** — Low, Medium or High — plus plain-language reasons. It is a fraud-detection app for analysts, built on the IEEE-CIS dataset (590,540 transactions, 3.5% fraud).

> **Risk score, not probability.** Scores are risk scores — a ranking of risk, **not** probabilities of fraud — and a High risk level is not proof of fraud. A human reviewer should always make the final decision.

## Screen transactions

1. Go to **Batch Upload**.
2. Drop a CSV file (or choose one). It needs a `TransactionAmt` column; the other columns from the dataset are optional. Limits: 5 MB, 1,000 rows.
3. Press **Score batch**. A brief summary appears on the Batch page, with a link to the full **Results** page, which shows the risk level, the risk score and the top reasons (e.g. "High transaction amount increases risk") for every row. Click a row to see its detail page.
4. Rows that fail validation are shown with an error instead of a score; the rest of the file is still scored.

Results are kept in this browser only (IndexedDB, last 10 batches). The file itself is not stored on the server.

## Mark transactions and export

On the Results page or a transaction's detail page, use the **Fraud** / **Legitimate** buttons to mark a row. Your mark is saved in this browser only, next to the model's prediction. It is never sent to the backend, does not change the score, and does not retrain the model.

Export from the Results page: **Download results as CSV** (the current batch, including your marks) or **Export all history (JSON)** (all saved batches, as `fraudshield-history.json`).

## Read the model performance

**Model Performance** shows the metrics from the notebook: LightGBM (unweighted) ROC-AUC 0.917, PR-AUC 0.606, precision 0.634, recall 0.529 and F1 0.571, against a Decision Tree baseline, with a per-month chart for the five validation months and the most important features.

- Precision and recall are measured at a ~3.5% review budget: if about 3.5% of transactions go to review, precision is the share of those flagged that are fraud and recall is the share of all fraud caught.
- Weighting helped the Decision Tree but hurt LightGBM (PR-AUC 0.572 vs 0.606 unweighted), so the shipped model is unweighted.

## How it works

See **How It Works** in the app: the pipeline, time-based validation (train on past months, test on the next month, so the model never peeks at the future), how the 3.5% fraud rate is handled, and how to read the reasons.

## What it cannot do

Read **Limitations** before acting on a score: features are largely anonymised, there is no card history, fraud patterns drift over time, and the score is a risk indicator, not a verdict. Never block or accuse a customer on the score alone.

## API

Developers: the same checks are available as a JSON API — see **API Docs** in the app, `/docs` in the browser, or `docs/api.md`.
