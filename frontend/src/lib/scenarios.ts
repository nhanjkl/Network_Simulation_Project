// Ba phương án mẫu và hai mức tải (scenarios/office-basic/variants + loads).
// Dùng để: đặt tên hàng trong ma trận, và tạo nhanh các lần chạy còn thiếu.
import type { Config, Load } from '../types'

export const OPTIONS = ['A', 'B', 'C'] as const
export const LOADS: Load[] = ['low', 'high']

export const OPTION_INFO: Record<string, { name: string; sub: string }> = {
  A: { name: 'Hiện trạng', sub: '2 AP · 50 Mbps' },
  B: { name: 'Nâng cấp Wi-Fi', sub: '3 AP · 50 Mbps' },
  C: { name: 'Nâng cấp băng thông', sub: '3 AP · 100 Mbps' },
}

const TRAFFIC: Record<Load, Config['traffic']> = {
  low: { load: 'low', wifi_users: 26, profiles: [{ type: 'web', sessions: 15 }, { type: 'file', sessions: 3 }] },
  high: { load: 'high', wifi_users: 26, profiles: [{ type: 'web', sessions: 20 }, { type: 'file', sessions: 10 }] },
}

const TWO_APS: Config['aps'] = [
  { id: 'ap1', position: 'P1', channel: 36 },
  { id: 'ap2', position: 'P2', channel: 44 },
]
const THREE_APS: Config['aps'] = [...TWO_APS, { id: 'ap3', position: 'P3', channel: 48 }]

/** Cấu hình đầy đủ của một phương án mẫu ở một mức tải, lần chạy thứ `run` */
export function sampleConfig(option: string, load: Load, run: number): Config {
  return {
    schema_version: '1.0',
    scenario_name: `Phuong an ${option} - ${load === 'low' ? 'tai thap' : 'tai cao'} - run ${run}`,
    option,
    office: { width_m: 20, depth_m: 10 },
    aps: option === 'A' ? TWO_APS : THREE_APS,
    wired: { desktops: 4, lan_mbps: 1000, lan_delay_ms: 0.5 },
    bottleneck: { bandwidth_mbps: option === 'C' ? 100 : 50, delay_ms: 10, queue_packets: 100 },
    traffic: TRAFFIC[load],
    sim: { duration_s: 30, warmup_s: 2, seed: 1, run },
  }
}
