import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/check', label: 'Check a transaction' },
  { to: '/batch', label: 'Batch upload' },
  { to: '/performance', label: 'Model performance' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/market', label: 'Market' },
  { to: '/limitations', label: 'Limitations' },
  { to: '/api-docs', label: 'API docs' },
  { to: '/about', label: 'About' },
]

export default function Nav() {
  const [open, setOpen] = useState(false)
  return (
    <header className="relative border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-slate-900 hover:text-slate-900" aria-label="FraudShield home">
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-lg font-bold text-white">
            🛡
          </span>
          <span className="text-lg font-bold tracking-tight">FraudShield</span>
        </Link>
        <button
          type="button"
          className="btn-secondary sm:hidden"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Close menu' : 'Menu'}
        </button>
        <nav id="main-nav" aria-label="Main navigation" className={`${open ? 'block' : 'hidden'} absolute inset-x-0 top-full z-20 border-b border-slate-200 bg-white px-4 py-3 sm:static sm:block sm:border-0 sm:p-0`}>
          <ul className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-1">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
