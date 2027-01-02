// Mức đáp ứng ràng buộc: 1 ô chỉ số có vạch ngưỡng và nhãn Đạt / Chưa đạt.
import type { Threshold } from '../lib/thresholds'
import { passes } from '../lib/thresholds'
import { formatNum } from '../lib/format'

interface Props {
  threshold: Threshold
  value: number | null
  /** chữ nhỏ dưới vạch, mặc định tự ghi "Yêu cầu ≤ 100 ms · càng thấp càng tốt" */
  note?: string
}

export function StatusBadge({ ok }: { ok: boolean | null }) {
  if (ok === null) return <span className="pill pill-muted">Không đủ dữ liệu</span>
  return ok ? <span className="pill pill-good">Đạt</span> : <span className="pill pill-bad">Chưa đạt</span>
}

export default function ConstraintBadge({ threshold: t, value, note }: Props) {
  const ok = passes(t, value)
  const limit = t.value
  // Thang của vạch: rộng hơn giá trị lớn nhất một chút để vạch ngưỡng không dính mép
  const scaleMax = Math.max(value ?? 0, limit ?? 0) * 1.15 || 1
  const fill = value === null ? 0 : Math.min(100, (value / scaleMax) * 100)
  const sign = t.kind === 'min' ? '≥' : '≤'
  const hint = t.kind === 'min' ? 'càng cao càng tốt' : 'càng thấp càng tốt'

  return (
    <div className="card metric-card">
      <div className="metric-head">
        <span className="metric-label">{t.label}</span>
        {limit !== null && <StatusBadge ok={ok} />}
      </div>
      <div className="metric-value">
        {formatNum(value, 1)} <span className="metric-unit">{t.unit}</span>
      </div>
      {limit !== null && (
        <div className="meter" role="img" aria-label={`${t.label}: ${formatNum(value, 1)} ${t.unit}, ngưỡng ${sign} ${limit} ${t.unit}`}>
          <div className={`meter-fill ${ok === false ? 'meter-bad' : ok ? 'meter-good' : ''}`} style={{ width: `${fill}%` }} />
          <div className="meter-mark" style={{ left: `${(limit / scaleMax) * 100}%` }} />
        </div>
      )}
      <div className="metric-note">
        {note ?? (limit === null ? `Chỉ tham khảo · ${hint}` : `Yêu cầu ${sign} ${formatNum(limit, 0)} ${t.unit} · ${hint}`)}
      </div>
    </div>
  )
}
