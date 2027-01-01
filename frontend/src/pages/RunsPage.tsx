// F3: chạy và theo dõi mô phỏng.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getRun, listRuns } from '../api/client'
import type { RunSummary } from '../types'
import { LOAD_LABEL, STATE_LABEL, formatTime } from '../lib/format'

const POLL_MS = 2000 // có lần chạy chưa xong thì hỏi lại mỗi 2 giây

export default function RunsPage() {
  const navigate = useNavigate()
  const [runs, setRuns] = useState<RunSummary[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({}) // run_id -> thông báo lỗi
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [optionFilter, setOptionFilter] = useState('all')
  const [loadFilter, setLoadFilter] = useState('all')

  const load = useCallback(async () => {
    try {
      const list = await listRuns()
      setRuns(list)
      setApiError(null)

      // GET /api/runs không có thông báo lỗi, nên hỏi riêng từng lần chạy bị lỗi
      const missing = list.filter((r) => r.state === 'error' && !(r.run_id in errors))
      if (missing.length > 0) {
        const details = await Promise.all(missing.map((r) => getRun(r.run_id).catch(() => null)))
        setErrors((old) => {
          const next = { ...old }
          details.forEach((d, i) => {
            next[missing[i].run_id] = d?.error ?? 'Không rõ lỗi'
          })
          return next
        })
      }
    } catch (e) {
      setApiError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [errors])

  // Tải lần đầu
  useEffect(() => {
    load()
  }, [])

  // Tự cập nhật khi còn lần chạy đang chờ/đang chạy; xong hết thì dừng
  const hasActive = runs.some((r) => r.state === 'queued' || r.state === 'running')
  useEffect(() => {
    if (!hasActive) return
    const timer = setInterval(load, POLL_MS)
    return () => clearInterval(timer)
  }, [hasActive, load])

  const options = [...new Set(runs.map((r) => r.option))].sort()
  const shown = runs.filter(
    (r) => (optionFilter === 'all' || r.option === optionFilter) && (loadFilter === 'all' || r.load === loadFilter),
  )

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2>Danh sách lần chạy</h2>
          <p className="muted">
            {hasActive
              ? 'Đang có lần chạy chưa xong, trang tự cập nhật mỗi 2 giây.'
              : 'Bấm vào một lần chạy đã xong để xem kết quả.'}
          </p>
        </div>
        <button className="btn" onClick={load}>Làm mới</button>
      </div>

      {apiError && (
        <div className="alert alert-error">
          <strong>Không tải được danh sách.</strong> {apiError}
        </div>
      )}

      {runs.length > 0 && (
        <div className="filters">
          <label>
            Phương án
            <select value={optionFilter} onChange={(e) => setOptionFilter(e.target.value)}>
              <option value="all">Tất cả</option>
              {options.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </label>
          <label>
            Mức tải
            <select value={loadFilter} onChange={(e) => setLoadFilter(e.target.value)}>
              <option value="all">Tất cả</option>
              <option value="low">Thấp</option>
              <option value="high">Cao</option>
            </select>
          </label>
          <span className="muted">{shown.length} / {runs.length} lần chạy</span>
        </div>
      )}

      {loading ? (
        <p className="muted">Đang tải…</p>
      ) : runs.length === 0 && !apiError ? (
        <p className="muted">Chưa có lần chạy nào. Vào trang Cấu hình để tạo lần chạy đầu tiên.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Tên kịch bản</th>
                <th>Phương án</th>
                <th>Mức tải</th>
                <th>Thời gian tạo</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan={5} className="muted">Không có lần chạy nào khớp bộ lọc.</td>
                </tr>
              )}
              {shown.map((r) => {
                const clickable = r.state === 'done'
                return (
                  <tr
                    key={r.run_id}
                    className={clickable ? 'row-link' : undefined}
                    onClick={clickable ? () => navigate(`/runs/${r.run_id}`) : undefined}
                    title={clickable ? 'Xem kết quả' : undefined}
                  >
                    <td>
                      {r.scenario_name}
                      {r.state === 'error' && (
                        <div className="row-error">{errors[r.run_id] ?? 'Đang lấy thông báo lỗi…'}</div>
                      )}
                    </td>
                    <td>{r.option}</td>
                    <td>{LOAD_LABEL[r.load] ?? r.load}</td>
                    <td>{formatTime(r.created_at)}</td>
                    <td>
                      <span className={`badge badge-${r.state}`}>{STATE_LABEL[r.state] ?? r.state}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
