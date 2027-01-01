// Bảng từng luồng, bấm tiêu đề cột để sắp xếp.
import { useState } from 'react'
import type { Flow } from '../types'
import { PROFILE_LABEL, formatNum } from '../lib/format'

type Key = 'node' | 'profile' | 'protocol' | 'throughput_mbps' | 'mean_delay_ms' | 'loss_pct'

const COLUMNS: { key: Key; label: string; numeric?: boolean }[] = [
  { key: 'node', label: 'Máy' },
  { key: 'profile', label: 'Loại' },
  { key: 'protocol', label: 'Giao thức' },
  { key: 'throughput_mbps', label: 'Throughput (Mbps)', numeric: true },
  { key: 'mean_delay_ms', label: 'Độ trễ (ms)', numeric: true },
  { key: 'loss_pct', label: 'Mất gói (%)', numeric: true },
]

export default function ResultTable({ flows }: { flows: Flow[] }) {
  const [sortKey, setSortKey] = useState<Key>('throughput_mbps')
  const [asc, setAsc] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const LIMIT = 10

  const sorted = [...flows].sort((a, b) => {
    const x = a[sortKey]
    const y = b[sortKey]
    // ô không có số (null) luôn nằm cuối
    if (x === null) return 1
    if (y === null) return -1
    const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'vi', { numeric: true })
    return asc ? r : -r
  })

  const sortBy = (k: Key) => {
    if (k === sortKey) setAsc(!asc)
    else {
      setSortKey(k)
      setAsc(true)
    }
  }

  return (
    <section className="card card-flush">
      <div className="section-head section-pad">
        <h2 className="section-title">Từng luồng ({flows.length})</h2>
        <span className="section-sub">Bấm tiêu đề cột để sắp xếp · "—" = không đủ gói để tính</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} className={c.numeric ? 'num' : undefined} aria-sort={sortKey === c.key ? (asc ? 'ascending' : 'descending') : 'none'}>
                  <button className="th-btn" onClick={() => sortBy(c.key)}>
                    {c.label}
                    <span className="th-arrow">{sortKey === c.key ? (asc ? '▲' : '▼') : ''}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(showAll ? sorted : sorted.slice(0, LIMIT)).map((f) => (
              <tr key={f.flow_id}>
                <td>{f.node}</td>
                <td>{PROFILE_LABEL[f.profile] ?? f.profile}</td>
                <td>{f.protocol}</td>
                <td className="num">{formatNum(f.throughput_mbps, 2)}</td>
                <td className="num">{formatNum(f.mean_delay_ms, 1)}</td>
                <td className="num">{formatNum(f.loss_pct, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {flows.length > LIMIT && (
        <div className="table-more">
          <button className="btn btn-ghost" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Thu gọn' : `Xem đủ ${flows.length} luồng`}
          </button>
        </div>
      )}
    </section>
  )
}
