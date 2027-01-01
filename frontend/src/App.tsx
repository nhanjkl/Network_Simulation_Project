// Layout và routing.
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ScenarioPage from './pages/ScenarioPage'
import RunsPage from './pages/RunsPage'
import ResultsPage from './pages/ResultsPage'
import ComparePage from './pages/ComparePage'

export default function App() {
  const { pathname } = useLocation()
  // Bước 3 (Kết quả) không có trang riêng trên menu: sáng lên khi đang xem /runs/:id
  const onResult = pathname.startsWith('/runs/')
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'step active' : 'step')

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round">
                <path d="M5 12.5a10 10 0 0 1 14 0" />
                <path d="M8.5 16a5 5 0 0 1 7 0" />
                <circle cx="12" cy="19.5" r="1" />
              </svg>
            </span>
            NetSim Office
          </div>
          <nav className="steps" aria-label="Các bước">
            <NavLink to="/scenario" className={cls}>1 · Thiết lập</NavLink>
            <NavLink to="/runs" end className={cls}>2 · Lần chạy</NavLink>
            <span className={onResult ? 'step active' : 'step step-passive'} aria-current={onResult ? 'page' : undefined}>3 · Kết quả</span>
            <NavLink to="/compare" className={cls}>4 · So sánh</NavLink>
          </nav>
          <div className="topbar-status"><span className="status-dot" />ns-3.47</div>
        </div>
      </header>

      <main className="page">
        <Routes>
          <Route path="/" element={<Navigate to="/scenario" replace />} />
          <Route path="/scenario" element={<ScenarioPage />} />
          <Route path="/runs" element={<RunsPage />} />
          <Route path="/runs/:id" element={<ResultsPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="*" element={<div className="card">Không tìm thấy trang.</div>} />
        </Routes>
      </main>
    </>
  )
}
