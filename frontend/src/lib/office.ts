// Dữ liệu cố định của văn phòng mẫu và bảng giá giả định.
// Nguồn: scenarios/office-basic/layout.json và scenarios/price-list.json.
import type { Config } from '../types'

/** Vị trí đặt AP, đơn vị mét, gốc (0, 0) ở góc trên trái */
export const AP_POSITIONS: Record<string, { x: number; y: number; label: string }> = {
  P1: { x: 2, y: 2, label: 'Trên trái' },
  P2: { x: 18, y: 2, label: 'Trên phải' },
  P3: { x: 10, y: 5, label: 'Giữa' },
  P4: { x: 2, y: 8, label: 'Dưới trái' },
  P5: { x: 18, y: 8, label: 'Dưới phải' },
}

export const OFFICE = { width_m: 20, depth_m: 10 }

/** Màu cho từng AP (tối đa 4 AP), máy Wi-Fi tô theo màu AP mà nó nối */
export const AP_COLORS = ['#3B6FE0', '#F08A2E', '#1FA463', '#8B5CF6']

/** Bảng giá GIẢ ĐỊNH, chỉ để so sánh (price-list.json) */
export const PRICE = {
  apUnitCost: 3_000_000,
  periodMonths: 12,
  bandwidthMonthly: { 50: 500_000, 100: 900_000 } as Record<number, number>,
}

/** Chi phí 12 tháng = số AP × giá AP + 12 × phí tháng. null nếu băng thông không có trong bảng giá */
export function costOf(config: Pick<Config, 'aps' | 'bottleneck'>): number | null {
  const monthly = PRICE.bandwidthMonthly[config.bottleneck.bandwidth_mbps]
  if (monthly === undefined) return null
  return config.aps.length * PRICE.apUnitCost + PRICE.periodMonths * monthly
}
