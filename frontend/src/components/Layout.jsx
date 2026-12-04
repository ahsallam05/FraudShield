import { Suspense, useEffect, useState } from 'react'
import { Outlet, Link } from 'react-router-dom'
import Nav from './Nav.jsx'
import DemoBanner from './DemoBanner.jsx'
import Loading from './Loading.jsx'
import { getHealth } from '../lib/api.js'

export default function Layout() {
  const [isMock, setIsMock] = useState(false)

  useEffect(() => {
    let cancelled = false
    getHealth()
      .then((h) => {
        if (!cancelled) setIsMock(Boolean(h?.is_mock))
      })
      .catch(() => {
        // Backend unreachable — the banner stays hidden; pages show their own error states.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner isMock={isMock} />
      <Nav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={<Loading message="Loading page…" />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <strong className="text-slate-700">FraudShield</strong> — a university ML course project
            built on the IEEE-CIS fraud-detection dataset.
          </p>
          <p>
            Risk scores are indicators, not verdicts.{' '}
            <Link to="/limitations">Read the limitations</Link>
          </p>
        </div>
      </footer>
    </div>
  )
}
