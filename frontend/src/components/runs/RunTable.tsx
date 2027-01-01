// Dạng bảng: tất cả lần chạy, lọc theo phương án / mức tải / trạng thái.
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { RunSummary } from '../../types'
import { LOAD_LABEL, STATE_LABEL, formatTime } from '../../lib/format'

interface Props {
  runs: RunSummary[]
  errors: Record<string, string>
}

export default function RunTable({ runs, errors }: Props) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const option = params.get('option') ?? 'all'
  const load = params.get('load') ?? 'all'
  const state = params.get('state') ?? 'all'
  const q = params.get('q') ?? ''

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'all' || value === '') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const options = [...new Set(runs.map((r) => r.option))].sort()
  const shown = runs.filter(
    (r) =>
      (option === 'all' || r.option === option) &&
      (load === 'all' || r.load === load) &&
      (state === 'all' || r.state === state) &&
      r.scenario_name.toLowerCase().includes(q.toLowerCase()),
  )

  return (
    <section className="card card-flush">
      <div className="table-filters">
        <input className="input" placeholder="Tìm theo tên kịch bản" aria-label="Tìm theo tên kịch bản" value={q} onChange={(e) => set('q', e.target.value)} />
        <select className="input" aria-label="Phương án" value={option} onChange={(e) => set('option', e.target.value)}>
          <option value="all">Mọi phương án</option>
          {options.map((o) => <option key={o} value={o}>Phương án {o}</option>)}
        </select>
        <select className="input" aria-label="Mức tải" value={load} onChange={(e) => set('load', e.target.value)}>
          <option value="all">Mọi mức tải</option>
          <option value="low">Tải thấp</option>
          <option value="high">Tải cao</option>
        </select>
        <select className="input" aria-label="Trạng thái" value={state} onChange={(e) => set('state', e.target.value)}>
          <option value="all">Mọi trạng thái</option>
          {(['queued', 'running', 'done', 'error'] as const).map((s) => <option key={s} value={s}>{STATE_LABEL[s]}</option>)}
        </select>
        <span className="muted table-count">{shown.length} / {runs.length} lần chạy</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Tên kịch bản</th>
              <th>Phương án</th>
              <th>Mức tải</th>
              <th>Tạo lúc</th>
              <th>Trạng thái</th>
              <th className="num">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={6} className="muted">Không có lần chạy nào khớp bộ lọc.</td></tr>
            )}
            {shown.map((r) => (
              <tr key={r.run_id} className={r.state === 'done' ? 'row-link' : undefined} onClick={r.state === 'done' ? () => navigate(`/runs/${r.run_id}`) : undefined}>
                <td>
                  <div className="act-title">{r.scenario_name}</div>
                  {r.state === 'error' && <div className="row-error">{errors[r.run_id] ?? 'Đang lấy thông báo lỗi…'}</div>}
                </td>
                <td><span className="opt-badge opt-badge-sm">{r.option}</span></td>
                <td>{LOAD_LABEL[r.load]}</td>
                <td>{formatTime(r.created_at)}</td>
                <td><span className={`badge badge-${r.state}`}>{STATE_LABEL[r.state]}</span></td>
                <td className="num">{r.state === 'done' ? <span className="act-link">Xem kết quả →</span> : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
