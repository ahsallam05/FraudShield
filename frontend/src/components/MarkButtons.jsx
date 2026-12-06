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
        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          value === 'fraud'
            ? 'border-red-700 bg-red-700 text-white dark:border-red-600 dark:bg-red-600'
            : 'border-red-300 bg-white text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/50'
        }`}
      >
        Fraud
      </button>
      <button
        type="button"
        aria-pressed={value === 'legitimate'}
        disabled={disabled}
        onClick={() => onChange(value === 'legitimate' ? null : 'legitimate')}
        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          value === 'legitimate'
            ? 'border-green-700 bg-green-700 text-white dark:border-green-600 dark:bg-green-600'
            : 'border-green-300 bg-white text-green-700 hover:bg-green-50 dark:border-green-800 dark:bg-slate-800 dark:text-green-300 dark:hover:bg-green-950/50'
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
          className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          Clear
        </button>
      )}
    </div>
  )
}
