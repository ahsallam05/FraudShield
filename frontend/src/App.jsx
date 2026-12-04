import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import CheckTransaction from './pages/CheckTransaction.jsx'
import Result from './pages/Result.jsx'
import BatchUpload from './pages/BatchUpload.jsx'
import ModelPerformance from './pages/ModelPerformance.jsx'
import HowItWorks from './pages/HowItWorks.jsx'
import Market from './pages/Market.jsx'
import Limitations from './pages/Limitations.jsx'
import ApiDocs from './pages/ApiDocs.jsx'
import About from './pages/About.jsx'
import EmptyState from './components/EmptyState.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="check" element={<CheckTransaction />} />
        <Route path="result" element={<Result />} />
        <Route path="batch" element={<BatchUpload />} />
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
              title="Page not found"
              message="The page you are looking for does not exist. Use the navigation above to find your way."
              actionLabel="Go home"
              actionTo="/"
            />
          }
        />
      </Route>
    </Routes>
  )
}
