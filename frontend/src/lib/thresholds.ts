// Ngưỡng yêu cầu để đánh dấu Đạt / Chưa đạt.
// CÁC SỐ DƯỚI ĐÂY LÀ TẠM, nhóm cần chốt lại (tiêu chí chọn phương án, mục 6 báo cáo).

export interface Threshold {
  key: 'throughput' | 'delay' | 'loss' | 'cost'
  label: string
  unit: string
  /** 'min' = càng cao càng tốt (giá trị ≥ ngưỡng là đạt); 'max' = càng thấp càng tốt */
  kind: 'min' | 'max'
  value: number
}

export const DEFAULT_THRESHOLDS: Threshold[] = [
  { key: 'throughput', label: 'Throughput tổng', unit: 'Mbps', kind: 'min', value: 60 },
  { key: 'delay', label: 'Độ trễ trung bình', unit: 'ms', kind: 'max', value: 45 },
  { key: 'loss', label: 'Mất gói', unit: '%', kind: 'max', value: 5 },
  { key: 'cost', label: 'Chi phí 12 tháng', unit: 'triệu đ', kind: 'max', value: 20 },
]

/** true = đạt, false = chưa đạt, null = không có số liệu để xét */
export function passes(t: Threshold, v: number | null): boolean | null {
  if (v === null) return null
  return t.kind === 'min' ? v >= t.value : v <= t.value
}
