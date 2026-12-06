import { Component } from 'react'

// Last-resort guard for render errors. Route-level and API errors are handled
// by their pages; this keeps a single broken component from blanking the app.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
          <div className="card w-full max-w-xl border-red-200 bg-red-50 dark:border-red-800/60 dark:bg-red-950/50" role="alert">
            <h1 className="text-lg font-semibold text-red-800 dark:text-red-300">Something went wrong</h1>
            <p className="mt-2 text-sm text-red-700 dark:text-red-200">
              This page hit an unexpected error. Reload to continue — batches saved in this
              browser are not affected.
            </p>
            <button type="button" className="btn-primary mt-4" onClick={() => window.location.reload()}>
              Reload page
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
