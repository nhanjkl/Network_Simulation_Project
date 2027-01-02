// F2: kiểm tra cấu hình ngay khi nhập (trước khi gửi backend).
// Khoảng hợp lệ lấy theo mục 4.1 file tổng quan. Backend vẫn kiểm tra lại và có thể trả 422.
import type { Config, ValidationErrorItem } from '../types'

/** Khóa của một ô nhập, dạng "traffic.wifi_users". Lỗi gắn với khóa này để hiện ngay dưới ô */
export type FieldErrors = Record<string, string>

export const CHANNELS = [36, 40, 44, 48]
export const MAX_APS = 4
/** Giới hạn theo schemas/experiment.schema.json */
export const MAX_NAME = 60
export const MAX_SESSIONS = 40

function range(errs: FieldErrors, key: string, v: number, min: number, max: number, unit = '') {
  if (!Number.isFinite(v)) errs[key] = 'Chưa nhập số'
  else if (!Number.isInteger(v) && key !== 'bottleneck.delay_ms' && key !== 'wired.lan_delay_ms') errs[key] = 'Phải là số nguyên'
  else if (v < min || v > max) errs[key] = `Phải từ ${min} đến ${max}${unit ? ' ' + unit : ''}`
}

/** `nameSuffix`: phần sẽ tự thêm vào tên khi gửi (ví dụ " - run 1"), cũng tính vào giới hạn độ dài */
export function validate(c: Config, nameSuffix = ''): FieldErrors {
  const e: FieldErrors = {}

  const nameMax = MAX_NAME - nameSuffix.length
  const nameLength = [...c.scenario_name].length
  if (!c.scenario_name.trim()) e.scenario_name = 'Chưa đặt tên kịch bản'
  else if (nameLength > nameMax) {
    e.scenario_name = `Tên dài ${nameLength} ký tự, tối đa ${nameMax}${nameSuffix ? ` (chừa chỗ cho "${nameSuffix}")` : ''}`
  }
  if (!c.option.trim()) e.option = 'Chưa có mã phương án'

  // Access point
  if (c.aps.length < 1) e.aps = 'Cần ít nhất 1 AP: bấm một ô tròn nét đứt trên sơ đồ'
  else if (c.aps.length > MAX_APS) e.aps = `Tối đa ${MAX_APS} AP`
  else if (new Set(c.aps.map((a) => a.position)).size !== c.aps.length) e.aps = 'Hai AP không được đặt cùng một vị trí'

  // Mạng dây
  range(e, 'wired.desktops', c.wired.desktops, 0, 10, 'máy')
  if (![100, 1000].includes(c.wired.lan_mbps)) e['wired.lan_mbps'] = 'Chỉ chọn 100 hoặc 1000 Mbps'

  // Đường Internet
  range(e, 'bottleneck.bandwidth_mbps', c.bottleneck.bandwidth_mbps, 1, 1000, 'Mbps')
  range(e, 'bottleneck.delay_ms', c.bottleneck.delay_ms, 1, 100, 'ms')
  range(e, 'bottleneck.queue_packets', c.bottleneck.queue_packets, 10, 1000, 'gói')

  // Lưu lượng
  range(e, 'traffic.wifi_users', c.traffic.wifi_users, 1, 40, 'người')
  const web = c.traffic.profiles.find((p) => p.type === 'web')?.sessions ?? 0
  const file = c.traffic.profiles.find((p) => p.type === 'file')?.sessions ?? 0
  range(e, 'traffic.web', web, 0, MAX_SESSIONS, 'phiên')
  range(e, 'traffic.file', file, 0, MAX_SESSIONS, 'phiên')
  if (!e['traffic.web'] && !e['traffic.file']) {
    const machines = c.traffic.wifi_users + c.wired.desktops
    if (web + file === 0) e['traffic.web'] = 'Cần ít nhất 1 phiên web hoặc file'
    else if (Number.isFinite(machines) && web + file > machines) {
      e['traffic.file'] = `Tổng ${web + file} phiên vượt ${machines} máy (${c.traffic.wifi_users} Wi-Fi + ${c.wired.desktops} máy bàn)`
    }
  }

  // Mô phỏng
  range(e, 'sim.duration_s', c.sim.duration_s, 10, 120, 's')
  range(e, 'sim.warmup_s', c.sim.warmup_s, 0, 10, 's')
  if (!e['sim.duration_s'] && !e['sim.warmup_s'] && c.sim.warmup_s >= c.sim.duration_s) {
    e['sim.warmup_s'] = 'Warm-up phải nhỏ hơn thời gian chạy'
  }
  range(e, 'sim.seed', c.sim.seed, 1, 1_000_000)
  range(e, 'sim.run', c.sim.run, 1, 100)

  return e
}

/**
 * Đổi lỗi 422 của backend (loc dạng ["body","traffic","wifi_users"]) thành khóa ô nhập.
 * Lỗi không khớp ô nào thì gom vào khóa "_form" để hiện ở đầu trang.
 */
export function fromBackend(details: ValidationErrorItem[]): FieldErrors {
  const e: FieldErrors = {}
  for (const d of details) {
    const path = d.loc.filter((p) => p !== 'body')
    let key = path.join('.')
    if (path[0] === 'aps') key = 'aps'
    if (path[0] === 'traffic' && path[1] === 'profiles') key = 'traffic.web'
    e[key || '_form'] = e[key || '_form'] ? `${e[key || '_form']}; ${d.msg}` : d.msg
  }
  return e
}

/** Số ô nhập đang lỗi */
export function errorCount(e: FieldErrors): number {
  return Object.keys(e).length
}
