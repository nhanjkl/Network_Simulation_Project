// Layout và routing.
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import ScenarioPage from './pages/ScenarioPage'
import RunsPage from './pages/RunsPage'
import ResultsPage from './pages/ResultsPage'
import ComparePage from './pages/ComparePage'
import TrafficPage from './pages/TrafficPage'
import ExperimentsPage from './pages/ExperimentsPage'
import DraftProvider from './state/DraftProvider'

const menu = [
  { to: '/scenario', label: 'Cấu hình' },
  { to: '/traffic', label: 'Lưu lượng' },
  { to: '/runs', label: 'Lần chạy' },
  { to: '/compare', label: 'So sánh' },
  { to: '/experiments', label: 'Thí nghiệm' },
]

export default function App() {
  return (
    <DraftProvider>
      <header className="app-header">
        <div className="container">
          <h1 className="app-title">Mô phỏng mạng văn phòng</h1>
          <p className="app-subtitle">Cấu hình phương án, chạy ns-3 và so sánh kết quả</p>
          <nav className="app-nav">
            {menu.map((m) => (
              <NavLink key={m.to} to={m.to} className="nav-pill">
                {m.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="container app-main">
        <Routes>
          <Route path="/" element={<Navigate to="/scenario" replace />} />
          <Route path="/scenario" element={<ScenarioPage />} />
          <Route path="/traffic" element={<TrafficPage />} />
          <Route path="/runs" element={<RunsPage />} />
          <Route path="/runs/:id" element={<ResultsPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/experiments" element={<ExperimentsPage />} />
          <Route path="*" element={<div className="card">Không tìm thấy trang.</div>} />
        </Routes>
      </main>
    </DraftProvider>
  )
}