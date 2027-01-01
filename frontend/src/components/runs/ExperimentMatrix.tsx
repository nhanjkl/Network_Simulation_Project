// Ma trận thí nghiệm: 3 phương án × 2 mức tải, mỗi ô là thanh N đoạn.
import { Link } from 'react-router-dom'
import { OPTION_INFO } from '../../lib/scenarios'
import type { Cell } from './shared'
import { SLOT_COLOR, slotsOf } from './shared'

interface Props {
  rows: { option: string; low: Cell; high: Cell }[]
  target: number
}

function Counts({ c, target }: { c: Cell; target: number }) {
  const missing = Math.max(0, target - c.runs.length)
  const parts: { text: string; cls: string }[] = []
  if (c.running) parts.push({ text: `${c.running} đang chạy`, cls: 'txt-run' })
  if (c.queued) parts.push({ text: `${c.queued} chờ`, cls: 'txt-wait' })
  if (c.error) parts.push({ text: `${c.error} lỗi`, cls: 'txt-bad' })
  if (missing) parts.push({ text: `${missing} chưa chạy`, cls: 'txt-muted' })
  if (!parts.length) return <div className="cell-counts txt-good">Đủ, không lỗi</div>
  return (
    <div className="cell-counts">
      {parts.map((p, i) => (
        <span key={p.text} className={p.cls}>{i > 0 && ' · '}{p.text}</span>
      ))}
    </div>
  )
}

function MatrixCell({ c, target }: { c: Cell; target: number }) {
  return (
    <Link className="matrix-cell" to={`/runs?view=table&option=${c.option}&load=${c.load}`}>
      <div className="cell-load">{c.load === 'low' ? 'Tải thấp' : 'Tải cao'}</div>
      <div className="cell-top">
        <span className="cell-done">
          {Math.min(c.done, target)}<span className="cell-of"> / {target} xong</span>
        </span>
        <span className="cell-link">Xem {c.runs.length} lần chạy →</span>
      </div>
      <div className="seg-bar" role="img" aria-label={`${c.done} xong, ${c.running} đang chạy, ${c.queued} chờ, ${c.error} lỗi trên ${target}`}>
        {slotsOf(c, target).map((s, i) => (
          <span key={i} className={s === 'none' ? 'seg seg-none' : 'seg'} style={s === 'none' ? undefined : { background: SLOT_COLOR[s] }} />
        ))}
      </div>
      <Counts c={c} target={target} />
    </Link>
  )
}

export default function ExperimentMatrix({ rows, target }: Props) {
  const total = rows.length * 2 * target
  const done = rows.reduce((s, r) => s + Math.min(r.low.done, target) + Math.min(r.high.done, target), 0)
  return (
    <section className="card">
      <div className="section-head">
        <h2 className="section-title">Ma trận thí nghiệm</h2>
        <div className="overall">
          <div className="overall-track"><div className="overall-fill" style={{ width: `${(done / total) * 100}%` }} /></div>
          <span className="overall-text">{done} / {total} xong</span>
        </div>
      </div>
      <div className="matrix">
        <div />
        <div className="matrix-col">Tải thấp</div>
        <div className="matrix-col">Tải cao</div>
        {rows.map((r) => (
          <div key={r.option} className="matrix-row">
            <div className="opt-label">
              <span className="opt-badge">{r.option}</span>
              <div>
                <div className="opt-name">{OPTION_INFO[r.option]?.name ?? `Phương án ${r.option}`}</div>
                <div className="opt-sub">{OPTION_INFO[r.option]?.sub ?? ''}</div>
              </div>
            </div>
            <MatrixCell c={r.low} target={target} />
            <MatrixCell c={r.high} target={target} />
          </div>
        ))}
      </div>
      <div className="legend legend-foot">
        <span><i className="dot-sq" style={{ background: SLOT_COLOR.done }} />Xong</span>
        <span><i className="dot-sq" style={{ background: SLOT_COLOR.running }} />Đang chạy</span>
        <span><i className="dot-sq" style={{ background: SLOT_COLOR.queued }} />Chờ</span>
        <span><i className="dot-sq" style={{ background: SLOT_COLOR.error }} />Lỗi</span>
        <span><i className="dot-sq seg-none" />Chưa chạy</span>
      </div>
    </section>
  )
}
