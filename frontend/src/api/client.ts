// Gọi API backend. Mọi trang (của Hân và Nhân) đều gọi backend qua file này.
// Đường dẫn theo mục 4.4 file tổng quan.
import type {
  Config,
  Positions,
  Result,
  RunStatus,
  RunSummary,
  ScenarioList,
  TrafficProfiles,
  ValidationErrorItem,
} from '../types'

const BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

/** Lỗi khi gọi backend. Với 422, `details` là danh sách lỗi từng trường. */
export class ApiError extends Error {
  status: number
  details: ValidationErrorItem[]

  constructor(status: number, message: string, details: ValidationErrorItem[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE_URL + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    // Không tới được backend (chưa bật, sai địa chỉ, bị CORS chặn)
    throw new ApiError(0, `Không kết nối được backend tại ${BASE_URL}. Backend đã chạy chưa?`)
  }

  if (res.ok) {
    return (await res.json()) as T
  }

  // Có lỗi: đọc thử nội dung lỗi backend gửi về
  let body: { detail?: unknown } | null = null
  try {
    body = await res.json()
  } catch {
    body = null
  }

  if (res.status === 422 && Array.isArray(body?.detail)) {
    const details = body.detail as ValidationErrorItem[]
    const lines = details.map((d) => `• ${d.loc.join(' → ')}: ${d.msg}`)
    throw new ApiError(422, 'Cấu hình không hợp lệ:\n' + lines.join('\n'), details)
  }

  const text = typeof body?.detail === 'string' ? body.detail : res.statusText
  throw new ApiError(res.status, `Lỗi ${res.status}: ${text}`)
}

/** POST /api/runs: gửi config, nhận run_id */
export function createRun(config: Config): Promise<{ run_id: string }> {
  return request('/api/runs', { method: 'POST', body: JSON.stringify(config) })
}

/** GET /api/runs: danh sách mọi lần chạy */
export function listRuns(): Promise<RunSummary[]> {
  return request('/api/runs')
}

/** GET /api/runs/{id}: trạng thái một lần chạy */
export function getRun(id: string): Promise<RunStatus> {
  return request(`/api/runs/${encodeURIComponent(id)}`)
}

/** GET /api/runs/{id}/result: result.json (404 nếu chưa xong) */
export function getResult(id: string): Promise<Result> {
  return request(`/api/runs/${encodeURIComponent(id)}/result`)
}

/** GET /api/runs/{id}/config: config.json đã lưu */
export function getConfig(id: string): Promise<Config> {
  return request(`/api/runs/${encodeURIComponent(id)}/config`)
}

/** GET /api/meta/positions: tọa độ P1–P5 */
export function getPositions(): Promise<Positions> {
  return request('/api/meta/positions')
}

/** GET /api/scenarios: danh sách kịch bản mẫu và các mức tải */
export function listScenarios(): Promise<ScenarioList> {
  return request('/api/scenarios')
}

/** GET /api/scenarios/{name}: config.json đầy đủ của một kịch bản mẫu */
export function getScenario(name: string): Promise<Config> {
  return request(`/api/scenarios/${encodeURIComponent(name)}`)
}

/** GET /api/meta/profiles: giả định của từng loại lưu lượng */
export function getProfiles(): Promise<TrafficProfiles> {
  return request('/api/meta/profiles')
}
