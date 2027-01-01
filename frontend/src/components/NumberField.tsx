// Ô nhập số. Ô để trống được giữ là NaN để validate() báo lỗi.
export default function NumberField(props: {
  label: string
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number | 'any'
}) {
  const { label, value, onChange, ...rest } = props
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        {...rest}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
      />
      <small>
        {rest.min}–{rest.max}
      </small>
    </label>
  )
}
