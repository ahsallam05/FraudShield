import { Suspense } from 'react'
import { Outlet, Link } from 'react-router-dom'
import Nav from './Nav.jsx'
import Loading from './Loading.jsx'

const FOOTER_LINKS = [
  { to: '/market', label: 'Market' },
  { to: '/limitations', label: 'Limitations' },
  { to: '/about', label: 'About' },
  { to: '/api-docs', label: 'API docs' },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex flex-1">
        <Nav />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <Suspense fallback={<Loading message="Loading page\u2026" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <strong className="text-slate-700">FraudShield</strong> \u2014 fraud detection
            built on the IEEE-CIS fraud-detection dataset.
          </p>
          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-4">
              {FOOTER_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <p>
            Risk scores are indicators, not verdicts.{' '}
            <Link to="/limitations">Read the limitations</Link>
          </p>
        </div>
      </footer>
    </div>
  )
}
