// F2.4: giả định của từng loại lưu lượng, lấy từ GET /api/meta/profiles.
import type { TrafficProfiles } from '../../types'
import { formatNum } from '../../lib/format'

interface Props {
  data: TrafficProfiles | null
  failed: boolean
}

const DISTRIBUTION: Record<string, string> = { exponential: 'phân phối mũ' }

const num = (v: number) => formatNum(v, Number.isInteger(v) ? 0 : 2)

function timeText(t: { distribution: string; mean_s: number }) {
  return `trung bình ${num(t.mean_s)} s (${DISTRIBUTION[t.distribution] ?? t.distribution})`
}

export default function ProfileAssumptions({ data, failed }: Props) {
  if (!data) return <p className="field-hint">{failed ? 'Không tải được giả định lưu lượng từ backend.' : 'Đang tải giả định lưu lượng…'}</p>
  const { web, file } = data.profiles
  return (
    <div className="assume">
      <div className="field-label">Giả định của mỗi phiên</div>
      <ul className="assume-list">
        <li>
          <b>Web:</b> {web.transport}, gói {num(web.packet_size_bytes)} byte, {num(web.data_rate_mbps)} Mbps khi bật; bật {timeText(web.on_time)}, tắt {timeText(web.off_time)}.
        </li>
        <li>
          <b>File:</b> {file.transport}, gửi {num(file.bytes_per_session / 1e6)} MB nhanh nhất có thể; bắt đầu ngẫu nhiên trong {num(file.start_spread_s)} s sau warm-up.
        </li>
        <li>Mọi phiên dừng trước khi kết thúc mô phỏng {num(data.app_stop_before_end_s)} s.</li>
      </ul>
    </div>
  )
}
