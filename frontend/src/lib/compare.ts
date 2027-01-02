// F5: gom kết quả nhiều lần chạy thành số liệu so sánh giữa các phương án.
// Mỗi phương án (ở một mức tải) có n lần chạy xong -> tính trung bình ± độ lệch chuẩn.
import type { Config, Result } from '../types'
import type { Threshold } from './thresholds'
import { constraintsOf, passes, pdrOf } from './thresholds'
import { costOf } from './office'
import { formatNum } from './format'

export type MetricKey = Threshold['key']

/** Trung bình và độ lệch chuẩn mẫu (chia n - 1). null nếu không có số nào */
export interface Stat {
  mean: number
  sd: number
  n: number
}

export function statOf(values: (number | null | undefined)[]): Stat | null {
  const xs = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (xs.length === 0) return null
  const mean = xs.reduce((s, v) => s + v, 0) / xs.length
  const sd = xs.length > 1 ? Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / (xs.length - 1)) : 0
  return { mean, sd, n: xs.length }
}

/** Số liệu đã gom của một phương án ở một mức tải */
export interface OptionAgg {
  option: string
  /** số lần chạy xong đã dùng để tính */
  runs: number
  aps: number | null
  bandwidth: number | null
  metrics: Record<MetricKey, Stat | null>
  /** có lần chạy nào là số liệu giả lập (simulator = "fake") không */
  hasFake: boolean
}

/** Gom kết quả các lần chạy của cùng một phương án. config lấy từ 1 lần chạy bất kỳ để biết số AP, băng thông, chi phí */
export function aggregate(option: string, results: Result[], config: Config | null): OptionAgg {
  const cost = config ? costOf(config) : null
  return {
    option,
    runs: results.length,
    aps: config ? config.aps.length : null,
    bandwidth: config ? config.bottleneck.bandwidth_mbps : null,
    metrics: {
      throughput: statOf(results.map((r) => r.summary.total_throughput_mbps)),
      // Ràng buộc D3 chỉ xét lưu lượng web, không gộp với file
      delay: statOf(results.map((r) => r.by_profile.web.mean_delay_ms)),
      pdr: statOf(results.map((r) => pdrOf(r.by_profile.web))),
      // Chi phí không đổi giữa các lần chạy nên sd = 0
      cost: cost === null ? null : { mean: cost / 1_000_000, sd: 0, n: 1 },
    },
    hasFake: results.some((r) => r.simulator === 'fake'),
  }
}

/** Đạt / chưa đạt / không đủ dữ liệu cho từng chỉ số */
export function checks(a: OptionAgg, ts: Threshold[]): Record<MetricKey, boolean | null> {
  const out = {} as Record<MetricKey, boolean | null>
  for (const t of ts) out[t.key] = passes(t, a.metrics[t.key]?.mean ?? null)
  return out
}

export function passCount(a: OptionAgg, ts: Threshold[]): number {
  return Object.values(checks(a, ts)).filter((v) => v === true).length
}

/** Phương án có giá trị tốt nhất ở một chỉ số (chỉ khi có ít nhất 2 phương án để so) */
export function bestOf(aggs: OptionAgg[], t: Threshold): string | null {
  const withData = aggs.filter((a) => a.metrics[t.key] !== null)
  if (withData.length < 2 || t.key === 'cost') return null
  const sorted = [...withData].sort((x, y) => {
    const dx = x.metrics[t.key]!.mean
    const dy = y.metrics[t.key]!.mean
    return t.kind === 'min' ? dy - dx : dx - dy
  })
  // Hai phương án bằng nhau thì không gắn nhãn "Tốt nhất"
  if (sorted[0].metrics[t.key]!.mean === sorted[1].metrics[t.key]!.mean) return null
  return sorted[0].option
}

export interface Recommendation {
  option: string
  /** true = đạt mọi ràng buộc; false = chưa có ai đạt hết, đây là phương án vi phạm ít nhất */
  full: boolean
  /** lý do, câu đầy đủ để hiện dưới bảng */
  why: string
}

const pct = (from: number, to: number) => ((to - from) / from) * 100
const signed = (v: number) => `${v > 0 ? '+' : '−'}${formatNum(Math.abs(v), 0)} %`

/** Tổng mức vượt ngưỡng, tính theo tỉ lệ với ngưỡng (PDR quy về mất gói). 0 = không vi phạm */
function violation(a: OptionAgg, ts: Threshold[]): number {
  return constraintsOf(ts).reduce((sum, t) => {
    const v = a.metrics[t.key]?.mean
    if (v === undefined) return Infinity
    const over = t.kind === 'min' ? t.value - v : v - t.value
    const base = t.key === 'pdr' ? 100 - t.value : t.value
    return sum + Math.max(0, over) / Math.max(base, 0.1)
  }, 0)
}

