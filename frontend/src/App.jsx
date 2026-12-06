import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import EmptyState from './components/EmptyState.jsx'
import { ToastProvider } from './components/Toast.jsx'

// Route-level code splitting keeps Recharts and the heavier pages out of the
// initial bundle (the production build otherwise warns about a >500 kB chunk).
const Home = lazy(() => import('./pages/Home.jsx'))
const BatchUpload = lazy(() => import('./pages/BatchUpload.jsx'))
const Results = lazy(() => import('./pages/Results.jsx'))
const TransactionDetail = lazy(() => import('./pages/TransactionDetail.jsx'))
const ModelPerformance = lazy(() => import('./pages/ModelPerformance.jsx'))
const HowItWorks = lazy(() => import('./pages/HowItWorks.jsx'))
const Market = lazy(() => import('./pages/Market.jsx'))
const Limitations = lazy(() => import('./pages/Limitations.jsx'))
const ApiDocs = lazy(() => import('./pages/ApiDocs.jsx'))
const About = lazy(() => import('./pages/About.jsx'))

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="batch" element={<BatchUpload />} />
          <Route path="results" element={<Results />} />
          <Route path="transaction/:index" element={<TransactionDetail />} />
          <Route path="performance" element={<ModelPerformance />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="market" element={<Market />} />
          <Route path="limitations" element={<Limitations />} />
          <Route path="api-docs" element={<ApiDocs />} />
          <Route path="about" element={<About />} />
          <Route
            path="*"
            element={
              <EmptyState
                headingLevel={1}
                title="Page not found"
                message="The page you are looking for does not exist. Use the navigation to find your way."
                actionLabel="Go home"
                actionTo="/"
              />
            }
          />
        </Route>
      </Routes>
    </ToastProvider>
  )
}
