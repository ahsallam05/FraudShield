import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getSamples, predictTransaction } from '../lib/api.js'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'

const PRODUCT_CODES = [
  { value: 'W', label: 'W' },
  { value: 'C', label: 'C' },
  { value: 'H', label: 'H' },
  { value: 'R', label: 'R' },
  { value: 'S', label: 'S' },
]
const CARD4 = ['visa', 'mastercard', 'american express', 'discover']
const CARD6 = ['debit', 'credit', 'charge card']
const DEVICE_TYPES = ['desktop', 'mobile']

const EMPTY_FORM = {
  TransactionAmt: '',
  ProductCD: '',
  card4: '',
  card6: '',
  P_emaildomain: '',
  R_emaildomain: '',
  DeviceType: '',
  hour: '',
  day_of_week: '',
}

function validate(values) {
  const errors = {}
  const amt = Number(values.TransactionAmt)
  if (values.TransactionAmt === '' || values.TransactionAmt === null) {
    errors.TransactionAmt = 'Transaction amount is required.'
  } else if (Number.isNaN(amt)) {
    errors.TransactionAmt = 'Enter a number.'
  } else if (amt <= 0) {
    errors.TransactionAmt = 'Amount must be greater than 0.'
  } else if (amt > 1000000) {
    errors.TransactionAmt = 'Amount must be at most 1,000,000.'
  }
  if (!values.ProductCD) errors.ProductCD = 'Product code is required.'
  if (!values.card4) errors.card4 = 'Card brand is required.'
  if (!values.card6) errors.card6 = 'Card type is required.'
  if (values.hour !== '' && (Number.isNaN(Number(values.hour)) || Number(values.hour) < 0 || Number(values.hour) > 23)) {
    errors.hour = 'Hour must be between 0 and 23.'
  }
  if (values.day_of_week !== '' && (Number.isNaN(Number(values.day_of_week)) || Number(values.day_of_week) < 0 || Number(values.day_of_week) > 6)) {
    errors.day_of_week = 'Day of week must be between 0 (Monday) and 6 (Sunday).'
  }
  return errors
}

function toPayload(values) {
  const payload = {
    TransactionAmt: Number(values.TransactionAmt),
    ProductCD: values.ProductCD,
    card4: values.card4,
    card6: values.card6,
  }
  if (values.P_emaildomain) payload.P_emaildomain = values.P_emaildomain
  if (values.R_emaildomain) payload.R_emaildomain = values.R_emaildomain
  if (values.DeviceType) payload.DeviceType = values.DeviceType
  if (values.hour !== '') payload.hour = Number(values.hour)
  if (values.day_of_week !== '') payload.day_of_week = Number(values.day_of_week)
  return payload
}

