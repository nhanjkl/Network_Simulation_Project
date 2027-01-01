// Hai khối dưới cùng: "Đang diễn ra" và "Vừa kết thúc".
import { Link } from 'react-router-dom'
import type { RunSummary } from '../../types'
import { LOAD_LABEL, formatClock, timeAgo } from '../../lib/format'
import { SLOT_COLOR } from './shared'

interface Props {
  runs: RunSummary[] // mới → cũ
  errors: Record<string, string>
  finishedAt: Record<string, string | null>
  onRerun: (id: string) => void
  rerunning: string | null
}

const SHOW = 4
const tag = (r: RunSummary) => `Phương án ${r.option} · ${LOAD_LABEL[r.load]}`

export default function ActivityPanels({ runs, errors, finishedAt, onRerun, rerunning }: Props) {
  const running = runs.filter((r) => r.state === 'running')
  const queued = runs.filter((r) => r.state === 'queued').reverse() // chờ lâu nhất lên đầu
  const live = [...running, ...queued]
  const ended = runs
    .filter((r) => r.state === 'done' || r.state === 'error')
    .sort((a, b) => (finishedAt[b.run_id] ?? b.created_at).localeCompare(finishedAt[a.run_id] ?? a.created_at))

  return (
    <div className="activity" id="dang-dien-ra">
      <section className="card activity-card">
        <div className="activity-head">
          <h2 className="section-title">Đang diễn ra</h2>
          <span className="chip">{running.length} đang chạy · {queued.length} chờ</span>
        </div>
        {live.length === 0 ? (
          <p className="muted activity-empty">Không có lần chạy nào đang chạy hoặc đang chờ.</p>
        ) : (
          <ul className="activity-list">
            {live.slice(0, SHOW).map((r) => (
              <li key={r.run_id}>
                <span className="dot" style={{ background: SLOT_COLOR[r.state] }} />
                <div className="act-main">
                  <div className="act-title">{r.scenario_name}</div>
                  <div className="act-sub">
                    {tag(r)} · {r.state === 'running' ? 'đang chạy' : `chờ, vị trí ${queued.indexOf(r) + 1} trong hàng`}
                  </div>
                </div>
                <span className="act-when">tạo {formatClock(r.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
        {live.length > SHOW && <div className="activity-foot muted">+ {live.length - SHOW} lần chạy khác đang chạy hoặc chờ</div>}
      </section>

      <section className="card activity-card">
        <div className="activity-head">
          <h2 className="section-title">Vừa kết thúc</h2>
          <span className="chip">{ended.length} lần</span>
        </div>
        {ended.length === 0 ? (
          <p className="muted activity-empty">Chưa có lần chạy nào kết thúc.</p>
        ) : (
          <ul className="activity-list">
            {ended.slice(0, SHOW).map((r) => (
              <li key={r.run_id}>
                <span className="dot" style={{ background: SLOT_COLOR[r.state] }} />
                <div className="act-main">
                  <div className="act-title">{r.scenario_name}</div>
                  <div className={`act-sub ${r.state === 'error' ? 'txt-bad' : ''}`}>
                    {r.state === 'error' ? `${tag(r)} · Lỗi: ${errors[r.run_id] ?? 'đang lấy thông báo…'}` : `${tag(r)} · xong`}
                  </div>
                </div>
                <span className="act-when">{timeAgo(finishedAt[r.run_id] ?? r.created_at)}</span>
                {r.state === 'done' ? (
                  <Link className="act-link" to={`/runs/${r.run_id}`}>Xem kết quả →</Link>
                ) : (
                  <button className="act-link" onClick={() => onRerun(r.run_id)} disabled={rerunning === r.run_id}>
                    {rerunning === r.run_id ? 'Đang gửi…' : 'Chạy lại'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="activity-foot">
          <Link className="act-link" to="/runs?view=table">Xem tất cả lần chạy dạng bảng →</Link>
        </div>
      </section>
    </div>
  )
}
