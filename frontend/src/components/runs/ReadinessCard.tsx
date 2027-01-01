// Thẻ "So sánh tải thấp / tải cao": đủ dữ liệu cho cả 3 phương án chưa.
import { Link } from 'react-router-dom'
import type { Load } from '../../types'
import type { Cell } from './shared'

interface Props {
  load: Load
  cells: Cell[] // A, B, C ở mức tải này
  target: number
  busy: boolean
  onRunMissing: () => void
}

export default function ReadinessCard({ load, cells, target, busy, onRunMissing }: Props) {
  const ready = cells.every((c) => c.done >= target)
  const label = load === 'low' ? 'tải thấp' : 'tải cao'
  return (
    <section className={`card card-flush ready-card ${ready ? 'is-ready' : ''}`}>
      <div className="ready-head">
        <div>
          <h2 className="section-title">So sánh {label}</h2>
          <div className={ready ? 'ready-ok' : 'ready-no'}>
            {ready ? 'Sẵn sàng: cả 3 phương án đủ dữ liệu' : 'Chưa sẵn sàng: còn thiếu lần chạy'}
          </div>
        </div>
        {ready ? (
          <Link className="btn btn-primary" to={`/compare?load=${load}`}>So sánh →</Link>
        ) : (
          <button className="btn btn-ghost" onClick={onRunMissing} disabled={busy}>
            {busy ? 'Đang gửi…' : 'Chạy phần còn thiếu'}
          </button>
        )}
      </div>
      <ul className="ready-list">
        {cells.map((c) => {
          const ok = c.done >= target
          return (
            <li key={c.option}>
              <span className={`ready-mark ${ok ? 'ok' : 'no'}`} aria-label={ok ? 'Đủ' : 'Thiếu'}>{ok ? '✓' : '!'}</span>
              <span className="ready-name">Phương án {c.option}</span>
              <span className="ready-track">
                <span className={`ready-fill ${ok ? 'ok' : ''}`} style={{ width: `${Math.min(100, (c.done / target) * 100)}%` }} />
              </span>
              <span className="ready-count">{Math.min(c.done, target)}/{target}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