export default function CheckTransaction() {
  const navigate = useNavigate()
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [error, setError] = useState(null)
  const [sampleNote, setSampleNote] = useState('')

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  async function loadSample() {
    setLoadingSample(true)
    setError(null)
    setErrors({})
    try {
      const data = await getSamples()
      const samples = data?.samples || []
      if (samples.length === 0) {
        setError('The backend returned no samples to load.')
        return
      }
      const s = samples[Math.floor(Math.random() * samples.length)]
      setValues({
        TransactionAmt: s.TransactionAmt != null ? String(s.TransactionAmt) : '',
        ProductCD: s.ProductCD || '',
        card4: s.card4 || '',
        card6: s.card6 || '',
        P_emaildomain: s.P_emaildomain || '',
        R_emaildomain: s.R_emaildomain || '',
        DeviceType: s.DeviceType || '',
        hour: s.hour != null ? String(s.hour) : '',
        day_of_week: s.day_of_week != null ? String(s.day_of_week) : '',
      })
      setSampleNote(
        `Loaded a sample transaction${s.id ? ` (id ${s.id})` : ''}${s.label ? ` — labelled “${s.label}” in the dataset` : ''}. You can edit any field before scoring.`,
      )
    } catch (e) {
      setError(e.message || 'Could not load a sample transaction.')
    } finally {
      setLoadingSample(false)
    }
  }

  async function onSubmit(e) {
    e.preventDefault()
    const errs = validate(values)
    setErrors(errs)
    if (Object.values(errs).some(Boolean)) return
    setSubmitting(true)
    setError(null)
    try {
      const result = await predictTransaction(toPayload(values))
      navigate('/result', { state: { result } })
    } catch (err) {
      setError(err.message || 'Prediction failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const fieldErr = (name) => errors[name]

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="page-title">Check a transaction</h1>
      <p className="page-subtitle">
        Enter the transaction details below. The model returns a risk score (0–1) and a Low /
        Medium / High risk level — a risk level, never a probability of fraud.
      </p>

      <form onSubmit={onSubmit} noValidate className="card mt-6 space-y-5">
        <div>
          <label htmlFor="TransactionAmt" className="label">
            Transaction amount (USD) <span className="text-red-600" aria-hidden="true">*</span>
          </label>
          <input
            id="TransactionAmt" name="TransactionAmt" type="number" min="0" step="0.01"
            inputMode="decimal" placeholder="e.g. 129.99" value={values.TransactionAmt}
            onChange={set('TransactionAmt')} aria-invalid={!!fieldErr('TransactionAmt')}
            aria-describedby={fieldErr('TransactionAmt') ? 'TransactionAmt-error' : undefined}
            className={`input ${fieldErr('TransactionAmt') ? 'input-error' : ''}`} required
          />
          {fieldErr('TransactionAmt') && <p id="TransactionAmt-error" className="field-error">{fieldErr('TransactionAmt')}</p>}
          <p className="mt-1 text-xs text-slate-500">Must be greater than 0 and at most 1,000,000.</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="ProductCD" className="label">
              Product code <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <select id="ProductCD" value={values.ProductCD} onChange={set('ProductCD')}
              aria-invalid={!!fieldErr('ProductCD')} className={`input ${fieldErr('ProductCD') ? 'input-error' : ''}`} required>
              <option value="">Select a product code</option>
              {PRODUCT_CODES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            {fieldErr('ProductCD') && <p className="field-error">{fieldErr('ProductCD')}</p>}
          </div>
          <div>
            <label htmlFor="card4" className="label">
              Card brand <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <select id="card4" value={values.card4} onChange={set('card4')}
              aria-invalid={!!fieldErr('card4')} className={`input ${fieldErr('card4') ? 'input-error' : ''}`} required>
              <option value="">Select a card brand</option>
              {CARD4.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {fieldErr('card4') && <p className="field-error">{fieldErr('card4')}</p>}
          </div>
          <div>
            <label htmlFor="card6" className="label">
              Card type <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <select id="card6" value={values.card6} onChange={set('card6')}
              aria-invalid={!!fieldErr('card6')} className={`input ${fieldErr('card6') ? 'input-error' : ''}`} required>
              <option value="">Select a card type</option>
              {CARD6.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {fieldErr('card6') && <p className="field-error">{fieldErr('card6')}</p>}
          </div>
          <div>
            <label htmlFor="DeviceType" className="label">Device type <span className="font-normal text-slate-400">(optional)</span></label>
            <select id="DeviceType" value={values.DeviceType} onChange={set('DeviceType')} className="input">
              <option value="">Unknown / not provided</option>
              {DEVICE_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="P_emaildomain" className="label">Purchaser email domain <span className="font-normal text-slate-400">(optional)</span></label>
            <input id="P_emaildomain" type="text" placeholder="e.g. gmail.com" value={values.P_emaildomain} onChange={set('P_emaildomain')} className="input" />
          </div>
          <div>
            <label htmlFor="R_emaildomain" className="label">Recipient email domain <span className="font-normal text-slate-400">(optional)</span></label>
            <input id="R_emaildomain" type="text" placeholder="e.g. gmail.com" value={values.R_emaildomain} onChange={set('R_emaildomain')} className="input" />
          </div>
          <div>
            <label htmlFor="hour" className="label">Hour of day <span className="font-normal text-slate-400">(optional, 0–23)</span></label>
            <input id="hour" type="number" min="0" max="23" step="1" placeholder="e.g. 14" value={values.hour} onChange={set('hour')}
              aria-invalid={!!fieldErr('hour')} className={`input ${fieldErr('hour') ? 'input-error' : ''}`} />
            {fieldErr('hour') && <p className="field-error">{fieldErr('hour')}</p>}
          </div>
          <div>
            <label htmlFor="day_of_week" className="label">Day of week <span className="font-normal text-slate-400">(optional, 0–6)</span></label>
            <input id="day_of_week" type="number" min="0" max="6" step="1" placeholder="0 = Monday" value={values.day_of_week} onChange={set('day_of_week')}
              aria-invalid={!!fieldErr('day_of_week')} className={`input ${fieldErr('day_of_week') ? 'input-error' : ''}`} />
            {fieldErr('day_of_week') && <p className="field-error">{fieldErr('day_of_week')}</p>}
          </div>
        </div>

        {sampleNote && (
          <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800" role="status">{sampleNote}</p>
        )}
        {error && <ErrorState title="Could not complete the request" message={error} />}

        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Scoring…' : 'Score this transaction'}
          </button>
          <button type="button" className="btn-secondary" onClick={loadSample} disabled={loadingSample || submitting}>
            {loadingSample ? 'Loading sample…' : 'Load sample'}
          </button>
          <button
            type="button" className="btn-secondary"
            onClick={() => { setValues(EMPTY_FORM); setErrors({}); setSampleNote(''); setError(null) }}
            disabled={submitting}
          >
            Clear
          </button>
        </div>
        {submitting && <Loading message="Scoring transaction…" />}
      </form>

      <p className="mt-4 text-xs text-slate-500">
        Fields marked * are required. The score is a risk indicator produced by the model — it is
        not a probability and not a verdict. See <Link to="/limitations">Limitations</Link>.
      </p>
    </div>
  )
}
