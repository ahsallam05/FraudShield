import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'

// Side navigation: the pages an analyst actually uses.
// Market, Limitations, About and API docs live in the footer instead.
const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/batch', label: 'Batch upload', main: true },
  { to: '/performance', label: 'Model performance' },
  { to: '/how-it-works', label: 'How it works' },
]

export default function Nav() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Link to="/" className="flex items-center gap-2 text-slate-900 hover:text-slate-900" aria-label="FraudShield home">
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-lg font-bold text-white">
            🛡
          </span>
          <span className="text-lg font-bold tracking-tight">FraudShield</span>
        </Link>
        <button
          type="button"
          className="btn-secondary"
          aria-expanded={open}
          aria-controls="side-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Close menu' : 'Menu'}
        </button>
      </div>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        id="side-nav"
        aria-label="Main navigation"
        className={`${open ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-200 bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shrink-0`}
      >
        <div className="flex h-full flex-col px-4 py-4">
          <Link to="/" className="flex items-center gap-2 px-2 py-2 text-slate-900 hover:text-slate-900" aria-label="FraudShield home" onClick={() => setOpen(false)}>
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-lg font-bold text-white">
              🛡
            </span>
            <span className="text-lg font-bold tracking-tight">FraudShield</span>
          </Link>
          <nav className="mt-4">
            <ul className="flex flex-col gap-1">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-lg px-3 py-2 text-sm font-medium ${
                        l.main
                          ? isActive
                            ? 'bg-brand-600 text-white'
                            : 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                          : isActive
                            ? 'bg-brand-50 text-brand-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mt-auto px-2 pt-4 text-xs text-slate-400">
            Risk scores are indicators, not verdicts.
          </p>
        </div>
      </aside>
    </>
  )
}
