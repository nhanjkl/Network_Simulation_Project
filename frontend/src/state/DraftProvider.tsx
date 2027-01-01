// Giữ cấu hình đang soạn, dùng chung cho trang Kịch bản và Lưu lượng.
import { useEffect, useState, type ReactNode } from 'react'
import { preset } from '../lib/config'
import { validate } from '../lib/validate'
import type { Config } from '../types'
import { DraftContext } from './draftContext'

const KEY = 'netsim-draft-v1'

function load(): Config {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '') as Config
    validate(saved) // ném lỗi nếu dữ liệu cũ sai cấu trúc
    if (saved.schema_version === '1.0') return saved
  } catch {
    // chưa có bản nháp hoặc bản nháp hỏng
  }
  return preset('A', 'high')
}

export default function DraftProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<Config>(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(config))
    } catch {
      // trình duyệt chặn lưu trữ: bỏ qua
    }
  }, [config])
  return <DraftContext.Provider value={{ config, setConfig }}>{children}</DraftContext.Provider>
}
