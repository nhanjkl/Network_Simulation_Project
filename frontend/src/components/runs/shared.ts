// Tính toán dùng chung cho trang Lần chạy.
import type { Load, RunState, RunSummary } from '../../types'

export type Slot = RunState | 'none'

export const SLOT_COLOR: Record<RunState, string> = {
  done: '#1FA463',
  running: '#1D4ED8',
  queued: '#9AA8C4',
  error: '#D1344B',
}

export interface Cell {
  option: string
  load: Load
  runs: RunSummary[] // cũ → mới
  done: number
  running: number
  queued: number
  error: number
}

/** Gom lần chạy theo (phương án, mức tải) */
export function buildCell(runs: RunSummary[], option: string, load: Load): Cell {
  const list = runs
    .filter((r) => r.option === option && r.load === load)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  const count = (s: RunState) => list.filter((r) => r.state === s).length
  return { option, load, runs: list, done: count('done'), running: count('running'), queued: count('queued'), error: count('error') }
}

/** N ô cho thanh tiến độ, theo thứ tự xong → lỗi → đang chạy → chờ → chưa chạy */
export function slotsOf(c: Cell, n: number): Slot[] {
  const s: Slot[] = [
    ...Array<Slot>(c.done).fill('done'),
    ...Array<Slot>(c.error).fill('error'),
    ...Array<Slot>(c.running).fill('running'),
    ...Array<Slot>(c.queued).fill('queued'),
  ].slice(0, n)
  while (s.length < n) s.push('none')
  return s
}
