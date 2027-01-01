// Kiểm tra cấu hình trước khi gửi, theo schemas/experiment.schema.json và schemas/README.md.
import type { Config } from '../types'

export function validate(c: Config): string[] {
  const errors: string[] = []
  const range = (label: string, v: number, min: number, max: number, integer = true) => {
    if (!Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v)))
      errors.push(`${label} phải là ${integer ? 'số nguyên' : 'số'} từ ${min} đến ${max}.`)
  }
  const text = (label: string, v: string, max: number) => {
    if (!v.trim() || v.length > max) errors.push(`${label} không được trống và tối đa ${max} ký tự.`)
  }
  text('Tên kịch bản', c.scenario_name, 60)
  text('Tên phương án', c.option, 20)
  range('Số AP', c.aps.length, 1, 4)
  if (new Set(c.aps.map((a) => a.position)).size !== c.aps.length) errors.push('Hai AP không được đặt cùng một vị trí.')
  range('Số máy bàn', c.wired.desktops, 0, 10)
  range('Độ trễ LAN (ms)', c.wired.lan_delay_ms, 0, 10, false)
  range('Băng thông Internet (Mbps)', c.bottleneck.bandwidth_mbps, 1, 1000, false)
  range('Độ trễ Internet (ms)', c.bottleneck.delay_ms, 1, 100, false)
  range('Hàng đợi router (gói)', c.bottleneck.queue_packets, 10, 1000)
  range('Số người dùng Wi-Fi', c.traffic.wifi_users, 1, 40)
  for (const p of c.traffic.profiles) range(`Số phiên ${p.type}`, p.sessions, 0, 40)
  const total = c.traffic.profiles.reduce((s, p) => s + p.sessions, 0)
  const clients = c.traffic.wifi_users + c.wired.desktops
  if (total > clients) errors.push(`Tổng số phiên (${total}) vượt quá số máy (${clients}).`)
  range('Thời gian mô phỏng (s)', c.sim.duration_s, 10, 120)
  range('Warm-up (s)', c.sim.warmup_s, 0, 10, false)
  if (c.sim.warmup_s >= c.sim.duration_s) errors.push('Warm-up phải nhỏ hơn thời gian mô phỏng.')
  range('Seed', c.sim.seed, 1, 1_000_000)
  range('Run', c.sim.run, 1, 100)
  return errors
}
