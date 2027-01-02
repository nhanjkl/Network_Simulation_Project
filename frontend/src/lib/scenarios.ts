// Ba phương án mẫu và hai mức tải (scenarios/office-basic/variants + loads).
// Cấu hình lấy từ backend (backend đọc thư mục scenarios/), không ghi cứng số liệu ở đây.
import type { Config, Load } from '../types'
import { getScenario, listScenarios } from '../api/client'

export const OPTIONS = ['A', 'B', 'C'] as const
export const LOADS: Load[] = ['low', 'high']

export const OPTION_INFO: Record<string, { name: string; sub: string }> = {
  A: { name: 'Hiện trạng', sub: '2 AP · 50 Mbps' },
  B: { name: 'Nâng cấp Wi-Fi', sub: '3 AP · 50 Mbps' },
  C: { name: 'Nâng cấp băng thông', sub: '3 AP · 100 Mbps' },
}

export interface Samples {
  /** mã phương án -> config.json mẫu */
  configs: Record<string, Config>
  traffic: Record<Load, Config['traffic']>
}

/** Tải 3 phương án mẫu và 2 mức tải. Báo lỗi nếu backend trả thiếu. */
export async function loadSamples(): Promise<Samples> {
  const list = await listScenarios()
  const configs: Record<string, Config> = {}
  await Promise.all(
    OPTIONS.map(async (o) => {
      const v = list.variants.find((x) => x.option === o)
      if (!v) throw new Error(`Backend không có phương án mẫu ${o}`)
      configs[o] = await getScenario(v.name)
    }),
  )
  const trafficOf = (l: Load) => {
    const t = list.loads.find((x) => x.load === l)
    if (!t) throw new Error(`Backend không có mức tải mẫu "${l}"`)
    return t
  }
  return { configs, traffic: { low: trafficOf('low'), high: trafficOf('high') } }
}

/** Cấu hình đầy đủ của một phương án mẫu ở một mức tải, lần chạy thứ `run` */
export function sampleConfig(samples: Samples, option: string, load: Load, run: number): Config {
  const base = samples.configs[option]
  return {
    ...base,
    scenario_name: `Phuong an ${option} - ${load === 'low' ? 'tai thap' : 'tai cao'} - run ${run}`,
    traffic: samples.traffic[load],
    sim: { ...base.sim, run },
  }
}
