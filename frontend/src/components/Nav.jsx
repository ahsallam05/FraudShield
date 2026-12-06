import { useEffect, useRef, useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import Logo from './Logo.jsx'

// Side navigation: the pages an analyst actually uses.
// Market, Limitations, About and API docs live in the footer instead.
const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/batch', label: 'Batch upload', main: true },
  { to: '/results', label: 'Results' },
  { to: '/performance', label: 'Model performance' },
  { to: '/how-it-works', label: 'How it works' },
]

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function DarkModeToggle() {
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem('darkMode')
    if (stored !== null) return stored === 'true'
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  })

  useEffect(() => {
    if (dark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('darkMode', 'true')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('darkMode', 'false')
    }
  }, [dark])

  return (
    <button
      type="button"
      onClick={() => setDark((d) => !d)}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      title={dark ? 'Light mode' : 'Dark mode'}
    >
      {dark ? (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
    </button>
  )
}

export default function Nav() {
  const [open, setOpen] = useState(false)
  const asideRef = useRef(null)
  const menuButtonRef = useRef(null)
  const closeButtonRef = useRef(null)

  // A drawer opened on a narrow screen should not survive a resize to desktop.
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const onChange = (event) => {
      if (event.matches) setOpen(false)
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!open) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return
      }
      if (event.key !== 'Tab') return

      const focusable = Array.from(asideRef.current?.querySelectorAll(FOCUSABLE) || []).filter(
        (element) => element.offsetParent !== null,
      )
      if (focusable.length === 0) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      // Closing the drawer should return focus to the control that opened it,
      // unless the user has already moved focus somewhere else.
      if (
        asideRef.current?.contains(document.activeElement) ||
        document.activeElement === document.body
      ) {
        menuButtonRef.current?.focus()
      }
    }
  }, [open])

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-700 dark:bg-slate-900">
        <Link to="/" className="flex items-center gap-2 text-slate-900 hover:text-slate-900 dark:text-slate-100 dark:hover:text-slate-100" aria-label="FraudShield home">
          <Logo />
          <span className="text-lg font-bold tracking-tight">FraudShield</span>
        </Link>
        <div className="flex items-center gap-2">
          <DarkModeToggle />
          <button
            ref={menuButtonRef}
            type="button"
            className="btn-secondary"
            aria-expanded={open}
            aria-controls="side-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Close menu' : 'Menu'}
          </button>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        ref={asideRef}
        id="side-nav"
        aria-label="Main navigation"
        className={`${
          open ? 'visible translate-x-0' : 'invisible -translate-x-full'
        } fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-200 bg-white transition-transform duration-200 lg:visible lg:sticky lg:top-0 lg:bottom-auto lg:h-screen lg:translate-x-0 lg:shrink-0 dark:border-slate-700 dark:bg-slate-900`}
      >
        <div className="flex h-full flex-col px-4 py-4">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="flex items-center gap-2 px-2 py-2 text-slate-900 hover:text-slate-900 dark:text-slate-100 dark:hover:text-slate-100"
              aria-label="FraudShield home"
              onClick={() => setOpen(false)}
            >
              <Logo />
              <span className="text-lg font-bold tracking-tight">FraudShield</span>
            </Link>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close menu"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
              onClick={() => setOpen(false)}
            >
              <span aria-hidden="true" className="text-xl leading-none">×</span>
            </button>
          </div>

          <nav className="mt-4">
            <ul className="flex flex-col gap-1">
              {LINKS.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-lg px-3 py-2 text-sm font-medium ${
                        link.main
                          ? isActive
                            ? 'bg-brand-600 text-white'
                            : 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/50'
                          : isActive
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-auto px-2 pt-4 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Risk scores are indicators, not verdicts.
              </p>
              <DarkModeToggle />
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
