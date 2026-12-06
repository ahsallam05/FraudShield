// Mark a row as fraud or legitimate. The mark is the user's own judgement
// only — it is stored in this browser, never sent to the backend, and never
// changes the model's score or risk band. Clicking the active button again
// (or the clear button) removes the mark.
export default function MarkButtons({ value, onChange, disabled }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        aria-pressed={value === 'fraud'}
        disabled={disabled}
        onClick={() => onChange(value === 'fraud' ? null : 'fraud')}
        className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
          value === 'fraud'
            ? 'border-red-600 bg-red-600 text-white'
            : 'border-red-300 bg-white text-red-700 hover:bg-red-50'
        }`}
      >
        Fraud
      </button>
      <button
        type="button"
        aria-pressed={value === 'legitimate'}
        disabled={disabled}
        onClick={() => onChange(value === 'legitimate' ? null : 'legitimate')}
        className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
          value === 'legitimate'
            ? 'border-green-600 bg-green-600 text-white'
            : 'border-green-300 bg-white text-green-700 hover:bg-green-50'
        }`}
      >
        Legitimate
      </button>
      {value && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(null)}
          aria-label="Clear your mark"
          className="rounded-full border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          Clear
        </button>
      )}
    </div>
  )
}
