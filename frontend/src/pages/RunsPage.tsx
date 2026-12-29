// F3: chạy và theo dõi mô phỏng.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listRuns } from '../api/client'
import { LOAD_LABEL } from '../lib/config'
import { errorText, time } from '../lib/format'
import type { RunSummary } from '../types'

export default function RunsPage() {
  const [runs, setRuns] = useState<RunSummary[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let timer = 0
    async function tick() {
      try {
        const list = await listRuns()
        if (!active) return
        setRuns([...list].sort((a, b) => b.created_at.localeCompare(a.created_at)))
        setError('')
      } catch (e) {
        if (active) setError(errorText(e))
      }
      if (active) timer = window.setTimeout(tick, 3000)
    }
    tick()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [])

  return (
    <div className="card">
      <h2>Danh sách lần chạy</h2>
      {error && <div className="alert error">{error}</div>}
      {!runs && !error && <p className="muted">Đang tải…</p>}
      {runs?.length === 0 && (
        <p className="muted">
          Chưa có lần chạy nào. <Link to="/scenario">Cấu hình kịch bản</Link>
        </p>
      )}
      {runs && runs.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {['Mã', 'Kịch bản', 'Phương án', 'Tải', 'Trạng thái', 'Tạo lúc', ''].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.run_id}>
                  <td>{r.run_id.slice(0, 8)}</td>
                  <td>{r.scenario_name}</td>
                  <td>{r.option}</td>
                  <td>{LOAD_LABEL[r.load]}</td>
                  <td>
                    <span className={`badge ${r.state}`}>{r.state}</span>
                  </td>
                  <td>{time(r.created_at)}</td>
                  <td>
                    <Link to={`/runs/${encodeURIComponent(r.run_id)}`}>Mở</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
