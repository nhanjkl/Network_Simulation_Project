// Kiểu dữ liệu, khớp với schemas/.
// Nguồn: schemas/result.schema.json (result.json) và mục 4.4 file tổng quan (API).
// KHÔNG tự đổi tên trường. Muốn đổi thì nhắn nhóm để Nhân sửa schema trước.

// ===================== API (mục 4.4) =====================

/** Trạng thái một lần chạy */
export type RunState = 'queued' | 'running' | 'done' | 'error'

/** Mức tải */
export type Load = 'low' | 'high'

/** Một dòng trong GET /api/runs */
export interface RunSummary {
  run_id: string
  scenario_name: string
  option: string
  load: Load
  state: RunState
  created_at: string
}

/** GET /api/runs/{id} */
export interface RunStatus {
  run_id: string
  state: RunState
  error: string | null
  created_at: string
  finished_at: string | null
}

/** GET /api/meta/positions, ví dụ { "P1": [2, 2], ... } (mét) */
export type Positions = Record<string, [number, number]>

/** Một lỗi kiểm tra cấu hình khi POST trả 422 (dạng lỗi pydantic/FastAPI) */
export interface ValidationErrorItem {
  loc: (string | number)[]
  msg: string
  type: string
}

/**
 * GET /api/scenarios: mục lục kịch bản mẫu trong scenarios/office-basic/.
 * `name` là tên file không có đuôi (ví dụ "a-baseline"), dùng để gọi GET /api/scenarios/{name}.
 */
export interface ScenarioList {
  variants: { name: string; option: string }[]
  loads: Config['traffic'][]
}

/** GET /api/meta/profiles: nội dung scenarios/traffic-profiles.json */
export interface TrafficProfiles {
  app_stop_before_end_s: number
  profiles: {
    web: {
      transport: string
      packet_size_bytes: number
      data_rate_mbps: number
      on_time: { distribution: string; mean_s: number }
      off_time: { distribution: string; mean_s: number }
    }
    file: {
      transport: string
      bytes_per_session: number
      start_spread_s: number
    }
  }
}

// ===================== result.json (schemas/result.schema.json) =====================

export type Profile = 'web' | 'file'

export interface RunInfo {
  run_id: string
  option: string
  load: Load
  seed: number
  run: number
  duration_s: number
  wall_time_s: number
}

export type NodeType = 'ap' | 'sta' | 'desk' | 'switch' | 'router' | 'server'

export interface TopologyNode {
  id: string
  type: NodeType
  /** mét tính từ góc trên trái; bắt buộc với ap, sta */
  x?: number
  y?: number
  /** switch có thể không có ip */
  ip?: string
  /** chỉ sta có: id của AP mà nó nối tới */
  ap?: string
}

export type LinkKind = 'wired' | 'bottleneck' | 'wifi'

export interface TopologyLink {
  from: string
  to: string
  kind: LinkKind
  /** bắt buộc với wired, bottleneck; wifi có thể không có */
  mbps?: number
}

export interface Topology {
  nodes: TopologyNode[]
  links: TopologyLink[]
}

/** Số liệu tổng của cả lần chạy. null = không đủ gói để tính */
export interface Summary {
  flows: number
  total_throughput_mbps: number
  mean_delay_ms: number | null
  mean_jitter_ms: number | null
  loss_pct: number | null
  pdr_pct: number | null
}

/** Số liệu theo một profile (web hoặc file) */
export interface ProfileStats {
  flows: number
  throughput_mbps: number
  mean_delay_ms: number | null
  loss_pct: number | null
}

/** Một luồng (chỉ chiều máy -> server) */
export interface Flow {
  flow_id: number
  src: string
  dst: string
  protocol: 'TCP' | 'UDP'
  profile: Profile
  node: string
  tx_packets: number
  rx_packets: number
  tx_bytes: number
  rx_bytes: number
  delay_sum_s?: number
  jitter_sum_s?: number
  time_first_tx_s?: number
  time_last_rx_s?: number
  throughput_mbps: number
  mean_delay_ms: number | null
  mean_jitter_ms: number | null
  loss_pct: number | null
}

/** Toàn bộ result.json */
export interface Result {
  schema_version: '1.0'
  /** "ns-3.47" khi chạy thật, "fake" khi mô phỏng giả */
  simulator: string
  run_info: RunInfo
  topology: Topology
  summary: Summary
  by_profile: Record<Profile, ProfileStats>
  flows: Flow[]
  raw_files?: string[]
}

// ===================== config.json (mục 4.1, schemas/experiment.schema.json) =====================

export interface ApConfig {
  id: string
  /** P1–P5 */
  position: string
  /** 36 | 40 | 44 | 48 */
  channel: number
}

export interface Config {
  schema_version: '1.0'
  scenario_name: string
  option: string
  office: { width_m: number; depth_m: number }
  aps: ApConfig[]
  wired: { desktops: number; lan_mbps: number; lan_delay_ms: number }
  bottleneck: { bandwidth_mbps: number; delay_ms: number; queue_packets: number }
  traffic: {
    load: Load
    wifi_users: number
    profiles: { type: Profile; sessions: number }[]
  }
  sim: { duration_s: number; warmup_s: number; seed: number; run: number }
}
