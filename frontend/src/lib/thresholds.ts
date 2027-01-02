// Tiêu chí chọn phương án, theo mục 6.2 và ý D3 trong docs/01-requirements.md:
// ở tải CAO, PDR của web ≥ 95 % và độ trễ trung bình của web ≤ 100 ms; trong các phương án đạt thì chọn cái rẻ nhất.
// Muốn đổi số thì sửa tài liệu trước, rồi sửa ở đây.
import type { Load, ProfileStats } from '../types'

export interface Threshold {
  key: 'pdr' | 'delay' | 'cost' | 'throughput'
  label: string
  unit: string
  /** 'min' = càng cao càng tốt (giá trị ≥ ngưỡng là đạt); 'max' = càng thấp càng tốt */
  kind: 'min' | 'max'
  /** null = chỉ số tham khảo, không xét đạt / chưa đạt. NaN = ô nhập đang để trống */
  value: number | null
}

export const DEFAULT_THRESHOLDS: Threshold[] = [
  { key: 'pdr', label: 'PDR web', unit: '%', kind: 'min', value: 95 },
  { key: 'delay', label: 'Độ trễ web trung bình', unit: 'ms', kind: 'max', value: 100 },
  { key: 'cost', label: 'Chi phí 12 tháng', unit: 'triệu đ', kind: 'max', value: null },
  { key: 'throughput', label: 'Throughput tổng', unit: 'Mbps', kind: 'min', value: null },
]

/** Chỉ số là ràng buộc (có ngưỡng) */
export type Constraint = Threshold & { value: number }

export function constraintsOf(ts: Threshold[]): Constraint[] {
  return ts.filter((t): t is Constraint => t.value !== null)
}

/** Ràng buộc chỉ áp dụng ở tải cao; ở tải thấp mọi chỉ số chỉ để tham khảo */
export function forLoad(ts: Threshold[], load: Load): Threshold[] {
  return load === 'high' ? ts : ts.map((t) => ({ ...t, value: null }))
}

/** true = đạt, false = chưa đạt, null = không có số liệu hoặc không có ngưỡng để xét */
export function passes(t: Threshold, v: number | null): boolean | null {
  if (v === null || t.value === null || Number.isNaN(t.value)) return null
  return t.kind === 'min' ? v >= t.value : v <= t.value
}

/** PDR (%) = 100 − mất gói; null nếu không có số liệu */
export function pdrOf(p: ProfileStats): number | null {
  return p.loss_pct === null ? null : 100 - p.loss_pct
}
