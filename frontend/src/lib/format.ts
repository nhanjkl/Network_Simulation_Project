export const num = (v: number | null | undefined, unit = '', digits = 2) =>
  v == null ? 'N/A' : `${v.toFixed(digits)}${unit ? ` ${unit}` : ''}`

export const vnd = (v: number | null) => (v == null ? 'Chưa có giá' : `${v.toLocaleString('vi-VN')} ₫`)

export const time = (iso: string) => new Date(iso).toLocaleString('vi-VN')

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Lỗi không xác định')
