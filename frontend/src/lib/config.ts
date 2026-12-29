// Cấu hình mặc định và 3 phương án mẫu, chép từ scenarios/office-basic.
import type { ApConfig, ApPosition, Channel, Config, Load, Profile, TrafficConfig } from '../types'

export const POSITIONS: Record<ApPosition, { x: number; y: number; label: string }> = {
  P1: { x: 2, y: 2, label: 'Trên trái' },
  P2: { x: 18, y: 2, label: 'Trên phải' },
  P3: { x: 10, y: 5, label: 'Giữa' },
  P4: { x: 2, y: 8, label: 'Dưới trái' },
  P5: { x: 18, y: 8, label: 'Dưới phải' },
}
export const CHANNELS: Channel[] = [36, 40, 44, 48]
export const AP_IDS = ['ap1', 'ap2', 'ap3', 'ap4']

export const LOADS: Record<Load, TrafficConfig> = {
  low: { load: 'low', wifi_users: 26, profiles: [{ type: 'web', sessions: 15 }, { type: 'file', sessions: 3 }] },
  high: { load: 'high', wifi_users: 26, profiles: [{ type: 'web', sessions: 20 }, { type: 'file', sessions: 10 }] },
}
export const LOAD_LABEL: Record<Load, string> = { low: 'Tải thấp', high: 'Tải cao' }

const ap = (n: number, position: ApPosition, channel: Channel): ApConfig => ({ id: `ap${n}`, position, channel })

export const OPTIONS = [
  { option: 'A', title: 'Hiện trạng', desc: '2 AP, đường truyền 50 Mbps', aps: [ap(1, 'P1', 36), ap(2, 'P2', 44)], mbps: 50 },
  { option: 'B', title: 'Nâng cấp Wi-Fi', desc: '3 AP, đường truyền 50 Mbps', aps: [ap(1, 'P1', 36), ap(2, 'P2', 44), ap(3, 'P3', 48)], mbps: 50 },
  { option: 'C', title: 'Nâng cấp băng thông', desc: '3 AP, đường truyền 100 Mbps', aps: [ap(1, 'P1', 36), ap(2, 'P2', 44), ap(3, 'P3', 48)], mbps: 100 },
]

export function preset(option: string, load: Load): Config {
  const o = OPTIONS.find((x) => x.option === option) ?? OPTIONS[0]
  return structuredClone({
    schema_version: '1.0',
    scenario_name: `Option ${o.option} - ${load} load`,
    option: o.option,
    office: { width_m: 20, depth_m: 10 },
    aps: o.aps,
    wired: { desktops: 4, lan_mbps: 1000, lan_delay_ms: 0.5 },
    bottleneck: { bandwidth_mbps: o.mbps, delay_ms: 10, queue_packets: 100 },
    traffic: LOADS[load],
    sim: { duration_s: 30, warmup_s: 2, seed: 1, run: 1 },
  } satisfies Config)
}

export function sessions(t: TrafficConfig, type: Profile): number {
  return t.profiles.find((p) => p.type === type)?.sessions ?? 0
}
