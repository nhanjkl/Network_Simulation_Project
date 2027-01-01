// Biểu đồ so sánh Duyệt web và Truyền file (theo by_profile của result.json).
import type { ProfileStats } from '../types'
import { formatNum } from '../lib/format'

interface Props {
  web: ProfileStats
  file: ProfileStats
  webSessions?: number
  fileSessions?: number
}

const WEB = '#7FA2E8'
const FILE = '#0B1F4D'

function Pair(props: { title: string; hint: string; web: number | null; file: number | null }) {
  const max = Math.max(props.web ?? 0, props.file ?? 0) || 1
  const row = (label: string, v: number | null, color: string) => (
    <div className="hbar">
      <span className="hbar-label">{label}</span>
      <div className="hbar-track">
        <div className="hbar-fill" style={{ width: `${v === null ? 0 : (v / max) * 100}%`, background: color }} />
      </div>
      <span className="hbar-value">{formatNum(v, 1)}</span>
    </div>
  )
  return (
    <div className="hbar-group">
      <div className="hbar-title">
        {props.title} · {props.hint}
      </div>
      {row('Duyệt web', props.web, WEB)}
      {row('Truyền file', props.file, FILE)}
    </div>
  )
}

export default function MetricChart({ web, file, webSessions, fileSessions }: Props) {
  return (
    <section className="card">
      <div className="section-head">
        <div>
          <h2 className="section-title">Theo loại lưu lượng</h2>
          <p className="section-sub">So sánh hai nhóm ứng dụng trong cùng lần chạy</p>
        </div>
        <div className="legend">
          <span><i className="dot-sq" style={{ background: WEB }} />Duyệt web{webSessions !== undefined && ` · ${webSessions} phiên`}</span>
          <span><i className="dot-sq" style={{ background: FILE }} />Truyền file{fileSessions !== undefined && ` · ${fileSessions} phiên`}</span>
        </div>
      </div>
      <div className="grid-3">
        <Pair title="Throughput (Mbps)" hint="cao hơn = tốt" web={web.throughput_mbps} file={file.throughput_mbps} />
        <Pair title="Độ trễ TB (ms)" hint="thấp hơn = tốt" web={web.mean_delay_ms} file={file.mean_delay_ms} />
        <Pair title="Mất gói (%)" hint="thấp hơn = tốt" web={web.loss_pct} file={file.loss_pct} />
      </div>
    </section>
  )
}
