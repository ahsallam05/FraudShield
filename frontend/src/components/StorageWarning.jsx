// Shown when IndexedDB is unavailable or full. The app keeps working for this
// tab, but batches and marks will be lost when the page is reloaded.
export default function StorageWarning({ children }) {
  return (
    <div
      role="status"
      className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200"
    >
      <span className="font-semibold">Browser storage unavailable.</span> {children}
    </div>
  )
}
