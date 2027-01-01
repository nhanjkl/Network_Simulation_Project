// Hàm định dạng dùng chung cho các trang.
import type { Load, Profile, RunState } from '../types'

export const STATE_LABEL: Record<RunState, string> = {
  queued: 'Chờ',
  running: 'Đang chạy',
  done: 'Xong',
  error: 'Lỗi',
}

export const LOAD_LABEL: Record<Load, string> = { low: 'Tải thấp', high: 'Tải cao' }

export const PROFILE_LABEL: Record<Profile, string> = { web: 'Duyệt web', file: 'Truyền file' }

/** ISO time -> "13:05:20 1/1/2027" */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('vi-VN')
}

/** Số theo kiểu Việt Nam (dấu phẩy thập phân). null / undefined hiện "—" */
export function formatNum(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—'
  return v.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** 12000000 -> "12.000.000 đ" */
export function formatVnd(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—'
  return v.toLocaleString('vi-VN') + ' đ'
}

/** ISO time -> "14:36:12" */
export function formatClock(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleTimeString('vi-VN')
}

/** ISO time -> "2 phút trước" */
export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return ''
  const s = Math.round((now - new Date(iso).getTime()) / 1000)
  if (Number.isNaN(s)) return ''
  if (s < 60) return 'vừa xong'
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`
  return `${Math.floor(s / 86400)} ngày trước`
}
