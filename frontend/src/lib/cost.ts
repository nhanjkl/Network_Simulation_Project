// Chi phí 12 tháng theo scenarios/price-list.json. Đây là giá GIẢ ĐỊNH.
import type { Config } from '../types'

const AP_COST = 3_000_000
const MONTHLY: Record<number, number> = { 50: 500_000, 100: 900_000 }

/** null nếu bảng giá không có mức băng thông này */
export function yearlyCost(c: Config): number | null {
  const monthly = MONTHLY[c.bottleneck.bandwidth_mbps]
  return monthly === undefined ? null : c.aps.length * AP_COST + 12 * monthly
}
