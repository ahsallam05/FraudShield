# Screenshots

Generated with Playwright from the running app on 2026-12-05.

Canonical desktop captures used in the top-level README:

- `home.png` — Home page
- `check.png` — Check a Transaction
- `result.png` — Result page (sample transaction scored)
- `batch.png` — Batch Upload with results
- `performance.png` — Model Performance

`audit/` contains the responsive verification matrix: every page at 375,
768 and 1280 px, plus the mobile menu and the backend-offline error state.
They were captured against the Vite dev server with the real (LightGBM)
predictor; `batch.png`, `result.png` and `performance.png` show populated
states.

To regenerate, run the app (`docker compose up` or the local instructions in
the README) and capture the same pages at desktop width.
