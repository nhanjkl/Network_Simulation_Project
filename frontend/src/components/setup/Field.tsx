// Ô nhập số có đơn vị, dòng giải thích và lỗi ngay bên dưới (dùng trong trang Thiết lập).
import { useId } from 'react'

interface Props {
  label: string
  value: number
  unit?: string
  hint?: string
  error?: string
  step?: number
  onChange: (v: number) => void
}

export default function Field({ label, value, unit, hint, error, step = 1, onChange }: Props) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">{label}</label>
      <div className={error ? 'field-box has-error' : 'field-box'}>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          value={Number.isFinite(value) ? value : ''}
          aria-invalid={!!error}
          aria-describedby={`${id}-msg`}
          onChange={(e) => onChange(e.target.valueAsNumber)}
        />
        {unit && <span className="field-unit">{unit}</span>}
      </div>
      <div id={`${id}-msg`}>
        {error && <p className="field-error">{error}</p>}
        {hint && <p className="field-hint">{hint}</p>}
      </div>
    </div>
  )
}
