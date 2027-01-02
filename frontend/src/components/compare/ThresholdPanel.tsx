// Khối "Ngưỡng yêu cầu": mỗi ràng buộc một ô nhập, đổi số là bảng và biểu đồ tự tính lại.
import type { Threshold } from '../../lib/thresholds'
import { constraintsOf } from '../../lib/thresholds'

interface Props {
  thresholds: Threshold[]
  onChange: (key: Threshold['key'], value: number) => void
  onReset: () => void
  isDefault: boolean
}

export default function ThresholdPanel({ thresholds, onChange, onReset, isDefault }: Props) {
  return (
    <section className="card thr-panel" aria-labelledby="thr-title">
      <div className="thr-head">
        <h2 id="thr-title" className="section-title">Ngưỡng yêu cầu</h2>
        <span className="thr-hint">
          {isDefault
            ? 'Theo tiêu chí của nhóm · trong các phương án đạt, chọn cái rẻ nhất'
            : 'Đang dùng số khác với tiêu chí của nhóm, chỉ để thử'}
        </span>
        <button type="button" className="thr-reset" onClick={onReset} disabled={isDefault}>
          Khôi phục mặc định
        </button>
      </div>
      <div className="thr-grid">
        {constraintsOf(thresholds).map((t) => {
          const id = `thr-${t.key}`
          return (
            <div key={t.key} className="thr-tile">
              <label htmlFor={id} className="thr-label">{t.label}</label>
              <div className="thr-input">
                <span className="thr-sign" aria-label={t.kind === 'min' ? 'tối thiểu' : 'tối đa'}>
                  {t.kind === 'min' ? '≥' : '≤'}
                </span>
                <input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={t.key === 'pdr' ? 0.5 : 1}
                  value={Number.isFinite(t.value) ? t.value : ''}
                  onChange={(e) => {
                    const v = e.target.valueAsNumber
                    onChange(t.key, Number.isFinite(v) ? v : NaN)
                  }}
                />
                <span className="thr-unit">{t.unit}</span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