/**
 * Chọn phương án theo mục 6.2 của docs/01-requirements.md:
 * 1. chỉ giữ phương án đạt mọi ràng buộc; 2. chọn cái rẻ nhất; 3. bằng giá thì throughput cao hơn;
 * 4. không ai đạt thì chọn cái vi phạm ít nhất: ít ràng buộc bị vi phạm hơn, rồi tới tổng mức vượt ngưỡng nhỏ hơn.
 */
export function recommend(aggs: OptionAgg[], ts: Threshold[]): Recommendation | null {
  const limits = constraintsOf(ts)
  if (limits.length === 0 || limits.some((t) => Number.isNaN(t.value))) return null
  const ready = aggs.filter((a) => a.runs > 0)
  if (ready.length < 2) return null
  const total = limits.length
  const fullOnes = ready.filter((a) => passCount(a, ts) === total)
  const full = fullOnes.length > 0
  const top = [...(full ? fullOnes : ready)].sort((x, y) => {
    if (!full) {
      const d = passCount(y, ts) - passCount(x, ts)
      if (d) return d
      const vx = violation(x, ts)
      const vy = violation(y, ts)
      if (vx !== vy) return vx - vy
    }
    const cx = x.metrics.cost?.mean ?? Infinity
    const cy = y.metrics.cost?.mean ?? Infinity
    if (cx !== cy) return cx - cy
    return (y.metrics.throughput?.mean ?? 0) - (x.metrics.throughput?.mean ?? 0)
  })[0]

  // Vế 1: vì sao chọn
  let reason: string
  if (full && fullOnes.length === 1) reason = `là phương án duy nhất đạt cả ${total} ràng buộc`
  else if (full) reason = `đạt cả ${total} ràng buộc với chi phí thấp nhất trong ${fullOnes.length} phương án đạt`
  else reason = `${top.option} vi phạm ít nhất (đạt ${passCount(top, ts)}/${total} ràng buộc)`

  // Vế 2: so với phương án hiện trạng (A), nếu có
  const base = ready.find((a) => a.option === 'A' && a.option !== top.option)
  let trade = ''
  if (base) {
    const parts: string[] = []
    const bc = base.metrics.cost?.mean
    const tc = top.metrics.cost?.mean
    const bt = base.metrics.throughput?.mean
    const tt = top.metrics.throughput?.mean
    const bd = base.metrics.delay?.mean
    const td = top.metrics.delay?.mean
    if (bt && tt !== undefined) parts.push(`throughput ${signed(pct(bt, tt))}`)
    if (bd && td !== undefined) parts.push(`độ trễ web ${signed(pct(bd, td))}`)
    if (bc !== undefined && tc !== undefined && parts.length) {
      const diff = tc - bc
      trade =
        diff > 0
          ? `; đắt hơn ${base.option} ${formatNum(diff, 1)} triệu đ/12 tháng nhưng ${parts.join(', ')}`
          : `; so với ${base.option}: ${parts.join(', ')}`
    }
  }

  return { option: top.option, full, why: `${reason}${trade}.` }
}

export interface Insight {
  title: string
  body: string
}

/**
 * Tìm kết quả "không hiển nhiên": hai phương án cùng băng thông Internet, một bên có thêm AP
 * nhưng throughput gần như không tăng (< 5 %) -> nút thắt là đường Internet, không phải Wi-Fi.
 */
export function findInsight(aggs: OptionAgg[]): Insight | null {
  const ok = aggs.filter((a) => a.runs > 0 && a.aps !== null && a.bandwidth !== null && a.metrics.throughput)
  for (const lo of ok) {
    for (const hi of ok) {
      if (hi.bandwidth !== lo.bandwidth || hi.aps! <= lo.aps!) continue
      const t0 = lo.metrics.throughput!.mean
      const t1 = hi.metrics.throughput!.mean
      if (t0 <= 0 || pct(t0, t1) >= 5) continue

      // Có phương án nào băng thông lớn hơn và throughput tăng rõ không
      const wider = ok
        .filter((a) => a.bandwidth! > hi.bandwidth! && pct(t1, a.metrics.throughput!.mean) >= 10)
        .sort((x, y) => y.metrics.throughput!.mean - x.metrics.throughput!.mean)[0]
      const tail = wider
        ? ` Chỉ khi nâng đường truyền lên ${wider.bandwidth} Mbps (${wider.option}) thì throughput mới tăng rõ (${formatNum(wider.metrics.throughput!.mean, 1)} Mbps).`
        : ''
      return {
        title: `Kết quả không hiển nhiên: thêm AP (${hi.option}) gần như không tăng throughput`,
        body:
          `${hi.option} có ${hi.aps} AP nhưng throughput ${t1 - t0 >= 0.05 ? `chỉ tăng ${formatNum(t1 - t0, 1)} Mbps` : 'không tăng'} so với ${lo.option} (${lo.aps} AP): ` +
          `${formatNum(t0, 1)} → ${formatNum(t1, 1)} Mbps, ` +
          `vì cả hai đều bị chặn ở đường Internet ${hi.bandwidth} Mbps.${tail}`,
      }
    }
  }
  return null
}
