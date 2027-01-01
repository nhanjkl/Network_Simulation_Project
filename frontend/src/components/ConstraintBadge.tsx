// Mức đáp ứng ràng buộc.
export default function ConstraintBadge({ value, max }: { value: number | null; max: number }) {
  if (value == null || Number.isNaN(max)) return <span className="badge">Không xét</span>
  return value <= max ? <span className="badge done">Đạt</span> : <span className="badge error">Không đạt</span>
}
